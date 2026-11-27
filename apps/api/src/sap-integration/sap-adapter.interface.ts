import {
  SapCreditCheckResult,
  SapErpType,
  SapIntegrationMode,
  SapPostGoodsIssueResult,
  SapSalesOrderResult,
} from '@safir/shared';

export interface SapSiteContext {
  siteId: string;
  siteCode: string;
  sapErpType: SapErpType;
  sapPlantCode: string;
  sapSalesOrg: string;
  sapCompanyCode: string;
  sapIntegrationMode: SapIntegrationMode;
  sapEndpointUrl?: string | null;
}

export interface CreditCheckRequest {
  site: SapSiteContext;
  sapBusinessPartnerCode: string;
  requestedAmountXof: number;
  // Valeurs utilisées uniquement en mode MOCK pour simuler le solde ERP
  mockCreditLimit: number;
  mockCurrentExposure: number;
  mockValidatedDeposits: number;
}

export interface CreateSalesOrderRequest {
  site: SapSiteContext;
  orderNumber: string;
  sapBusinessPartnerCode: string;
  sapMaterialCode: string;
  quantity: number;
  unitPriceXof: number;
  unit: string;
  pickupPassCode: string;
}

export interface PostGoodsIssueRequest {
  site: SapSiteContext;
  orderNumber: string;
  sapSalesOrderNumber: string;
  sapBusinessPartnerCode: string;
  sapMaterialCode: string;
  validatedQuantity: number;
  unit: string;
  truckPlate: string;
  driverName: string;
  pickupPassCode: string;
}

export interface SapErpAdapter {
  readonly erpType: SapErpType;
  getBusinessPartnerCreditLimit(req: CreditCheckRequest): Promise<SapCreditCheckResult>;
  createSalesOrder(req: CreateSalesOrderRequest): Promise<SapSalesOrderResult>;
  postGoodsIssue(req: PostGoodsIssueRequest): Promise<SapPostGoodsIssueResult>;
}
