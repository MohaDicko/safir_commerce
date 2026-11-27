import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { QuotaLockService } from '../quotas/quota-lock.service';
import { SapIntegrationService } from '../sap-integration/sap-integration.service';
import { EventMeshService } from '../event-mesh/event-mesh.service';
import { PickupPassService } from './pickup-pass.service';
import { IndustrialUnit, SapErpType, SapIntegrationMode } from '@safir/shared';

export interface CreateOrderDto {
  siteId: string;
  productId: string;
  quantity: number;
  delegatedTransport?: boolean;
  deliveryDestination?: string;
  expectedTruckPlate?: string;
  expectedDriverName?: string;
  idempotencyKey?: string;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly quotaLock: QuotaLockService,
    private readonly sap: SapIntegrationService,
    private readonly eventMesh: EventMeshService,
    private readonly pickupPass: PickupPassService,
  ) {}

  async previewCreditCheck(distributorId: string, siteId: string, amountXof: number) {
    const [site, distributor] = await Promise.all([
      this.prisma.industrialSite.findUnique({ where: { id: siteId } }),
      this.prisma.distributor.findUnique({ where: { id: distributorId } }),
    ]);
    if (!site || !distributor) {
      throw new NotFoundException('Site ou Distributeur introuvable');
    }

    return this.sap.checkCreditLimit({
      site: {
        siteId: site.id,
        siteCode: site.code,
        sapErpType: site.sapErpType as SapErpType,
        sapPlantCode: site.sapPlantCode,
        sapSalesOrg: site.sapSalesOrg,
        sapCompanyCode: site.sapCompanyCode,
        sapIntegrationMode: site.sapIntegrationMode as SapIntegrationMode,
        sapEndpointUrl: site.sapEndpointUrl,
      },
      sapBusinessPartnerCode: distributor.sapBusinessPartnerCode,
      requestedAmountXof: amountXof,
      mockCreditLimit: distributor.defaultCreditLimit,
      mockCurrentExposure: distributor.mockCurrentExposure,
      mockValidatedDeposits: distributor.mockValidatedDeposits,
    });
  }

  async createOrder(user: any, dto: CreateOrderDto) {
    if (!user.distributorId) {
      throw new ForbiddenException('Seul un Distributeur Agréé peut soumettre une commande B2B');
    }
    const idempotencyKey = dto.idempotencyKey?.trim() || undefined;
    if (idempotencyKey) {
      const existing = await this.prisma.order.findUnique({
        where: { idempotencyKey },
        include: {
          site: true,
          distributor: true,
          product: true,
          pickupPass: true,
          gateCheck: true,
        },
      });
      if (existing) {
        return {
          order: existing,
          creditResult: existing.creditSnapshotJson
            ? JSON.parse(existing.creditSnapshotJson)
            : null,
          idempotentHit: true,
        };
      }
    }

    const qty = Number(dto.quantity);
    if (!qty || qty <= 0) {
      throw new BadRequestException('La quantité doit être supérieure à 0');
    }

    const [site, distributor, product, auth, contractPrice] = await Promise.all([
      this.prisma.industrialSite.findUnique({ where: { id: dto.siteId } }),
      this.prisma.distributor.findUnique({ where: { id: user.distributorId } }),
      this.prisma.product.findUnique({ where: { id: dto.productId } }),
      this.prisma.siteDistributorAuthorization.findUnique({
        where: {
          siteId_distributorId: {
            siteId: dto.siteId,
            distributorId: user.distributorId,
          },
        },
      }),
      this.prisma.contractPrice.findUnique({
        where: {
          siteId_distributorId_productId: {
            siteId: dto.siteId,
            distributorId: user.distributorId,
            productId: dto.productId,
          },
        },
      }),
    ]);

    if (!site || !distributor || !product) {
      throw new NotFoundException('Site, produit ou distributeur introuvable');
    }
    if (!auth || !auth.isAuthorized) {
      throw new ForbiddenException(
        `Distributeur ${distributor.legalName} non habilité sur le site ${site.name}`,
      );
    }
    if (qty < product.minOrderQty || qty > product.maxOrderQty) {
      throw new BadRequestException(
        `Quantité hors bornes autorisées (${product.minOrderQty} à ${product.maxOrderQty})`,
      );
    }

    const unitPriceXof = contractPrice ? contractPrice.contractPriceXof : product.basePriceXof;
    const totalAmountXof = Math.round(unitPriceXof * qty);

    // 1. Verrouillage concurrentiel DAE (Redis / Mutex) pour éviter tout surbooking de quota/stock
    const lockKey = `${site.id}:${distributor.id}:${product.id}`;
    return this.quotaLock.withLock(lockKey, 8000, async () => {
      const quota = await this.prisma.quotaAllocation.findFirst({
        where: {
          siteId: site.id,
          distributorId: distributor.id,
          productId: product.id,
        },
      });

      if (quota) {
        const remaining = quota.allocatedQty - quota.reservedQty - quota.consumedQty;
        if (qty > remaining) {
          throw new BadRequestException(
            `Quota DAE insuffisant : demandé ${qty}, disponible ${remaining} (${quota.period})`,
          );
        }
      }

      if (qty > product.availableStock) {
        throw new BadRequestException(
          `Stock usine insuffisant : disponible ${product.availableStock}`,
        );
      }

      // 2. Contrôle de Solvabilité Synchrone SAP (GetBusinessPartnerCreditLimit)
      const creditResult = await this.sap.checkCreditLimit({
        site: {
          siteId: site.id,
          siteCode: site.code,
          sapErpType: site.sapErpType as SapErpType,
          sapPlantCode: site.sapPlantCode,
          sapSalesOrg: site.sapSalesOrg,
          sapCompanyCode: site.sapCompanyCode,
          sapIntegrationMode: site.sapIntegrationMode as SapIntegrationMode,
          sapEndpointUrl: site.sapEndpointUrl,
        },
        sapBusinessPartnerCode: distributor.sapBusinessPartnerCode,
        requestedAmountXof: totalAmountXof,
        mockCreditLimit: distributor.defaultCreditLimit,
        mockCurrentExposure: distributor.mockCurrentExposure,
        mockValidatedDeposits: distributor.mockValidatedDeposits,
      });

      const orderCount = await this.prisma.order.count();
      const orderNumber = `SC-${new Date().getFullYear()}-${String(orderCount + 1001).padStart(4, '0')}`;

      // Si crédit dépassé et site configuré en rejet auto
      if (!creditResult.approved && auth.rejectOnOverdue) {
        const rejectedOrder = await this.prisma.order.create({
          data: {
            idempotencyKey,
            orderNumber,
            siteId: site.id,
            distributorId: distributor.id,
            productId: product.id,
            createdById: user.sub,
            quantity: qty,
            unit: product.unit,
            unitPriceXof,
            totalAmountXof,
            status: 'REJECTED',
            sapErpType: site.sapErpType,
            creditCheckPassed: false,
            creditSnapshotJson: JSON.stringify(creditResult),
            financialApprovalNote: 'Rejet automatisé : limite de crédit SAP dépassée',
            delegatedTransport: Boolean(dto.delegatedTransport),
            deliveryDestination: dto.deliveryDestination || distributor.city,
            expectedTruckPlate: dto.expectedTruckPlate || null,
            expectedDriverName: dto.expectedDriverName || null,
          },
          include: { site: true, distributor: true, product: true },
        });
        return { order: rejectedOrder, creditResult };
      }

      // Réservation atomique du quota et du stock
      if (quota) {
        await this.prisma.quotaAllocation.update({
          where: { id: quota.id },
          data: {
            reservedQty: { increment: qty },
            version: { increment: 1 },
          },
        });
      }
      await this.prisma.product.update({
        where: { id: product.id },
        data: { availableStock: { decrement: qty } },
      });

      // Si solvabilité dépassée -> Workflow d'approbation financière
      if (!creditResult.approved) {
        const pendingOrder = await this.prisma.order.create({
          data: {
            idempotencyKey,
            orderNumber,
            siteId: site.id,
            distributorId: distributor.id,
            productId: product.id,
            createdById: user.sub,
            quantity: qty,
            unit: product.unit,
            unitPriceXof,
            totalAmountXof,
            status: 'PENDING_FINANCIAL_APPROVAL',
            sapErpType: site.sapErpType,
            creditCheckPassed: false,
            creditSnapshotJson: JSON.stringify(creditResult),
            financialApprovalNote: creditResult.reason,
            delegatedTransport: Boolean(dto.delegatedTransport),
            deliveryDestination: dto.deliveryDestination || distributor.city,
            expectedTruckPlate: dto.expectedTruckPlate || null,
            expectedDriverName: dto.expectedDriverName || null,
          },
          include: { site: true, distributor: true, product: true },
        });
        return { order: pendingOrder, creditResult };
      }

      // 3. Solvabilité OK -> Création commande + Bon d'Enlèvement HMAC-SHA256 + SAP SalesOrder + Event Mesh
      const order = await this.prisma.order.create({
        data: {
          idempotencyKey,
          orderNumber,
          siteId: site.id,
          distributorId: distributor.id,
          productId: product.id,
          createdById: user.sub,
          quantity: qty,
          unit: product.unit,
          unitPriceXof,
          totalAmountXof,
          status: 'APPROVED',
          sapErpType: site.sapErpType,
          creditCheckPassed: true,
          creditSnapshotJson: JSON.stringify(creditResult),
          delegatedTransport: Boolean(dto.delegatedTransport),
          deliveryDestination: dto.deliveryDestination || distributor.city,
          expectedTruckPlate: dto.expectedTruckPlate || null,
          expectedDriverName: dto.expectedDriverName || null,
        },
        include: { site: true, distributor: true, product: true },
      });

      // Mise à jour de l'encours simulé SAP en mode MOCK
      if (site.sapIntegrationMode === 'MOCK') {
        await this.prisma.distributor.update({
          where: { id: distributor.id },
          data: { mockCurrentExposure: { increment: totalAmountXof } },
        });
      }

      const finalized = await this.issuePickupAndDispatchSap(order);
      return { order: finalized, creditResult };
    });
  }

  /**
   * Émet le Bon d'Enlèvement HMAC-SHA256, publie CreateSalesOrder_In vers SAP (S/4HANA ou B1),
   * et déclenche SafirCommerce.Order.TransportRequired si logistique déléguée.
   */
  async issuePickupAndDispatchSap(orderWithRelations: any) {
    const { site, distributor, product } = orderWithRelations;

    const { passCode, signed, expiresAt } = this.pickupPass.createSignedPickupData({
      orderNumber: orderWithRelations.orderNumber,
      siteCode: site.code,
      distributorCode: distributor.code,
      productSku: product.sku,
      authorizedQty: orderWithRelations.quantity,
      unit: orderWithRelations.unit as IndustrialUnit,
    });

    await this.prisma.pickupPass.create({
      data: {
        orderId: orderWithRelations.id,
        passCode,
        qrPayloadJson: JSON.stringify(signed),
        hmacSignature: signed.sig,
        expiresAt,
        status: 'ACTIVE',
      },
    });

    // Flux 2 : CreateSalesOrder_In (Asynchrone SAP Event Mesh + création SAP)
    await this.eventMesh.publish('CreateSalesOrder_In', 'SafirCommerce.SAP.CreateSalesOrder_In', {
      orderNumber: orderWithRelations.orderNumber,
      pickupPassCode: passCode,
      sapErpType: site.sapErpType,
      sapPlantCode: site.sapPlantCode,
      sapBusinessPartnerCode: distributor.sapBusinessPartnerCode,
      sapMaterialCode: product.sapMaterialCode,
      quantity: orderWithRelations.quantity,
      unitPriceXof: orderWithRelations.unitPriceXof,
    });

    const sapSo = await this.sap.createSalesOrder({
      site: {
        siteId: site.id,
        siteCode: site.code,
        sapErpType: site.sapErpType as SapErpType,
        sapPlantCode: site.sapPlantCode,
        sapSalesOrg: site.sapSalesOrg,
        sapCompanyCode: site.sapCompanyCode,
        sapIntegrationMode: site.sapIntegrationMode as SapIntegrationMode,
        sapEndpointUrl: site.sapEndpointUrl,
      },
      orderNumber: orderWithRelations.orderNumber,
      sapBusinessPartnerCode: distributor.sapBusinessPartnerCode,
      sapMaterialCode: product.sapMaterialCode,
      quantity: orderWithRelations.quantity,
      unitPriceXof: orderWithRelations.unitPriceXof,
      unit: orderWithRelations.unit,
      pickupPassCode: passCode,
    });

    // Flux 6 : Passerelle EDA vers Safir Transport si Logistique Déléguée
    let transportEventId: string | null = null;
    let transportStatus: string | null = null;
    if (orderWithRelations.delegatedTransport) {
      const estimatedTonnage =
        orderWithRelations.unit === 'VRAC_LIQUIDE_15C'
          ? Number(((orderWithRelations.quantity * product.densityFactor) / 1000).toFixed(2))
          : orderWithRelations.quantity;

      const evt = await this.eventMesh.publish(
        'SafirCommerce.Order.TransportRequired',
        'SafirCommerce.Order.TransportRequired',
        {
          orderId: orderWithRelations.id,
          orderNumber: orderWithRelations.orderNumber,
          pickupPassCode: passCode,
          sapErpType: site.sapErpType,
          sapSalesOrderNumber: sapSo.sapSalesOrderNumber,
          distributorName: distributor.legalName,
          distributorCode: distributor.code,
          loadingSite: {
            siteCode: site.code,
            siteName: site.name,
            city: site.city,
            type: site.type,
          },
          deliveryDestination: orderWithRelations.deliveryDestination || distributor.city,
          productName: product.name,
          productSku: product.sku,
          quantity: orderWithRelations.quantity,
          unit: orderWithRelations.unit,
          estimatedTonnage,
          priority: 'STANDARD',
        },
      );
      transportEventId = evt.eventId;
      transportStatus = 'REQUESTED';
    }

    return this.prisma.order.update({
      where: { id: orderWithRelations.id },
      data: {
        status: 'PICKUP_ISSUED',
        sapSalesOrderNumber: sapSo.sapSalesOrderNumber,
        transportEventId,
        transportStatus,
      },
      include: {
        site: true,
        distributor: true,
        product: true,
        pickupPass: true,
        gateCheck: true,
      },
    });
  }

  /**
   * Approbation financière exceptionnelle par l'Admin Usine (dérogation crédit)
   */
  async approveFinancialOverride(orderId: string, note?: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { site: true, distributor: true, product: true },
    });
    if (!order) throw new NotFoundException('Commande introuvable');
    if (order.status !== 'PENDING_FINANCIAL_APPROVAL') {
      throw new BadRequestException('Cette commande n\'est pas en attente d\'approbation financière');
    }

    await this.prisma.order.update({
      where: { id: orderId },
      data: {
        creditCheckPassed: true,
        financialApprovalNote: note || 'Dérogation financière validée par la Direction Usine',
      },
    });

    return this.issuePickupAndDispatchSap(order);
  }

  async rejectOrder(orderId: string, note?: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Commande introuvable');

    // Libérer la réservation quota & stock
    const quota = await this.prisma.quotaAllocation.findFirst({
      where: {
        siteId: order.siteId,
        distributorId: order.distributorId,
        productId: order.productId,
      },
    });
    if (quota && quota.reservedQty >= order.quantity) {
      await this.prisma.quotaAllocation.update({
        where: { id: quota.id },
        data: { reservedQty: { decrement: order.quantity } },
      });
    }
    await this.prisma.product.update({
      where: { id: order.productId },
      data: { availableStock: { increment: order.quantity } },
    });

    return this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: 'REJECTED',
        financialApprovalNote: note || 'Commande rejetée par l\'administrateur',
      },
      include: { site: true, distributor: true, product: true },
    });
  }

  async listOrders(user: any, siteId?: string) {
    const where: any = {};
    if (user.role === 'DISTRIBUTEUR' && user.distributorId) {
      where.distributorId = user.distributorId;
    } else if (user.role === 'AGENT_GUERITE' && user.siteId) {
      where.siteId = user.siteId;
    } else if (siteId) {
      where.siteId = siteId;
    }

    const orders = await this.prisma.order.findMany({
      where,
      include: {
        site: true,
        distributor: true,
        product: true,
        pickupPass: true,
        gateCheck: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 60,
    });

    return Promise.all(
      orders.map(async (o) => {
        let qrDataUrl: string | null = null;
        if (o.pickupPass) {
          qrDataUrl = await this.pickupPass.generateQrDataUrl(
            JSON.parse(o.pickupPass.qrPayloadJson),
          );
        }
        return {
          ...o,
          creditSnapshot: o.creditSnapshotJson ? JSON.parse(o.creditSnapshotJson) : null,
          pickupPass: o.pickupPass ? { ...o.pickupPass, qrDataUrl } : null,
        };
      }),
    );
  }
}
