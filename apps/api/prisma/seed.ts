import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Initialisation de la base Safir Commerce (Mali / Sous-région)...');

  const passwordHash = await bcrypt.hash('Safir2026!', 10);

  // 1. Sites Industriels (mix SAP S/4HANA & SAP Business One)
  const gmb = await prisma.industrialSite.upsert({
    where: { code: 'GMB-BKO' },
    update: { weighingTolerancePct: 3.0 },
    create: {
      code: 'GMB-BKO',
      name: 'Grands Moulins de Bamako (Minoterie)',
      type: 'MINOTERIE',
      city: 'Bamako — Zone Industrielle',
      country: 'Mali',
      sapErpType: 'S4HANA',
      sapPlantCode: 'ML10',
      sapSalesOrg: 'ML01',
      sapCompanyCode: 'SAFIR_GMB',
      sapIntegrationMode: 'MOCK',
      sapEndpointUrl: 'https://s4hana.safir-btp.eu10.hana.ondemand.com/sap/opu/odata4/sap',
      weighingTolerancePct: 3.0,
    },
  });

  const cimal = await prisma.industrialSite.upsert({
    where: { code: 'CIMAL-DIA' },
    update: { weighingTolerancePct: 3.0 },
    create: {
      code: 'CIMAL-DIA',
      name: 'Cimenterie du Mali — CIMAL',
      type: 'CIMENTERIE',
      city: 'Diamou / Kayes',
      country: 'Mali',
      sapErpType: 'S4HANA',
      sapPlantCode: 'ML20',
      sapSalesOrg: 'ML01',
      sapCompanyCode: 'SAFIR_CIM',
      sapIntegrationMode: 'MOCK',
      sapEndpointUrl: 'https://s4hana.safir-btp.eu10.hana.ondemand.com/sap/opu/odata4/sap',
      weighingTolerancePct: 3.0,
    },
  });

  const dpk = await prisma.industrialSite.upsert({
    where: { code: 'DPK-KLK' },
    update: { weighingTolerancePct: 2.0 },
    create: {
      code: 'DPK-KLK',
      name: 'Dépôt Pétrolier de Koulikoro (Gros)',
      type: 'DEPOT_PETROLIER',
      city: 'Koulikoro',
      country: 'Mali',
      sapErpType: 'SAP_B1',
      sapPlantCode: 'WH-KLK',
      sapSalesOrg: 'ML02',
      sapCompanyCode: 'SAFIR_PETRO_B1',
      sapIntegrationMode: 'MOCK',
      sapEndpointUrl: 'https://sap-b1.safir-mali.local:50000/b1s/v2',
      weighingTolerancePct: 2.0,
    },
  });

  // 2. Distributeurs Agréés (Clients B2B)
  const socim = await prisma.distributor.upsert({
    where: { code: 'DIST-SOCIM' },
    update: {},
    create: {
      code: 'DIST-SOCIM',
      legalName: 'SOCIM Mali Distribution SARL',
      taxId: 'NIF-084129041-M',
      city: 'Bamako — ACI 2000',
      phone: '+223 20 29 45 10',
      email: 'commandes@socim-mali.ml',
      sapBusinessPartnerCode: 'BP-100450',
      defaultCreditLimit: 120000000, // 120M FCFA
      mockCurrentExposure: 28000000,
      mockValidatedDeposits: 15000000,
    },
  });

  const bnd = await prisma.distributor.upsert({
    where: { code: 'DIST-BND' },
    update: {},
    create: {
      code: 'DIST-BND',
      legalName: 'Bamako Négoce & BTP SA',
      taxId: 'NIF-084998212-K',
      city: 'Bamako — Kalaban Coro',
      phone: '+223 20 22 88 90',
      email: 'achats@bnd-sa.ml',
      sapBusinessPartnerCode: 'BP-100892',
      defaultCreditLimit: 45000000, // 45M FCFA
      mockCurrentExposure: 39000000, // Proche de la limite -> parfait pour tester le workflow approbation financière !
      mockValidatedDeposits: 2000000,
    },
  });

  const sahelEnergie = await prisma.distributor.upsert({
    where: { code: 'DIST-SET' },
    update: {},
    create: {
      code: 'DIST-SET',
      legalName: 'Sahel Énergie & Hydrocarbures SA',
      taxId: 'NIF-084551209-P',
      city: 'Ségou / Bamako',
      phone: '+223 21 32 14 00',
      email: 'dispatch@sahel-energie.ml',
      sapBusinessPartnerCode: 'C20045', // Format CardCode SAP Business One
      defaultCreditLimit: 180000000,
      mockCurrentExposure: 42000000,
      mockValidatedDeposits: 20000000,
    },
  });

  // 3. Utilisateurs RBAC / ABAC
  const users = [
    {
      email: 'admin.gmb@safir-commerce.ml',
      fullName: 'Mohamed DICKO (Admin Usine GMB — S/4HANA)',
      role: 'ADMIN_USINE',
      siteId: gmb.id,
      distributorId: null,
    },
    {
      email: 'admin.dpk@safir-commerce.ml',
      fullName: 'Aminata TRAORÉ (Admin Dépôt DPK — SAP B1)',
      role: 'ADMIN_USINE',
      siteId: dpk.id,
      distributorId: null,
    },
    {
      email: 'distributeur@socim-mali.ml',
      fullName: 'Ibrahima KEÏTA (SOCIM Distribution)',
      role: 'DISTRIBUTEUR',
      siteId: null,
      distributorId: socim.id,
    },
    {
      email: 'distributeur@bnd-sa.ml',
      fullName: 'Oumar DIALLO (Bamako Négoce — Encours tendu)',
      role: 'DISTRIBUTEUR',
      siteId: null,
      distributorId: bnd.id,
    },
    {
      email: 'distributeur@sahel-energie.ml',
      fullName: 'Fatoumata COULIBALY (Sahel Énergie — SAP B1)',
      role: 'DISTRIBUTEUR',
      siteId: null,
      distributorId: sahelEnergie.id,
    },
    {
      email: 'guerite.gmb@safir-commerce.ml',
      fullName: 'Moussa SANGARÉ (Agent Guérite GMB / Pont-Bascule)',
      role: 'AGENT_GUERITE',
      siteId: gmb.id,
      distributorId: null,
    },
    {
      email: 'guerite.dpk@safir-commerce.ml',
      fullName: 'Bakary KONATÉ (Agent Guérite DPK / Volucompteur)',
      role: 'AGENT_GUERITE',
      siteId: dpk.id,
      distributorId: null,
    },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        ...u,
        passwordHash,
      },
    });
  }

  // 4. Produits Multi-Conditionnement
  const pFarineSacs = await prisma.product.upsert({
    where: { sku: 'GMB-FAR-T55-SAC' },
    update: {},
    create: {
      siteId: gmb.id,
      sku: 'GMB-FAR-T55-SAC',
      sapMaterialCode: 'MAT-1001055',
      name: 'Farine Boulangère Type 55 (Sacs 50 kg / Palettes)',
      category: 'Minoterie',
      unit: 'SACS_PALETTES',
      basePriceXof: 390000, // par Tonne (20 sacs)
      availableStock: 1850,
      minOrderQty: 5,
      maxOrderQty: 200,
      densityFactor: 1.0,
    },
  });

  const pSonVrac = await prisma.product.upsert({
    where: { sku: 'GMB-SON-VRAC' },
    update: {},
    create: {
      siteId: gmb.id,
      sku: 'GMB-SON-VRAC',
      sapMaterialCode: 'MAT-1002010',
      name: 'Son de Blé Industriel (Vrac Benne)',
      category: 'Minoterie',
      unit: 'VRAC_TONNES',
      basePriceXof: 145000, // par Tonne
      availableStock: 920,
      minOrderQty: 10,
      maxOrderQty: 150,
      densityFactor: 1.0,
    },
  });

  const pCimentSacs = await prisma.product.upsert({
    where: { sku: 'CIM-CPJ45-SAC' },
    update: {},
    create: {
      siteId: cimal.id,
      sku: 'CIM-CPJ45-SAC',
      sapMaterialCode: 'MAT-2004500',
      name: 'Ciment Portland CPJ 45 (Sacs 50 kg / Palettes)',
      category: 'Cimenterie',
      unit: 'SACS_PALETTES',
      basePriceXof: 102000, // par Tonne
      availableStock: 4200,
      minOrderQty: 10,
      maxOrderQty: 400,
      densityFactor: 1.0,
    },
  });

  const pCimentVrac = await prisma.product.upsert({
    where: { sku: 'CIM-CEMII-VRAC' },
    update: {},
    create: {
      siteId: cimal.id,
      sku: 'CIM-CEMII-VRAC',
      sapMaterialCode: 'MAT-2004599',
      name: 'Ciment Vrac Silo CEM II 42.5R (Citerne Poudre)',
      category: 'Cimenterie',
      unit: 'VRAC_TONNES',
      basePriceXof: 96000,
      availableStock: 2600,
      minOrderQty: 20,
      maxOrderQty: 300,
      densityFactor: 1.0,
    },
  });

  const pGasoil = await prisma.product.upsert({
    where: { sku: 'DPK-GASOIL-15C' },
    update: {},
    create: {
      siteId: dpk.id,
      sku: 'DPK-GASOIL-15C',
      sapMaterialCode: 'ITEM-GO-001', // Format SAP B1 ItemCode
      name: 'Gasoil Routier Soufre < 50 ppm (Vrac Liquide @ 15 °C)',
      category: 'Hydrocarbures',
      unit: 'VRAC_LIQUIDE_15C',
      basePriceXof: 725, // par Litre à 15 °C
      availableStock: 1250000, // Litres
      minOrderQty: 5000,
      maxOrderQty: 60000,
      densityFactor: 0.845,
    },
  });

  const pLubrifiantConteneur = await prisma.product.upsert({
    where: { sku: 'DPK-LUB-IBC1000' },
    update: {},
    create: {
      siteId: dpk.id,
      sku: 'DPK-LUB-IBC1000',
      sapMaterialCode: 'ITEM-LUB-IBC',
      name: 'Huile Moteur Industrielle 15W40 (Conteneur IBC 1000L)',
      category: 'Lubrifiants',
      unit: 'CONTENEURS',
      basePriceXof: 1450000, // par Conteneur IBC
      availableStock: 180,
      minOrderQty: 1,
      maxOrderQty: 30,
      densityFactor: 0.92,
    },
  });

  // 5. Habilitations Multi-Tenant (Site <-> Distributeur)
  const authPairs = [
    { siteId: gmb.id, distributorId: socim.id, isAuthorized: true, rejectOnOverdue: false },
    { siteId: cimal.id, distributorId: socim.id, isAuthorized: true, rejectOnOverdue: false },
    { siteId: dpk.id, distributorId: socim.id, isAuthorized: true, rejectOnOverdue: false },
    { siteId: gmb.id, distributorId: bnd.id, isAuthorized: true, rejectOnOverdue: false },
    { siteId: cimal.id, distributorId: bnd.id, isAuthorized: true, rejectOnOverdue: false },
    { siteId: dpk.id, distributorId: sahelEnergie.id, isAuthorized: true, rejectOnOverdue: false },
  ];

  for (const pair of authPairs) {
    await prisma.siteDistributorAuthorization.upsert({
      where: {
        siteId_distributorId: {
          siteId: pair.siteId,
          distributorId: pair.distributorId,
        },
      },
      update: {},
      create: pair,
    });
  }

  // 6. Grilles Tarifaires Contractuelles (Site, Distributeur, Produit)
  const contractPrices = [
    { siteId: gmb.id, distributorId: socim.id, productId: pFarineSacs.id, contractPriceXof: 378000, discountPct: 3.1 },
    { siteId: gmb.id, distributorId: socim.id, productId: pSonVrac.id, contractPriceXof: 138000, discountPct: 4.8 },
    { siteId: cimal.id, distributorId: socim.id, productId: pCimentSacs.id, contractPriceXof: 98500, discountPct: 3.4 },
    { siteId: cimal.id, distributorId: socim.id, productId: pCimentVrac.id, contractPriceXof: 92500, discountPct: 3.6 },
    { siteId: dpk.id, distributorId: socim.id, productId: pGasoil.id, contractPriceXof: 710, discountPct: 2.1 },
    { siteId: dpk.id, distributorId: sahelEnergie.id, productId: pGasoil.id, contractPriceXof: 698, discountPct: 3.7 },
    { siteId: dpk.id, distributorId: sahelEnergie.id, productId: pLubrifiantConteneur.id, contractPriceXof: 1390000, discountPct: 4.1 },
    { siteId: gmb.id, distributorId: bnd.id, productId: pFarineSacs.id, contractPriceXof: 385000, discountPct: 1.3 },
    { siteId: cimal.id, distributorId: bnd.id, productId: pCimentSacs.id, contractPriceXof: 100500, discountPct: 1.5 },
  ];

  for (const cp of contractPrices) {
    await prisma.contractPrice.upsert({
      where: {
        siteId_distributorId_productId: {
          siteId: cp.siteId,
          distributorId: cp.distributorId,
          productId: cp.productId,
        },
      },
      update: {},
      create: cp,
    });
  }

  // 7. Quotas Périodiques (Dynamic Allocation Engine — DAE)
  const now = new Date();
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const quotas = [
    { siteId: gmb.id, distributorId: socim.id, productId: pFarineSacs.id, period: 'MONTHLY', allocatedQty: 250, reservedQty: 40, consumedQty: 60 },
    { siteId: gmb.id, distributorId: socim.id, productId: pSonVrac.id, period: 'WEEKLY', allocatedQty: 120, reservedQty: 0, consumedQty: 25 },
    { siteId: cimal.id, distributorId: socim.id, productId: pCimentSacs.id, period: 'MONTHLY', allocatedQty: 500, reservedQty: 0, consumedQty: 110 },
    { siteId: cimal.id, distributorId: socim.id, productId: pCimentVrac.id, period: 'MONTHLY', allocatedQty: 300, reservedQty: 0, consumedQty: 40 },
    { siteId: dpk.id, distributorId: socim.id, productId: pGasoil.id, period: 'WEEKLY', allocatedQty: 120000, reservedQty: 0, consumedQty: 30000 },
    { siteId: dpk.id, distributorId: sahelEnergie.id, productId: pGasoil.id, period: 'DAILY', allocatedQty: 90000, reservedQty: 0, consumedQty: 15000 },
    { siteId: dpk.id, distributorId: sahelEnergie.id, productId: pLubrifiantConteneur.id, period: 'MONTHLY', allocatedQty: 40, reservedQty: 0, consumedQty: 6 },
    { siteId: gmb.id, distributorId: bnd.id, productId: pFarineSacs.id, period: 'WEEKLY', allocatedQty: 80, reservedQty: 0, consumedQty: 10 },
    { siteId: cimal.id, distributorId: bnd.id, productId: pCimentSacs.id, period: 'MONTHLY', allocatedQty: 200, reservedQty: 0, consumedQty: 30 },
  ];

  for (const q of quotas) {
    await prisma.quotaAllocation.upsert({
      where: {
        siteId_distributorId_productId_period: {
          siteId: q.siteId,
          distributorId: q.distributorId,
          productId: q.productId,
          period: q.period,
        },
      },
      update: {},
      create: {
        ...q,
        periodStart: startOfMonth,
        periodEnd: endOfMonth,
      },
    });
  }

  console.log('✅ Données Safir Commerce initialisées avec succès !');
  console.log('   - 3 Sites Industriels (GMB S/4HANA, CIMAL S/4HANA, DPK SAP B1)');
  console.log('   - 3 Distributeurs Agréés, 6 Produits Multi-Conditionnement, Quotas DAE & Tarifs Contractuels');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
