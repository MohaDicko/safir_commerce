import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PickupPassService } from '../orders/pickup-pass.service';
import { SapIntegrationService } from '../sap-integration/sap-integration.service';
import { PickupQrPayload, SapErpType, SapIntegrationMode } from '@safir/shared';

export interface GateValidateDto {
  idempotencyKey?: string;
  passCode?: string;
  qrPayloadRaw?: string;
  truckPlate: string;
  driverName: string;
  driverIdNumber: string;
  weighingMode: 'WEIGHBRIDGE' | 'FLOWMETER';
  tareWeightTons?: number;
  grossWeightTons?: number;
  measuredVolumeLiters?: number;
  temperatureC?: number;
  supervisorOverride?: boolean;
  overrideReason?: string;
  capturedOffline?: boolean;
  offlineCapturedAt?: string;
  notes?: string;
}

@Injectable()
export class GateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pickupPass: PickupPassService,
    private readonly sap: SapIntegrationService,
  ) {}

  /**
   * Vérification cryptographique HMAC-SHA256 d'un QR Code ou d'un code Bon d'Enlèvement
   */
  async verifyPickupPass(input: { passCode?: string; qrPayloadRaw?: string }) {
    let passCode = input.passCode?.trim();
    let cryptoVerified = false;
    let cryptoMessage = 'Vérifié via base de données';

    if (input.qrPayloadRaw) {
      let parsed: PickupQrPayload;
      try {
        parsed = JSON.parse(input.qrPayloadRaw);
      } catch {
        throw new BadRequestException('QR Code illisible (JSON invalide)');
      }
      const check = this.pickupPass.verifyPayload(parsed);
      if (!check.valid) {
        throw new BadRequestException(check.reason || 'Signature HMAC-SHA256 invalide');
      }
      passCode = parsed.passCode;
      cryptoVerified = true;
      cryptoMessage = 'Signature HMAC-SHA256 authentifiée';
    }

    if (!passCode) {
      throw new BadRequestException('Code Bon d\'Enlèvement ou QR Payload requis');
    }

    const pass = await this.prisma.pickupPass.findUnique({
      where: { passCode },
      include: {
        order: {
          include: {
            site: true,
            distributor: true,
            product: true,
            gateCheck: true,
          },
        },
      },
    });

    if (!pass) {
      throw new NotFoundException(`Bon d'enlèvement ${passCode} introuvable`);
    }

    // Re-vérifie systématiquement la signature stockée
    const storedPayload = JSON.parse(pass.qrPayloadJson) as PickupQrPayload;
    const check = this.pickupPass.verifyPayload(storedPayload);
    if (!check.valid) {
      throw new BadRequestException(check.reason);
    }
    cryptoVerified = true;

    return {
      cryptoVerified,
      cryptoMessage,
      passStatus: pass.status,
      passCode: pass.passCode,
      expiresAt: pass.expiresAt,
      weighingTolerancePct: pass.order.site.weighingTolerancePct ?? 3.0,
      order: pass.order,
    };
  }

  /**
   * Validation physique Guérite (Pont-Bascule ou Volucompteur @15°C)
   * + Contrôle tolérance anti-fraude + Idempotence stricte + PostGoodsIssue_Out vers SAP
   */
  async validateLoading(agentId: string, dto: GateValidateDto) {
    const idempotencyKey = dto.idempotencyKey?.trim() || undefined;
    if (idempotencyKey) {
      const existing = await this.prisma.gateValidation.findUnique({
        where: { idempotencyKey },
        include: {
          order: {
            include: {
              site: true,
              distributor: true,
              product: true,
              pickupPass: true,
              gateCheck: true,
            },
          },
        },
      });
      if (existing) {
        return {
          gateValidation: existing,
          order: existing.order,
          pgiResult: {
            erpType: existing.order.sapErpType,
            sapMaterialDocumentNumber: existing.order.sapMaterialDocNumber,
            sapInvoiceNumber: existing.order.sapInvoiceNumber,
            idempotentHit: true,
          },
        };
      }
    }

    const verified = await this.verifyPickupPass({
      passCode: dto.passCode,
      qrPayloadRaw: dto.qrPayloadRaw,
    });

    const order = verified.order;
    if (verified.passStatus === 'USED' || order.gateCheck) {
      throw new BadRequestException(
        `Le Bon d'Enlèvement ${verified.passCode} a déjà été utilisé pour chargement`,
      );
    }

    let validatedQuantity = 0;
    let netWeightTons: number | null = null;
    let volumeAt15CLiters: number | null = null;

    if (dto.weighingMode === 'WEIGHBRIDGE') {
      const tare = Number(dto.tareWeightTons ?? 0);
      const gross = Number(dto.grossWeightTons ?? 0);
      if (gross <= tare) {
        throw new BadRequestException('Le poids brut doit être strictement supérieur à la tare');
      }
      netWeightTons = Number((gross - tare).toFixed(3));
      validatedQuantity = netWeightTons;
    } else {
      const vol = Number(dto.measuredVolumeLiters ?? 0);
      const temp = Number(dto.temperatureC ?? 15);
      if (vol <= 0) {
        throw new BadRequestException('Volume volucompteur invalide');
      }
      // Correction thermique standard hydrocarbures vers 15 °C (coefficient moyen 0.00085 / °C)
      const vcf = 1 - (temp - 15) * 0.00085;
      volumeAt15CLiters = Math.round(vol * vcf);
      validatedQuantity = volumeAt15CLiters;
    }

    const variancePct = Number(
      (((validatedQuantity - order.quantity) / order.quantity) * 100).toFixed(2),
    );
    const tolerance = order.site.weighingTolerancePct ?? 3.0;
    if (Math.abs(variancePct) > tolerance) {
      if (!dto.supervisorOverride) {
        throw new BadRequestException(
          `Écart de pesée hors tolérance (${variancePct > 0 ? '+' : ''}${variancePct}% vs ±${tolerance}%). Activez la dérogation superviseur avec motif obligatoire.`,
        );
      }
      if (!dto.overrideReason || dto.overrideReason.trim().length < 5) {
        throw new BadRequestException(
          'Un motif de dérogation superviseur détaillé (min. 5 caractères) est obligatoire.',
        );
      }
    }

    // Flux 3 : PostGoodsIssue_Out (Synchrone / Webhook vers SAP S/4HANA ou SAP B1)
    const pgiResult = await this.sap.postGoodsIssue({
      site: {
        siteId: order.site.id,
        siteCode: order.site.code,
        sapErpType: order.site.sapErpType as SapErpType,
        sapPlantCode: order.site.sapPlantCode,
        sapSalesOrg: order.site.sapSalesOrg,
        sapCompanyCode: order.site.sapCompanyCode,
        sapIntegrationMode: order.site.sapIntegrationMode as SapIntegrationMode,
        sapEndpointUrl: order.site.sapEndpointUrl,
      },
      orderNumber: order.orderNumber,
      sapSalesOrderNumber: order.sapSalesOrderNumber || order.orderNumber,
      sapBusinessPartnerCode: order.distributor.sapBusinessPartnerCode,
      sapMaterialCode: order.product.sapMaterialCode,
      validatedQuantity,
      unit: order.unit,
      truckPlate: dto.truckPlate,
      driverName: dto.driverName,
      pickupPassCode: verified.passCode,
    });

    const gateValidation = await this.prisma.gateValidation.create({
      data: {
        idempotencyKey,
        orderId: order.id,
        siteId: order.siteId,
        agentId,
        truckPlate: dto.truckPlate.toUpperCase(),
        driverName: dto.driverName,
        driverIdNumber: dto.driverIdNumber,
        weighingMode: dto.weighingMode,
        tareWeightTons: dto.tareWeightTons ?? null,
        grossWeightTons: dto.grossWeightTons ?? null,
        netWeightTons,
        measuredVolumeLiters: dto.measuredVolumeLiters ?? null,
        temperatureC: dto.temperatureC ?? null,
        volumeAt15CLiters,
        validatedQuantity,
        variancePct,
        supervisorOverride: Boolean(dto.supervisorOverride),
        overrideReason: dto.overrideReason?.trim() || null,
        capturedOffline: Boolean(dto.capturedOffline),
        offlineCapturedAt: dto.offlineCapturedAt ? new Date(dto.offlineCapturedAt) : null,
        pgiPostedToSap: true,
        notes: dto.notes || null,
      },
    });

    await this.prisma.pickupPass.update({
      where: { passCode: verified.passCode },
      data: { status: 'USED', usedAt: new Date() },
    });

    // Passage quota réservé -> consommé
    const quota = await this.prisma.quotaAllocation.findFirst({
      where: {
        siteId: order.siteId,
        distributorId: order.distributorId,
        productId: order.productId,
      },
    });
    if (quota) {
      await this.prisma.quotaAllocation.update({
        where: { id: quota.id },
        data: {
          reservedQty: { decrement: Math.min(quota.reservedQty, order.quantity) },
          consumedQty: { increment: validatedQuantity },
        },
      });
    }

    const updatedOrder = await this.prisma.order.update({
      where: { id: order.id },
      data: {
        status: 'LOADED_PGI_POSTED',
        sapMaterialDocNumber: pgiResult.sapMaterialDocumentNumber,
        sapInvoiceNumber: pgiResult.sapInvoiceNumber,
      },
      include: {
        site: true,
        distributor: true,
        product: true,
        pickupPass: true,
        gateCheck: true,
      },
    });

    return {
      gateValidation,
      order: updatedOrder,
      pgiResult,
    };
  }

  /**
   * Synchronisation par lot des validations capturées hors-ligne par la PWA Agent Guérite
   */
  async syncOfflineBatch(agentId: string, items: GateValidateDto[]) {
    const results: Array<{ passCode?: string; ok: boolean; error?: string; sapInvoiceNumber?: string }> = [];
    for (const item of items) {
      try {
        const res = await this.validateLoading(agentId, {
          ...item,
          capturedOffline: true,
        });
        results.push({
          passCode: item.passCode,
          ok: true,
          sapInvoiceNumber: res.pgiResult.sapInvoiceNumber || undefined,
        });
      } catch (err: any) {
        results.push({
          passCode: item.passCode,
          ok: false,
          error: err.message,
        });
      }
    }
    return { syncedCount: results.filter((r) => r.ok).length, results };
  }

  async listRecentGateChecks(siteId?: string) {
    return this.prisma.gateValidation.findMany({
      where: siteId ? { siteId } : {},
      include: {
        order: { include: { distributor: true, product: true, pickupPass: true } },
        site: true,
        agent: { select: { fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }
}
