import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

// In-memory state for standalone Vercel demo
const mockSites = [
  {
    id: 'site-gmb',
    code: 'GMB-BKO',
    name: 'Grands Moulins de Bamako (Minoterie)',
    sapErpType: 'S4HANA',
    sapPlantCode: 'PL-1010',
    sapCompanyCode: 'ML10',
    sapSalesOrg: 'SO-1000',
    sapIntegrationMode: 'LIVE_MOCK',
    sapEndpointUrl: 'https://s4hana.safir.cloud/sap/opu/odata4/sap/api_salesorder/srvd_a2x/sap/salesorder/0001',
    weighingTolerancePct: 3.0,
  },
  {
    id: 'site-cimal',
    code: 'CIMAL-DIA',
    name: 'Cimenteries du Mali (CIMAL)',
    sapErpType: 'S4HANA',
    sapPlantCode: 'PL-2010',
    sapCompanyCode: 'ML20',
    sapSalesOrg: 'SO-2000',
    sapIntegrationMode: 'LIVE_MOCK',
    sapEndpointUrl: 'https://s4hana.safir.cloud/sap/opu/odata4/sap/api_salesorder/srvd_a2x/sap/salesorder/0001',
    weighingTolerancePct: 2.5,
  },
  {
    id: 'site-dpk',
    code: 'DPK-KLK',
    name: 'Dépôt Pétrolier de Koulikoro',
    sapErpType: 'SAP_B1',
    sapPlantCode: 'PL-3010',
    sapCompanyCode: 'ML30',
    sapSalesOrg: 'SO-3000',
    sapIntegrationMode: 'LIVE_MOCK',
    sapEndpointUrl: 'https://sapb1.safir.cloud:50000/b1s/v2',
    weighingTolerancePct: 1.5,
  },
];

const mockSapLogs = [
  {
    id: 'sap-log-1',
    flowName: 'CreateSalesOrder_In',
    sapErpType: 'S4HANA',
    exchangeMode: 'SYNCHRONOUS',
    executionMode: 'ODATA_V4',
    status: 'SUCCESS',
    replayCount: 0,
    latencyMs: 34,
    createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    endpoint: '/sap/opu/odata4/sap/api_salesorder/srvd_a2x/sap/salesorder/0001/SalesOrder',
    request: {
      SalesOrderType: 'OR',
      SalesOrganization: 'SO-1000',
      DistributionChannel: '10',
      OrganizationDivision: '00',
      SoldToParty: 'BP-100450',
      PurchaseOrderByCustomer: 'SC-2026-1004',
      to_Item: [
        {
          Material: 'GMB-FAR-T55-SAC',
          RequestedQuantity: '20',
          RequestedQuantityUnit: 'SAC',
        },
      ],
    },
    response: {
      SalesOrder: '400657695',
      TotalNetAmount: '7560000',
      TransactionCurrency: 'XOF',
      OverallDeliveryStatus: 'A',
    },
  },
  {
    id: 'sap-log-2',
    flowName: 'PostGoodsIssue_Out',
    sapErpType: 'S4HANA',
    exchangeMode: 'SYNCHRONOUS',
    executionMode: 'ODATA_V4',
    status: 'SUCCESS',
    replayCount: 0,
    latencyMs: 22,
    createdAt: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    endpoint: '/sap/opu/odata4/sap/api_outbound_delivery/srvd_a2x/sap/outbounddelivery/0001/PostGoodsIssue',
    request: {
      DeliveryDocument: '800412903',
      ActualGoodsMovementDate: '2026-11-27',
      PostingDate: '2026-11-27',
    },
    response: {
      MaterialDocument: '900412903',
      MaterialDocumentYear: '2026',
      Status: 'POSTED',
      AccountingDocument: '9000957741',
    },
  },
  {
    id: 'sap-log-3',
    flowName: 'CreditCheck_BP_In',
    sapErpType: 'S4HANA',
    exchangeMode: 'SYNCHRONOUS',
    executionMode: 'ODATA_V4',
    status: 'SUCCESS',
    replayCount: 0,
    latencyMs: 14,
    createdAt: new Date(Date.now() - 1000 * 60 * 65).toISOString(),
    endpoint: '/sap/opu/odata4/sap/api_business_partner/srvd_a2x/sap/businesspartner/0001/A_CreditProfile',
    request: {
      BusinessPartner: 'BP-100450',
      CreditSegment: 'CS-0001',
    },
    response: {
      CreditLimitAmount: '120000000',
      CreditExposureAmount: '38450000',
      Currency: 'XOF',
      CreditCheckStatus: 'PASSED',
    },
  },
  {
    id: 'sap-log-4',
    flowName: 'B1_DeliveryNotes_Post',
    sapErpType: 'SAP_B1',
    exchangeMode: 'SYNCHRONOUS',
    executionMode: 'SERVICE_LAYER',
    status: 'SUCCESS',
    replayCount: 0,
    latencyMs: 41,
    createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    endpoint: 'https://sapb1.safir.cloud:50000/b1s/v2/DeliveryNotes',
    request: {
      CardCode: 'C100450',
      DocDate: '2026-11-27',
      DocumentLines: [
        {
          ItemCode: 'DPK-GO-VRAC',
          Quantity: 30000,
          WarehouseCode: 'WH-01',
        },
      ],
    },
    response: {
      DocEntry: 98412,
      DocNum: 50412,
      DocTotal: 21300000,
      DocStatus: 'bost_Close',
    },
  },
];

const mockEvents = [
  {
    id: 'evt-mesh-1',
    eventType: 'SafirCommerce.Order.TransportRequired',
    status: 'PUBLISHED',
    publishedAt: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
    payload: {
      topic: 'safir/logistics/transport-required',
      orderNumber: 'SC-2026-1004',
      siteCode: 'GMB-BKO',
      truckPlate: 'ML-4821-MD',
      driverName: 'Sékou TRAORÉ',
      targetQuantity: 20,
      unit: 'SACS_PALETTES',
      carrier: 'Flotte Propre SOCIM',
      requiresEscort: false,
    },
  },
  {
    id: 'evt-mesh-2',
    eventType: 'SafirCommerce.Order.PickupPassIssued',
    status: 'ACKNOWLEDGED',
    publishedAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
    payload: {
      topic: 'safir/pickup/pass-issued',
      orderNumber: 'SC-2026-1004',
      passCode: 'SAFIR-2026-GMB-8821',
      securityHash: 'a89c2041ef942d904b771e8432a901f4c107e3240b9201a4e12c6f108d927a41',
      expiresAt: '2026-11-28T18:00:00Z',
    },
  },
  {
    id: 'evt-mesh-3',
    eventType: 'Sap.S4Hana.PostGoodsIssue.Created',
    status: 'ACKNOWLEDGED',
    publishedAt: new Date(Date.now() - 1000 * 60 * 44).toISOString(),
    payload: {
      topic: 'sap/s4/pgi/posted',
      deliveryDocument: '800412903',
      sapMaterialDoc: 'DOC-MAT-900412',
      sapInvoiceNumber: 'FAC-9000957741',
      pgiTimestamp: '2026-11-27T10:14:00Z',
    },
  },
];

let mockOrders: any[] = [
  {
    id: 'ord-1004',
    orderNumber: 'SC-2026-1004',
    status: 'PICKUP_ISSUED',
    quantity: 20,
    unit: 'SACS_PALETTES',
    totalAmountXof: 7560000,
    createdAt: '2026-11-23T10:15:00Z',
    sapSalesOrderNumber: '400657695',
    sapErpType: 'S4HANA',
    delegatedTransport: false,
    expectedTruckPlate: 'ML-4821-MD',
    expectedDriverName: 'Sékou TRAORÉ',
    product: {
      id: 'prod-gmb-t55',
      sku: 'GMB-FAR-T55-SAC',
      name: 'Farine Boulangère Type 55 (Sacs 50 kg / Palettes)',
      unit: 'SACS_PALETTES',
    },
    site: {
      id: 'site-gmb',
      code: 'GMB-BKO',
      name: 'Grands Moulins de Bamako (Minoterie)',
      sapErpType: 'S4HANA',
    },
    distributor: {
      id: 'dist-socim',
      legalName: 'SOCIM Mali Distribution SARL',
      sapBusinessPartnerCode: 'BP-100450',
    },
    pickupPass: {
      id: 'pass-1004',
      passCode: 'SAFIR-2026-GMB-8821',
      qrPayloadRaw: JSON.stringify({
        v: 1,
        passCode: 'SAFIR-2026-GMB-8821',
        orderNumber: 'SC-2026-1004',
        truckPlate: 'ML-4821-MD',
        driverName: 'Sékou TRAORÉ',
        targetQuantity: 20,
        unit: 'SACS_PALETTES',
        sig: 'a89c2041ef942d904b771e8432a901f4c107e3240b9201a4e12c6f108d927a41',
      }),
      securityHash: 'a89c2041ef942d904b771e8432a901f4c107e3240b9201a4e12c6f108d927a41',
      expiresAt: '2026-11-28T18:00:00Z',
    },
  },
  {
    id: 'ord-1003',
    orderNumber: 'SC-2026-1003',
    status: 'PICKUP_ISSUED',
    quantity: 20,
    unit: 'SACS_PALETTES',
    totalAmountXof: 7560000,
    createdAt: '2026-11-23T08:30:00Z',
    sapSalesOrderNumber: '400662185',
    sapErpType: 'S4HANA',
    delegatedTransport: false,
    expectedTruckPlate: 'ML-9920-BA',
    expectedDriverName: 'Amadou KONE',
    product: {
      id: 'prod-gmb-t55',
      sku: 'GMB-FAR-T55-SAC',
      name: 'Farine Boulangère Type 55 (Sacs 50 kg / Palettes)',
      unit: 'SACS_PALETTES',
    },
    site: {
      id: 'site-gmb',
      code: 'GMB-BKO',
      name: 'Grands Moulins de Bamako (Minoterie)',
      sapErpType: 'S4HANA',
    },
    distributor: {
      id: 'dist-socim',
      legalName: 'SOCIM Mali Distribution SARL',
      sapBusinessPartnerCode: 'BP-100450',
    },
    pickupPass: {
      id: 'pass-1003',
      passCode: 'BE-2026-C0E2D2',
      qrPayloadRaw: '{"v":1,"passCode":"BE-2026-C0E2D2","sig":"981aef..."}',
      securityHash: '981aef772b1092a40b3c8812e34a01c89012f4510b9912a76e108d920141bca2',
      expiresAt: '2026-11-28T18:00:00Z',
    },
  },
  {
    id: 'ord-1001',
    orderNumber: 'SC-2026-1001',
    status: 'LOADED_PGI_POSTED',
    quantity: 25,
    unit: 'SACS_PALETTES',
    totalAmountXof: 9450000,
    createdAt: '2026-11-22T14:10:00Z',
    sapSalesOrderNumber: '400943102',
    sapDeliveryNumber: '800412903',
    sapBillingDocNumber: '9000957741',
    sapErpType: 'S4HANA',
    delegatedTransport: true,
    product: {
      id: 'prod-gmb-t55',
      sku: 'GMB-FAR-T55-SAC',
      name: 'Farine Boulangère Type 55 (Sacs 50 kg / Palettes)',
      unit: 'SACS_PALETTES',
    },
    site: {
      id: 'site-gmb',
      code: 'GMB-BKO',
      name: 'Grands Moulins de Bamako (Minoterie)',
      sapErpType: 'S4HANA',
    },
    distributor: {
      id: 'dist-socim',
      legalName: 'SOCIM Mali Distribution SARL',
      sapBusinessPartnerCode: 'BP-100450',
    },
  },
];

const mockProducts = [
  {
    id: 'prod-gmb-t55',
    sku: 'GMB-FAR-T55-SAC',
    name: 'Farine Boulangère Type 55 (Sacs 50 kg / Palettes)',
    industrialCategory: 'MINOTERIE',
    unit: 'SACS_PALETTES',
    basePriceXof: 390000,
    effectivePriceXof: 378000,
    currentStock: 1765,
    availableForSale: 1420,
    allocatedTons: 345,
    siteId: 'site-gmb',
    site: {
      id: 'site-gmb',
      code: 'GMB-BKO',
      name: 'Grands Moulins de Bamako',
      sapErpType: 'S4HANA',
    },
  },
  {
    id: 'prod-gmb-son',
    sku: 'GMB-SON-VRAC',
    name: 'Son de Blé Industriel (Vrac Benne)',
    industrialCategory: 'ALIMENTATION_ANIMALE',
    unit: 'VRAC_TONNES',
    basePriceXof: 145000,
    effectivePriceXof: 138000,
    currentStock: 920,
    availableForSale: 750,
    allocatedTons: 170,
    siteId: 'site-gmb',
    site: {
      id: 'site-gmb',
      code: 'GMB-BKO',
      name: 'Grands Moulins de Bamako',
      sapErpType: 'S4HANA',
    },
  },
  {
    id: 'prod-cimal-cpj45',
    sku: 'CIM-CPJ45-SAC',
    name: 'Ciment Portland CPJ 45 (Sacs 50 kg / Palettes)',
    industrialCategory: 'CIMENTERIE',
    unit: 'SACS_PALETTES',
    basePriceXof: 102000,
    effectivePriceXof: 98500,
    currentStock: 4200,
    availableForSale: 3500,
    allocatedTons: 700,
    siteId: 'site-cimal',
    site: {
      id: 'site-cimal',
      code: 'CIMAL-DIA',
      name: 'Cimenteries du Mali (CIMAL)',
      sapErpType: 'S4HANA',
    },
  },
  {
    id: 'prod-dpk-gasoil',
    sku: 'DPK-GO-VRAC',
    name: 'Gasoil Routier Soufre < 50 ppm (Vrac Liquide @ 15 °C)',
    industrialCategory: 'HYDROCARBURES',
    unit: 'VRAC_LIQUIDE_15C',
    basePriceXof: 730,
    effectivePriceXof: 710,
    currentStock: 850000,
    availableForSale: 620000,
    allocatedTons: 230000,
    siteId: 'site-dpk',
    site: {
      id: 'site-dpk',
      code: 'DPK-KLK',
      name: 'Dépôt Pétrolier de Koulikoro',
      sapErpType: 'SAP_B1',
    },
  },
];

const mockAccounts = [
  {
    email: 'admin.gmb@safir-commerce.ml',
    fullName: 'Mohamed DICKO (Directeur Usine GMB)',
    role: 'ADMIN_USINE',
    siteName: 'Grands Moulins de Bamako',
    sapErpType: 'S4HANA',
    distributorName: null,
  },
  {
    email: 'admin.cimal@safir-commerce.ml',
    fullName: 'Aminata TRAORÉ (Responsable Expéditions CIMAL)',
    role: 'ADMIN_USINE',
    siteName: 'Cimenteries du Mali',
    sapErpType: 'S4HANA',
    distributorName: null,
  },
  {
    email: 'distributeur@socim-mali.ml',
    fullName: 'Ibrahima KEÏTA (SOCIM Distribution)',
    role: 'DISTRIBUTEUR',
    siteName: null,
    sapErpType: null,
    distributorName: 'SOCIM Mali Distribution SARL',
  },
  {
    email: 'distrib.diallo@bko-negoce.ml',
    fullName: 'Oumar DIALLO (Bamako Négoce — Encours tendu)',
    role: 'DISTRIBUTEUR',
    siteName: null,
    sapErpType: null,
    distributorName: 'Bamako Négoce & Matériaux',
  },
  {
    email: 'distrib.sahel@sahel-energy.ml',
    fullName: 'Fatoumata COULIBALY (Sahel Énergie — SAP B1)',
    role: 'DISTRIBUTEUR',
    siteName: null,
    sapErpType: null,
    distributorName: 'Sahel Énergie & Logistique SARL',
  },
  {
    email: 'guerite.gmb@safir-commerce.ml',
    fullName: 'Moussa SANGARÉ (Agent Pont-Bascule GMB)',
    role: 'AGENT_GUERITE',
    siteName: 'Grands Moulins de Bamako',
    sapErpType: 'S4HANA',
    distributorName: null,
  },
  {
    email: 'guerite.dpk@safir-commerce.ml',
    fullName: 'Bakary KONATÉ (Agent Pont-Bascule Koulikoro)',
    role: 'AGENT_GUERITE',
    siteName: 'Dépôt Pétrolier de Koulikoro',
    sapErpType: 'SAP_B1',
    distributorName: null,
  },
];

export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const endpoint = path.join('/');

  // 1. Demo accounts
  if (endpoint === 'auth/demo-accounts') {
    return NextResponse.json(mockAccounts);
  }

  // 2. Orders & Products
  if (endpoint === 'orders/my-orders' || endpoint === 'orders') {
    return NextResponse.json(mockOrders);
  }
  if (endpoint === 'orders/products') {
    return NextResponse.json(mockProducts);
  }

  // 3. SAP Logs & Event Mesh
  if (endpoint === 'sap/logs') {
    return NextResponse.json(mockSapLogs);
  }
  if (endpoint === 'sap/event-mesh') {
    return NextResponse.json(mockEvents);
  }

  // 4. Catalog Sites & Admin Overviews
  if (endpoint === 'catalog/sites') {
    return NextResponse.json(mockSites);
  }
  if (endpoint.startsWith('catalog/admin/site-overview') || endpoint.startsWith('admin/overview')) {
    return NextResponse.json({
      site: mockSites[0],
      distributors: [
        { id: 'dist-socim', legalName: 'SOCIM Mali Distribution SARL', sapBusinessPartnerCode: 'BP-100450', isAuthorized: true },
        { id: 'dist-bko', legalName: 'Bamako Négoce & Matériaux', sapBusinessPartnerCode: 'BP-100451', isAuthorized: true },
        { id: 'dist-sahel', legalName: 'Sahel Énergie & Logistique SARL', sapBusinessPartnerCode: 'BP-100452', isAuthorized: false },
      ],
      quotas: [
        { id: 'q-1', distributorId: 'dist-socim', productId: 'prod-gmb-t55', periodMonth: '2026-11', allocatedQuantity: 300, consumedQuantity: 245, unit: 'SACS_PALETTES' },
      ],
      products: mockProducts,
      daeEngine: { backend: 'REDIS_DISTRIBUTED_MUTEX', activeLocks: 0 },
      orders: mockOrders,
    });
  }
  if (endpoint.startsWith('catalog/admin/analytics')) {
    return NextResponse.json({
      totalOrders: 142,
      totalTons: 4210.5,
      totalAmountXof: 1591580000,
      creditApprovalsPending: 1,
      averagePgiLatencyMs: 28,
      slaRatePct: 99.8,
    });
  }

  // 4. SAP Monitor
  if (endpoint === 'sap/monitor') {
    return NextResponse.json({
      site: { code: 'GMB-BKO', sapErpType: 'S4HANA', sapIntegrationMode: 'LIVE' },
      heartbeat: { healthy: true, latencyMs: 18, lastCheck: new Date().toISOString() },
      stats: { totalTransmitted: 245, successRatePct: 99.6, failedTransactions: 1 },
      recentLogs: [
        {
          id: 'log-1',
          eventType: 'PostGoodsIssue_Out',
          sapErpType: 'S4HANA',
          status: 'SUCCESS',
          httpStatusCode: 201,
          payloadSent: { deliveryDoc: '800412903', pgiTimestamp: '2026-11-27T10:14:00Z' },
          createdAt: new Date().toISOString(),
        },
      ],
    });
  }

  // 5. Gate History
  if (endpoint === 'gate/history') {
    return NextResponse.json([
      {
        id: 'hist-1',
        passCode: 'SAFIR-2026-GMB-8821',
        truckPlate: 'ML-4821-MD',
        driverName: 'Sékou TRAORÉ',
        tareWeightTons: 14.50,
        grossWeightTons: 44.20,
        netQuantity: 29.70,
        validatedQuantity: 29.70,
        weighingMode: 'WEIGHBRIDGE',
        unit: 'SACS_PALETTES',
        variancePct: -1.0,
        supervisorOverride: false,
        exitTimestamp: new Date().toISOString(),
        order: {
          orderNumber: 'SC-2026-1004',
          sapMaterialDocNumber: 'DOC-MAT-900412',
          sapInvoiceNumber: 'FAC-9000957741',
          pickupPass: {
            passCode: 'SAFIR-2026-GMB-8821',
          },
        },
      },
    ]);
  }

  return NextResponse.json({ message: 'OK' });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const endpoint = path.join('/');
  let body: any = {};
  try {
    body = await req.json();
  } catch {}

  // Login
  if (endpoint === 'auth/login') {
    const acc = mockAccounts.find((a) => a.email.toLowerCase() === (body.email || '').toLowerCase()) || mockAccounts[2];
    const userPayload = {
      id: 'usr-' + Math.random().toString(36).slice(2, 7),
      email: acc.email,
      fullName: acc.fullName,
      role: acc.role,
      distributor: acc.distributorName ? { legalName: acc.distributorName, sapBusinessPartnerCode: 'BP-100450', taxId: 'NIF-084129041-M', city: 'Bamako' } : null,
      site: acc.siteName ? { id: 'site-gmb', code: 'GMB-BKO', name: acc.siteName, weighingTolerancePct: 3.0, sapErpType: acc.sapErpType || 'S4HANA' } : null,
    };
    return NextResponse.json({
      accessToken: 'jwt_mock_' + Buffer.from(JSON.stringify(userPayload)).toString('base64url'),
      user: userPayload,
    });
  }

  // Credit Preview
  if (endpoint === 'orders/credit-preview') {
    const qty = Number(body.quantity) || 20;
    const isOver = qty > 80;
    return NextResponse.json({
      approved: !isOver,
      currentOutstandingXof: 38450000,
      creditLimitXof: 120000000,
      exposureAfterOrderXof: 38450000 + (qty * 378000),
      reason: isOver ? 'Plafond de crédit dépassé pour ce volume' : 'Solvabilité SAP confirmée',
    });
  }

  // Create Order
  if (endpoint === 'orders') {
    const orderNum = 'SC-2026-' + Math.floor(1005 + Math.random() * 900);
    const passCode = 'BE-2026-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    const newOrder = {
      id: 'ord-' + Date.now(),
      orderNumber: orderNum,
      status: 'PICKUP_ISSUED',
      quantity: Number(body.quantity) || 20,
      unit: 'SACS_PALETTES',
      totalAmountXof: (Number(body.quantity) || 20) * 378000,
      createdAt: new Date().toISOString(),
      sapSalesOrderNumber: '400' + Math.floor(100000 + Math.random() * 900000),
      sapErpType: 'S4HANA',
      delegatedTransport: Boolean(body.delegatedTransport),
      expectedTruckPlate: body.expectedTruckPlate || 'ML-4821-MD',
      expectedDriverName: body.expectedDriverName || 'Sékou TRAORÉ',
      product: mockProducts[0],
      site: mockProducts[0].site,
      distributor: { legalName: 'SOCIM Mali Distribution SARL' },
      pickupPass: {
        id: 'pass-' + Date.now(),
        passCode,
        qrPayloadRaw: JSON.stringify({
          v: 1,
          passCode,
          orderNumber: orderNum,
          truckPlate: body.expectedTruckPlate || 'ML-4821-MD',
          targetQuantity: Number(body.quantity) || 20,
          sig: crypto.randomBytes(32).toString('hex'),
        }),
        securityHash: crypto.randomBytes(32).toString('hex'),
        expiresAt: new Date(Date.now() + 86400000 * 2).toISOString(),
      },
    };
    mockOrders.unshift(newOrder);
    return NextResponse.json({
      order: newOrder,
      creditResult: { approved: true, exposureAfterOrderXof: 45000000 },
    });
  }

  // Gate Verify
  if (endpoint === 'gate/verify') {
    return NextResponse.json({
      valid: true,
      passCode: body.passCode || 'SAFIR-2026-GMB-8821',
      cryptoMessage: 'Signature cryptographique HMAC-SHA256 valide et authentifiée',
      weighingTolerancePct: 3.0,
      order: {
        orderNumber: 'SC-2026-1004',
        quantity: 30.0,
        unit: 'SACS_PALETTES',
        expectedTruckPlate: 'ML-4821-MD',
        expectedDriverName: 'Sékou TRAORÉ',
        product: { name: 'Farine Boulangère Type 55 (Sacs 50 kg / Palettes)' },
        distributor: { legalName: 'SOCIM Mali Distribution SARL' },
      },
    });
  }

  // Gate Validate
  if (endpoint === 'gate/validate') {
    const net = Number(body.grossWeightTons) - Number(body.tareWeightTons);
    const variance = Number((((net - 30.0) / 30.0) * 100).toFixed(2));
    if (Math.abs(variance) > 3.0 && !body.supervisorOverride) {
      return NextResponse.json(
        { message: `Écart de pesée de ${variance}% dépasse la tolérance usine de 3.0%. Dérogation superviseur requise.` },
        { status: 400 }
      );
    }
    return NextResponse.json({
      success: true,
      movementId: 'mov-' + Date.now(),
      sapDeliveryDoc: '800492104',
      sapPgiStatus: 'POSTED_SYNCHRONOUSLY',
      message: 'Chargement Validé & PostGoodsIssue SAP confirmé',
    });
  }

  // SAP Logs Replay
  if (endpoint.startsWith('sap/logs/') && endpoint.endsWith('/replay')) {
    return NextResponse.json({
      replayCount: 1,
      replayedResult: {
        erpType: 'S4HANA',
        flowName: 'PostGoodsIssue_Out',
        httpStatusCode: 201,
        sapDeliveryDoc: '800492104',
        status: 'SUCCESS',
      },
    });
  }

  // Admin Authorizations & Quotas & Financial Approvals
  if (endpoint === 'catalog/admin/authorizations') {
    return NextResponse.json({ success: true, message: 'Habilitation mise à jour avec succès' });
  }
  if (endpoint === 'catalog/admin/quotas') {
    return NextResponse.json({ success: true, message: 'Quota DAE enregistré' });
  }
  if (endpoint.startsWith('orders/') && (endpoint.includes('approve-financial') || endpoint.includes('reject'))) {
    return NextResponse.json({ success: true, message: 'Action financière appliquée' });
  }

  return NextResponse.json({ success: true });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const endpoint = path.join('/');
  return NextResponse.json({ success: true, message: 'Paramètres enregistrés avec succès' });
}
