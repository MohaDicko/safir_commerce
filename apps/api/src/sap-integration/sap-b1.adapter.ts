import { Injectable, Logger } from '@nestjs/common';
import {
  SapCreditCheckResult,
  SapPostGoodsIssueResult,
  SapSalesOrderResult,
} from '@safir/shared';
import {
  CreateSalesOrderRequest,
  CreditCheckRequest,
  PostGoodsIssueRequest,
  SapErpAdapter,
} from './sap-adapter.interface';

/**
 * Adaptateur SAP Business One (Service Layer v2).
 * - Mode LIVE : Authentification /Login (cookie B1SESSION) puis appels REST /BusinessPartners, /Orders, /DeliveryNotes.
 * - Mode MOCK : Simulation fidèle aux objets SAP B1 Service Layer v2 (CardCode, CreditLimit, CurrentAccountBalance, DocEntry, DocNum).
 */
@Injectable()
export class SapB1Adapter implements SapErpAdapter {
  readonly erpType = 'SAP_B1' as const;
  private readonly logger = new Logger(SapB1Adapter.name);

  private getBaseUrl(override?: string | null) {
    return (
      override ||
      process.env.SAP_B1_SERVICE_LAYER_URL ||
      'https://sap-b1.safir-mali.local:50000/b1s/v2'
    ).replace(/\/$/, '');
  }

  private async loginB1(baseUrl: string, companyDb?: string): Promise<string> {
    const res = await fetch(`${baseUrl}/Login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        CompanyDB: companyDb || process.env.SAP_B1_COMPANY_DB || 'SAFIR_MALI_PROD',
        UserName: process.env.SAP_B1_USERNAME || 'manager',
        Password: process.env.SAP_B1_PASSWORD || 'change_me',
      }),
    });
    if (!res.ok) {
      throw new Error(`SAP B1 Service Layer Login failed (${res.status})`);
    }
    const setCookie = res.headers.get('set-cookie') || '';
    const json = (await res.json()) as { SessionId?: string };
    return setCookie || `B1SESSION=${json.SessionId}`;
  }

  async getBusinessPartnerCreditLimit(req: CreditCheckRequest): Promise<SapCreditCheckResult> {
    const start = Date.now();
    const baseUrl = this.getBaseUrl(req.site.sapEndpointUrl);
    const endpoint = `${baseUrl}/BusinessPartners('${req.sapBusinessPartnerCode}')?$select=CardCode,CardName,CreditLimit,CurrentAccountBalance,OpenDeliveryNotesBalance,OpenOrdersBalance,Currency`;

    if (req.site.sapIntegrationMode === 'LIVE') {
      try {
        const cookie = await this.loginB1(baseUrl, req.site.sapCompanyCode);
        const res = await fetch(endpoint, {
          method: 'GET',
          headers: { Cookie: cookie, Accept: 'application/json' },
        });
        if (!res.ok) {
          throw new Error(`SAP B1 CreditCheck HTTP ${res.status}: ${await res.text()}`);
        }
        const json = (await res.json()) as Record<string, any>;
        const creditLimit = Number(json.CreditLimit ?? 0);
        const currentExposure =
          Number(json.CurrentAccountBalance ?? 0) + Number(json.OpenDeliveryNotesBalance ?? 0);
        const validatedDeposits = 0;
        const availableCredit = creditLimit - currentExposure + validatedDeposits;
        const approved = req.requestedAmountXof <= availableCredit;

        return {
          erpType: 'SAP_B1',
          mode: 'LIVE',
          sapBusinessPartnerCode: req.sapBusinessPartnerCode,
          creditLimit,
          currentExposure,
          validatedDeposits,
          availableCredit,
          currency: json.Currency === '##' ? 'XOF' : json.Currency || 'XOF',
          requestedAmount: req.requestedAmountXof,
          approved,
          reason: approved
            ? 'Solvabilité confirmée par SAP Business One Service Layer'
            : 'Limite de crédit SAP Business One dépassée — bascule approbation financière',
          endpointCalled: endpoint,
          latencyMs: Date.now() - start,
          rawPayload: json,
        };
      } catch (err: any) {
        this.logger.error(`Erreur SAP B1 LIVE CreditCheck: ${err.message}`);
        throw err;
      }
    }

    await new Promise((r) => setTimeout(r, 75));
    const availableCredit = req.mockCreditLimit - req.mockCurrentExposure + req.mockValidatedDeposits;
    const approved = req.requestedAmountXof <= availableCredit;

    const rawPayload = {
      'odata.metadata': `${baseUrl}/$metadata#BusinessPartners/@Element`,
      CardCode: req.sapBusinessPartnerCode,
      CompanyDB: req.site.sapCompanyCode,
      CreditLimit: req.mockCreditLimit,
      CurrentAccountBalance: req.mockCurrentExposure,
      DownPaymentClearAct: req.mockValidatedDeposits,
      AvailableCreditXOF: availableCredit,
      Currency: 'XOF',
      Approved: approved,
      ServiceLayerVersion: 'SAP_B1_10.0_FP2405',
    };

    return {
      erpType: 'SAP_B1',
      mode: 'MOCK',
      sapBusinessPartnerCode: req.sapBusinessPartnerCode,
      creditLimit: req.mockCreditLimit,
      currentExposure: req.mockCurrentExposure,
      validatedDeposits: req.mockValidatedDeposits,
      availableCredit,
      currency: 'XOF',
      requestedAmount: req.requestedAmountXof,
      approved,
      reason: approved
        ? 'Solvabilité validée (SAP B1 Service Layer v2)'
        : `Plafond SAP B1 dépassé : disponible ${availableCredit.toLocaleString('fr-FR')} XOF < demandé ${req.requestedAmountXof.toLocaleString('fr-FR')} XOF`,
      endpointCalled: endpoint,
      latencyMs: Date.now() - start,
      rawPayload,
    };
  }

  async createSalesOrder(req: CreateSalesOrderRequest): Promise<SapSalesOrderResult> {
    const start = Date.now();
    const baseUrl = this.getBaseUrl(req.site.sapEndpointUrl);
    const endpoint = `${baseUrl}/Orders`;

    const b1Payload = {
      CardCode: req.sapBusinessPartnerCode,
      NumAtCard: req.orderNumber,
      DocDueDate: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
      Comments: `Safir Commerce | Bon d'Enlèvement ${req.pickupPassCode}`,
      DocumentLines: [
        {
          ItemCode: req.sapMaterialCode,
          WarehouseCode: req.site.sapPlantCode,
          Quantity: req.quantity,
          UnitPrice: req.unitPriceXof,
          Currency: 'XOF',
        },
      ],
    };

    if (req.site.sapIntegrationMode === 'LIVE') {
      const cookie = await this.loginB1(baseUrl, req.site.sapCompanyCode);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify(b1Payload),
      });
      if (!res.ok) {
        throw new Error(`SAP B1 CreateOrder HTTP ${res.status}: ${await res.text()}`);
      }
      const json = (await res.json()) as Record<string, any>;
      return {
        erpType: 'SAP_B1',
        mode: 'LIVE',
        sapSalesOrderNumber: `B1-ORDR-${json.DocNum || json.DocEntry}`,
        status: 'CREATED',
        endpointCalled: endpoint,
        latencyMs: Date.now() - start,
        rawPayload: json,
      };
    }

    await new Promise((r) => setTimeout(r, 65));
    const docNum = Math.floor(200000 + Math.random() * 799999);
    return {
      erpType: 'SAP_B1',
      mode: 'MOCK',
      sapSalesOrderNumber: `B1-ORDR-${docNum}`,
      status: 'CREATED',
      endpointCalled: endpoint,
      latencyMs: Date.now() - start,
      rawPayload: {
        DocEntry: docNum,
        DocNum: docNum,
        DocumentStatus: 'bost_Open',
        ...b1Payload,
      },
    };
  }

  async postGoodsIssue(req: PostGoodsIssueRequest): Promise<SapPostGoodsIssueResult> {
    const start = Date.now();
    const baseUrl = this.getBaseUrl(req.site.sapEndpointUrl);
    const endpoint = `${baseUrl}/DeliveryNotes`;

    const b1DeliveryPayload = {
      CardCode: req.sapBusinessPartnerCode,
      NumAtCard: req.pickupPassCode,
      Comments: `Sortie Guérite ${req.truckPlate} (${req.driverName}) | Ref ${req.sapSalesOrderNumber}`,
      DocumentLines: [
        {
          ItemCode: req.sapMaterialCode,
          WarehouseCode: req.site.sapPlantCode,
          Quantity: req.validatedQuantity,
        },
      ],
    };

    if (req.site.sapIntegrationMode === 'LIVE') {
      const cookie = await this.loginB1(baseUrl, req.site.sapCompanyCode);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify(b1DeliveryPayload),
      });
      if (!res.ok) {
        throw new Error(`SAP B1 DeliveryNotes HTTP ${res.status}: ${await res.text()}`);
      }
      const json = (await res.json()) as Record<string, any>;
      return {
        erpType: 'SAP_B1',
        mode: 'LIVE',
        sapMaterialDocumentNumber: `B1-DLN-${json.DocNum || json.DocEntry}`,
        sapInvoiceNumber: `B1-INV-${json.DocNum || json.DocEntry}`,
        postedQuantity: req.validatedQuantity,
        endpointCalled: endpoint,
        latencyMs: Date.now() - start,
        rawPayload: json,
      };
    }

    await new Promise((r) => setTimeout(r, 90));
    const dlnNum = Math.floor(500000 + Math.random() * 499999);
    const invNum = Math.floor(800000 + Math.random() * 199999);
    return {
      erpType: 'SAP_B1',
      mode: 'MOCK',
      sapMaterialDocumentNumber: `B1-DLN-${dlnNum}`,
      sapInvoiceNumber: `B1-INV-${invNum}`,
      postedQuantity: req.validatedQuantity,
      endpointCalled: endpoint,
      latencyMs: Date.now() - start,
      rawPayload: {
        DocEntry: dlnNum,
        DocNum: dlnNum,
        AutoTriggeredInvoiceDocNum: invNum,
        ...b1DeliveryPayload,
      },
    };
  }
}
