export type UserRole = 'ADMIN_USINE' | 'DISTRIBUTEUR' | 'AGENT_GUERITE';

export type SiteType = 'MINOTERIE' | 'CIMENTERIE' | 'DEPOT_PETROLIER';

export type SapErpType = 'S4HANA' | 'SAP_B1';

export type SapIntegrationMode = 'MOCK' | 'LIVE';

export type IndustrialUnit =
  | 'VRAC_TONNES'
  | 'VRAC_LIQUIDE_15C'
  | 'SACS_PALETTES'
  | 'CONTENEURS';

export type QuotaPeriod = 'DAILY' | 'WEEKLY' | 'MONTHLY';

export type OrderStatus =
  | 'DRAFT'
  | 'PENDING_FINANCIAL_APPROVAL'
  | 'APPROVED'
  | 'PICKUP_ISSUED'
  | 'AT_GATE'
  | 'LOADED_PGI_POSTED'
  | 'REJECTED'
  | 'CANCELLED';

export type WeighingMode = 'WEIGHBRIDGE' | 'FLOWMETER';

export const INDUSTRIAL_UNIT_LABELS: Record<IndustrialUnit, { label: string; short: string; weighingMode: WeighingMode }> = {
  VRAC_TONNES: { label: 'Vrac (Tonnes)', short: 'T', weighingMode: 'WEIGHBRIDGE' },
  VRAC_LIQUIDE_15C: { label: 'Vrac Liquide (Litres à 15 °C)', short: 'L @15°C', weighingMode: 'FLOWMETER' },
  SACS_PALETTES: { label: 'Sacs (Tonnes / Palettes)', short: 'T (Sacs)', weighingMode: 'WEIGHBRIDGE' },
  CONTENEURS: { label: 'Conteneurs d\'emballage', short: 'Cont.', weighingMode: 'WEIGHBRIDGE' },
};

export interface SapCreditCheckResult {
  erpType: SapErpType;
  mode: SapIntegrationMode;
  sapBusinessPartnerCode: string;
  creditLimit: number;
  currentExposure: number;
  validatedDeposits: number;
  availableCredit: number;
  currency: string;
  requestedAmount: number;
  approved: boolean;
  reason?: string;
  endpointCalled: string;
  latencyMs: number;
  rawPayload: Record<string, unknown>;
}

export interface SapSalesOrderResult {
  erpType: SapErpType;
  mode: SapIntegrationMode;
  sapSalesOrderNumber: string;
  status: 'CREATED' | 'QUEUED';
  endpointCalled: string;
  latencyMs: number;
  rawPayload: Record<string, unknown>;
}

export interface SapPostGoodsIssueResult {
  erpType: SapErpType;
  mode: SapIntegrationMode;
  sapMaterialDocumentNumber: string;
  sapInvoiceNumber: string;
  postedQuantity: number;
  endpointCalled: string;
  latencyMs: number;
  rawPayload: Record<string, unknown>;
}

export interface PickupQrPayload {
  v: 1;
  passCode: string;
  orderNumber: string;
  siteCode: string;
  distributorCode: string;
  productSku: string;
  authorizedQty: number;
  unit: IndustrialUnit;
  iat: number;
  exp: number;
  sig: string;
}

export interface TransportRequiredEventPayload {
  eventId: string;
  eventType: 'SafirCommerce.Order.TransportRequired';
  timestamp: string;
  source: 'safir-commerce';
  data: {
    orderId: string;
    orderNumber: string;
    pickupPassCode: string;
    sapErpType: SapErpType;
    sapSalesOrderNumber?: string;
    distributorName: string;
    distributorCode: string;
    loadingSite: {
      siteCode: string;
      siteName: string;
      city: string;
      type: SiteType;
    };
    deliveryDestination: string;
    productName: string;
    productSku: string;
    quantity: number;
    unit: IndustrialUnit;
    estimatedTonnage: number;
    priority: 'STANDARD' | 'URGENT';
  };
}
