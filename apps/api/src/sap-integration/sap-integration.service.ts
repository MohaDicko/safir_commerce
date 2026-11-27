import { Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SapS4HanaAdapter } from './sap-s4hana.adapter';
import { SapB1Adapter } from './sap-b1.adapter';
import {
  CreateSalesOrderRequest,
  CreditCheckRequest,
  PostGoodsIssueRequest,
  SapErpAdapter,
} from './sap-adapter.interface';
import { SapErpType, SapIntegrationMode } from '@safir/shared';

@Injectable()
export class SapIntegrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly s4hana: SapS4HanaAdapter,
    private readonly sapB1: SapB1Adapter,
  ) {}

  private resolveAdapter(erpType: SapErpType): SapErpAdapter {
    return erpType === 'SAP_B1' ? this.sapB1 : this.s4hana;
  }

  async checkCreditLimit(req: CreditCheckRequest) {
    const adapter = this.resolveAdapter(req.site.sapErpType);
    const correlationId = `sap_${crypto.randomUUID().slice(0, 10)}`;

    const result = await adapter.getBusinessPartnerCreditLimit(req);

    await this.prisma.sapIntegrationLog.create({
      data: {
        flowName: 'GetBusinessPartnerCreditLimit',
        exchangeMode: 'SYNC_REST_ODATA',
        sapErpType: result.erpType,
        executionMode: result.mode,
        endpoint: result.endpointCalled,
        status: result.approved ? 'SUCCESS' : 'FALLBACK_APPROVAL',
        latencyMs: result.latencyMs,
        correlationId,
        requestJson: JSON.stringify({
          siteCode: req.site.siteCode,
          sapBusinessPartnerCode: req.sapBusinessPartnerCode,
          requestedAmountXof: req.requestedAmountXof,
        }),
        responseJson: JSON.stringify(result.rawPayload),
      },
    });

    return result;
  }

  async createSalesOrder(req: CreateSalesOrderRequest) {
    const adapter = this.resolveAdapter(req.site.sapErpType);
    const correlationId = `sap_${crypto.randomUUID().slice(0, 10)}`;

    const result = await adapter.createSalesOrder(req);

    await this.prisma.sapIntegrationLog.create({
      data: {
        flowName: 'CreateSalesOrder_In',
        exchangeMode: 'ASYNC_EVENT_MESH',
        sapErpType: result.erpType,
        executionMode: result.mode,
        endpoint: result.endpointCalled,
        status: 'SUCCESS',
        latencyMs: result.latencyMs,
        correlationId,
        requestJson: JSON.stringify({
          orderNumber: req.orderNumber,
          sapBusinessPartnerCode: req.sapBusinessPartnerCode,
          sapMaterialCode: req.sapMaterialCode,
          quantity: req.quantity,
        }),
        responseJson: JSON.stringify(result.rawPayload),
      },
    });

    return result;
  }

  async postGoodsIssue(req: PostGoodsIssueRequest) {
    const adapter = this.resolveAdapter(req.site.sapErpType);
    const correlationId = `sap_${crypto.randomUUID().slice(0, 10)}`;

    const result = await adapter.postGoodsIssue(req);

    await this.prisma.sapIntegrationLog.create({
      data: {
        flowName: 'PostGoodsIssue_Out',
        exchangeMode: 'SYNC_WEBHOOK',
        sapErpType: result.erpType,
        executionMode: result.mode,
        endpoint: result.endpointCalled,
        status: 'SUCCESS',
        latencyMs: result.latencyMs,
        correlationId,
        requestJson: JSON.stringify({
          orderNumber: req.orderNumber,
          sapSalesOrderNumber: req.sapSalesOrderNumber,
          validatedQuantity: req.validatedQuantity,
          truckPlate: req.truckPlate,
        }),
        responseJson: JSON.stringify(result.rawPayload),
      },
    });

    return result;
  }

  async listLogs(limit = 40) {
    const logs = await this.prisma.sapIntegrationLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return logs.map((l) => ({
      ...l,
      request: JSON.parse(l.requestJson),
      response: JSON.parse(l.responseJson),
    }));
  }

  async replayLog(logId: string) {
    const log = await this.prisma.sapIntegrationLog.findUnique({ where: { id: logId } });
    if (!log) {
      throw new NotFoundException('Entrée de journal SAP introuvable');
    }

    const req = JSON.parse(log.requestJson) as Record<string, any>;
    const erpType = log.sapErpType as SapErpType;
    const adapter = this.resolveAdapter(erpType);

    const order = req.orderNumber
      ? await this.prisma.order.findUnique({
          where: { orderNumber: req.orderNumber },
          include: { site: true, distributor: true, product: true, pickupPass: true },
        })
      : null;

    const site =
      order?.site ||
      (req.siteCode
        ? await this.prisma.industrialSite.findUnique({ where: { code: req.siteCode } })
        : null) ||
      (await this.prisma.industrialSite.findFirst({ where: { sapErpType: erpType } }));

    if (!site) {
      throw new NotFoundException('Aucun site industriel correspondant pour rejouer le flux SAP');
    }

    const siteCtx = {
      siteId: site.id,
      siteCode: site.code,
      sapErpType: erpType,
      sapPlantCode: site.sapPlantCode,
      sapSalesOrg: site.sapSalesOrg,
      sapCompanyCode: site.sapCompanyCode,
      sapIntegrationMode: site.sapIntegrationMode as SapIntegrationMode,
      sapEndpointUrl: site.sapEndpointUrl,
    };

    const correlationId = `replay_${log.correlationId}`;
    let replayedResult: any;

    if (log.flowName === 'GetBusinessPartnerCreditLimit') {
      const distributor = req.sapBusinessPartnerCode
        ? await this.prisma.distributor.findFirst({
            where: { sapBusinessPartnerCode: req.sapBusinessPartnerCode },
          })
        : null;
      replayedResult = await adapter.getBusinessPartnerCreditLimit({
        site: siteCtx,
        sapBusinessPartnerCode: req.sapBusinessPartnerCode || distributor?.sapBusinessPartnerCode || 'BP-REPLAY',
        requestedAmountXof: Number(req.requestedAmountXof ?? 0),
        mockCreditLimit: distributor?.defaultCreditLimit ?? 100000000,
        mockCurrentExposure: distributor?.mockCurrentExposure ?? 0,
        mockValidatedDeposits: distributor?.mockValidatedDeposits ?? 0,
      });
    } else if (log.flowName === 'CreateSalesOrder_In') {
      replayedResult = await adapter.createSalesOrder({
        site: siteCtx,
        orderNumber: req.orderNumber || order?.orderNumber || 'SC-REPLAY',
        sapBusinessPartnerCode: req.sapBusinessPartnerCode || order?.distributor.sapBusinessPartnerCode || 'BP-REPLAY',
        sapMaterialCode: req.sapMaterialCode || order?.product.sapMaterialCode || 'MAT-REPLAY',
        quantity: Number(req.quantity ?? order?.quantity ?? 1),
        unitPriceXof: Number(order?.unitPriceXof ?? 100000),
        unit: order?.unit || 'VRAC_TONNES',
        pickupPassCode: order?.pickupPass?.passCode || 'BE-REPLAY',
      });
    } else {
      replayedResult = await adapter.postGoodsIssue({
        site: siteCtx,
        orderNumber: req.orderNumber || order?.orderNumber || 'SC-REPLAY',
        sapSalesOrderNumber: req.sapSalesOrderNumber || order?.sapSalesOrderNumber || 'SO-REPLAY',
        sapBusinessPartnerCode: order?.distributor.sapBusinessPartnerCode || 'BP-REPLAY',
        sapMaterialCode: order?.product.sapMaterialCode || 'MAT-REPLAY',
        validatedQuantity: Number(req.validatedQuantity ?? order?.quantity ?? 1),
        unit: order?.unit || 'VRAC_TONNES',
        truckPlate: req.truckPlate || order?.expectedTruckPlate || 'ML-REPLAY',
        driverName: order?.expectedDriverName || 'Reprise DSI',
        pickupPassCode: order?.pickupPass?.passCode || 'BE-REPLAY',
      });
    }

    const updated = await this.prisma.sapIntegrationLog.update({
      where: { id: logId },
      data: { replayCount: { increment: 1 } },
    });

    await this.prisma.sapIntegrationLog.create({
      data: {
        flowName: log.flowName,
        exchangeMode: log.exchangeMode,
        sapErpType: erpType,
        executionMode: replayedResult.mode || log.executionMode,
        endpoint: replayedResult.endpointCalled || log.endpoint,
        status:
          log.flowName === 'GetBusinessPartnerCreditLimit' && !replayedResult.approved
            ? 'FALLBACK_APPROVAL'
            : 'SUCCESS',
        latencyMs: replayedResult.latencyMs ?? 0,
        correlationId,
        requestJson: log.requestJson,
        responseJson: JSON.stringify(replayedResult.rawPayload || replayedResult),
      },
    });

    return {
      originalLogId: logId,
      replayCount: updated.replayCount,
      replayedResult,
    };
  }

  async updateSiteSapConfig(
    siteId: string,
    dto: {
      sapErpType: SapErpType;
      sapIntegrationMode: SapIntegrationMode;
      sapEndpointUrl?: string;
      sapPlantCode?: string;
      sapCompanyCode?: string;
      weighingTolerancePct?: number;
    },
  ) {
    return this.prisma.industrialSite.update({
      where: { id: siteId },
      data: {
        sapErpType: dto.sapErpType,
        sapIntegrationMode: dto.sapIntegrationMode,
        ...(dto.sapEndpointUrl !== undefined ? { sapEndpointUrl: dto.sapEndpointUrl } : {}),
        ...(dto.sapPlantCode ? { sapPlantCode: dto.sapPlantCode } : {}),
        ...(dto.sapCompanyCode ? { sapCompanyCode: dto.sapCompanyCode } : {}),
        ...(dto.weighingTolerancePct !== undefined
          ? { weighingTolerancePct: Number(dto.weighingTolerancePct) }
          : {}),
      },
    });
  }
}
