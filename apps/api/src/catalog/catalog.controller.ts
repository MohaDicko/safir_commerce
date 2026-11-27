import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { QuotaLockService } from '../quotas/quota-lock.service';

@Controller('catalog')
@UseGuards(JwtAuthGuard)
export class CatalogController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly quotaLock: QuotaLockService,
  ) {}

  /**
   * Liste les sites industriels (cloisonnés selon le rôle RBAC/ABAC)
   */
  @Get('sites')
  async getSites(@Req() req: any) {
    const user = req.user;
    if (user.role === 'DISTRIBUTEUR' && user.distributorId) {
      const auths = await this.prisma.siteDistributorAuthorization.findMany({
        where: { distributorId: user.distributorId, isAuthorized: true },
        include: { site: true },
      });
      return auths.map((a) => a.site);
    }
    return this.prisma.industrialSite.findMany({
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Catalogue dynamique filtré par couple (Site Industriel, Distributeur)
   * avec grilles tarifaires contractuelles et quotas disponibles (DAE)
   */
  @Get('products')
  async getDynamicCatalog(@Req() req: any, @Query('siteId') siteId?: string) {
    const user = req.user;
    const effectiveSiteId =
      user.role === 'ADMIN_USINE' && !siteId ? user.siteId : siteId;

    if (user.role === 'DISTRIBUTEUR' && user.distributorId) {
      const auths = await this.prisma.siteDistributorAuthorization.findMany({
        where: {
          distributorId: user.distributorId,
          isAuthorized: true,
          ...(effectiveSiteId ? { siteId: effectiveSiteId } : {}),
        },
      });
      const allowedSiteIds = auths.map((a) => a.siteId);

      const products = await this.prisma.product.findMany({
        where: { siteId: { in: allowedSiteIds }, isActive: true },
        include: {
          site: true,
          contractPrices: {
            where: { distributorId: user.distributorId },
          },
          quotas: {
            where: { distributorId: user.distributorId },
          },
        },
        orderBy: [{ siteId: 'asc' }, { name: 'asc' }],
      });

      return products.map((p) => {
        const cp = p.contractPrices[0];
        const quota = p.quotas[0];
        const remainingQuota = quota
          ? Math.max(0, quota.allocatedQty - quota.reservedQty - quota.consumedQty)
          : null;
        return {
          ...p,
          effectivePriceXof: cp ? cp.contractPriceXof : p.basePriceXof,
          discountPct: cp ? cp.discountPct : 0,
          quota: quota
            ? {
                ...quota,
                remainingQty: remainingQuota,
              }
            : null,
        };
      });
    }

    // Admin Usine / Agent Guérite
    return this.prisma.product.findMany({
      where: effectiveSiteId ? { siteId: effectiveSiteId } : {},
      include: { site: true, quotas: { include: { distributor: true } } },
      orderBy: [{ siteId: 'asc' }, { name: 'asc' }],
    });
  }

  /**
   * Vue Admin Usine : distributeurs, habilitations, tarifs contractuels et quotas du site
   */
  @Get('admin/site-overview')
  @Roles('ADMIN_USINE')
  async getSiteOverview(@Req() req: any, @Query('siteId') querySiteId?: string) {
    const siteId = querySiteId || req.user.siteId;
    if (!siteId) {
      throw new ForbiddenException('Aucun site industriel rattaché');
    }

    const [site, distributors, authorizations, products, quotas, contractPrices] =
      await Promise.all([
        this.prisma.industrialSite.findUnique({ where: { id: siteId } }),
        this.prisma.distributor.findMany({ orderBy: { legalName: 'asc' } }),
        this.prisma.siteDistributorAuthorization.findMany({ where: { siteId } }),
        this.prisma.product.findMany({ where: { siteId }, orderBy: { name: 'asc' } }),
        this.prisma.quotaAllocation.findMany({
          where: { siteId },
          include: { distributor: true, product: true },
          orderBy: { updatedAt: 'desc' },
        }),
        this.prisma.contractPrice.findMany({
          where: { siteId },
          include: { distributor: true, product: true },
        }),
      ]);

    return {
      site,
      daeEngine: this.quotaLock.getEngineStatus(),
      distributors: distributors.map((d) => {
        const auth = authorizations.find((a) => a.distributorId === d.id);
        return {
          ...d,
          isAuthorized: auth?.isAuthorized ?? false,
          rejectOnOverdue: auth?.rejectOnOverdue ?? false,
        };
      }),
      products,
      quotas: quotas.map((q) => ({
        ...q,
        remainingQty: Math.max(0, q.allocatedQty - q.reservedQty - q.consumedQty),
      })),
      contractPrices,
    };
  }

  /**
   * Analytique exécutive Direction Usine (Quotas DAE, Solvabilité Distributeurs, Conformité Guérites)
   */
  @Get('admin/analytics')
  @Roles('ADMIN_USINE')
  async getSiteAnalytics(@Req() req: any, @Query('siteId') querySiteId?: string) {
    const siteId = querySiteId || req.user.siteId;
    if (!siteId) {
      throw new ForbiddenException('Aucun site industriel rattaché');
    }

    const [site, quotas, authorizations, orders, gateChecks] = await Promise.all([
      this.prisma.industrialSite.findUnique({ where: { id: siteId } }),
      this.prisma.quotaAllocation.findMany({
        where: { siteId },
        include: { distributor: true, product: true },
      }),
      this.prisma.siteDistributorAuthorization.findMany({
        where: { siteId, isAuthorized: true },
        include: { distributor: true },
      }),
      this.prisma.order.findMany({ where: { siteId } }),
      this.prisma.gateValidation.findMany({ where: { siteId } }),
    ]);

    const quotaChart = quotas.map((q) => ({
      name: `${q.distributor.code.replace('DIST-', '')} · ${q.product.sku.split('-').slice(-1)[0]}`,
      allocated: q.allocatedQty,
      reserved: q.reservedQty,
      consumed: q.consumedQty,
      remaining: Math.max(0, q.allocatedQty - q.reservedQty - q.consumedQty),
    }));

    const creditChart = authorizations.map((a) => {
      const d = a.distributor;
      const available = Math.max(0, d.defaultCreditLimit - d.mockCurrentExposure + d.mockValidatedDeposits);
      return {
        name: d.code.replace('DIST-', ''),
        limitM: Number((d.defaultCreditLimit / 1_000_000).toFixed(2)),
        exposureM: Number((d.mockCurrentExposure / 1_000_000).toFixed(2)),
        availableM: Number((available / 1_000_000).toFixed(2)),
      };
    });

    const totalRevenueXof = orders
      .filter((o) => o.status !== 'REJECTED')
      .reduce((acc, o) => acc + o.totalAmountXof, 0);

    const avgAbsVariancePct = gateChecks.length
      ? Number(
          (
            gateChecks.reduce((acc, g) => acc + Math.abs(g.variancePct), 0) / gateChecks.length
          ).toFixed(2),
        )
      : 0;

    return {
      quotaChart,
      creditChart,
      orderStats: {
        total: orders.length,
        pendingFinance: orders.filter((o) => o.status === 'PENDING_FINANCIAL_APPROVAL').length,
        pickupIssued: orders.filter((o) => o.status === 'PICKUP_ISSUED').length,
        loadedPgi: orders.filter((o) => o.status === 'LOADED_PGI_POSTED').length,
        rejected: orders.filter((o) => o.status === 'REJECTED').length,
        totalRevenueXof,
        delegatedTransportCount: orders.filter((o) => o.delegatedTransport).length,
      },
      gateStats: {
        totalPassages: gateChecks.length,
        offlineSynced: gateChecks.filter((g) => g.capturedOffline).length,
        supervisorOverrides: gateChecks.filter((g) => g.supervisorOverride).length,
        avgAbsVariancePct,
        tolerancePct: site?.weighingTolerancePct ?? 3.0,
      },
    };
  }

  @Post('admin/authorizations')
  @Roles('ADMIN_USINE')
  async upsertAuthorization(
    @Body()
    body: {
      siteId: string;
      distributorId: string;
      isAuthorized: boolean;
      rejectOnOverdue?: boolean;
    },
  ) {
    return this.prisma.siteDistributorAuthorization.upsert({
      where: {
        siteId_distributorId: {
          siteId: body.siteId,
          distributorId: body.distributorId,
        },
      },
      update: {
        isAuthorized: body.isAuthorized,
        rejectOnOverdue: body.rejectOnOverdue ?? false,
      },
      create: {
        siteId: body.siteId,
        distributorId: body.distributorId,
        isAuthorized: body.isAuthorized,
        rejectOnOverdue: body.rejectOnOverdue ?? false,
      },
    });
  }

  @Post('admin/quotas')
  @Roles('ADMIN_USINE')
  async upsertQuota(
    @Body()
    body: {
      siteId: string;
      distributorId: string;
      productId: string;
      period: 'DAILY' | 'WEEKLY' | 'MONTHLY';
      allocatedQty: number;
    },
  ) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    return this.prisma.quotaAllocation.upsert({
      where: {
        siteId_distributorId_productId_period: {
          siteId: body.siteId,
          distributorId: body.distributorId,
          productId: body.productId,
          period: body.period,
        },
      },
      update: {
        allocatedQty: Number(body.allocatedQty),
        version: { increment: 1 },
      },
      create: {
        siteId: body.siteId,
        distributorId: body.distributorId,
        productId: body.productId,
        period: body.period,
        allocatedQty: Number(body.allocatedQty),
        periodStart: start,
        periodEnd: end,
      },
    });
  }

  @Patch('admin/products/:id')
  @Roles('ADMIN_USINE')
  async updateProduct(
    @Param('id') id: string,
    @Body() body: { basePriceXof?: number; availableStock?: number },
  ) {
    return this.prisma.product.update({
      where: { id },
      data: {
        ...(body.basePriceXof !== undefined ? { basePriceXof: Number(body.basePriceXof) } : {}),
        ...(body.availableStock !== undefined ? { availableStock: Number(body.availableStock) } : {}),
      },
    });
  }
}
