import { Module, Controller, Get } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from './prisma/prisma.module';
import { PrismaService } from './prisma/prisma.service';
import { AuthService } from './auth/auth.service';
import { AuthController } from './auth/auth.controller';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { QuotaLockService } from './quotas/quota-lock.service';
import { EventMeshService } from './event-mesh/event-mesh.service';
import { SapS4HanaAdapter } from './sap-integration/sap-s4hana.adapter';
import { SapB1Adapter } from './sap-integration/sap-b1.adapter';
import { SapIntegrationService } from './sap-integration/sap-integration.service';
import { SapIntegrationController } from './sap-integration/sap-integration.controller';
import { CatalogController } from './catalog/catalog.controller';
import { PickupPassService } from './orders/pickup-pass.service';
import { OrdersService } from './orders/orders.service';
import { OrdersController } from './orders/orders.controller';
import { GateService } from './gate/gate.service';
import { GateController } from './gate/gate.controller';

@Controller('health')
class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly quotaLock: QuotaLockService,
  ) {}

  @Get()
  async check() {
    let database = 'connected';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'disconnected';
    }
    return {
      status: database === 'connected' ? 'ok' : 'degraded',
      service: 'safir-commerce-api',
      database,
      daeLock: this.quotaLock.getEngineStatus(),
      sapTargets: ['S4HANA_ODATA_V4', 'SAP_B1_SERVICE_LAYER_V2'],
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}

@Module({
  imports: [
    PrismaModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'safir-commerce-jwt-secret-change-in-production-2026',
      signOptions: { expiresIn: '24h' },
    }),
  ],
  controllers: [
    HealthController,
    AuthController,
    CatalogController,
    OrdersController,
    GateController,
    SapIntegrationController,
  ],
  providers: [
    AuthService,
    JwtAuthGuard,
    QuotaLockService,
    EventMeshService,
    SapS4HanaAdapter,
    SapB1Adapter,
    SapIntegrationService,
    PickupPassService,
    OrdersService,
    GateService,
  ],
})
export class AppModule {}
