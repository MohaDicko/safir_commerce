import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { SapIntegrationService } from './sap-integration.service';
import { EventMeshService } from '../event-mesh/event-mesh.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { SapErpType, SapIntegrationMode } from '@safir/shared';

@Controller('sap')
@UseGuards(JwtAuthGuard)
export class SapIntegrationController {
  constructor(
    private readonly sapService: SapIntegrationService,
    private readonly eventMesh: EventMeshService,
  ) {}

  @Get('logs')
  async getLogs(@Query('limit') limit?: string) {
    return this.sapService.listLogs(limit ? Number(limit) : 40);
  }

  @Post('logs/:id/replay')
  @Roles('ADMIN_USINE')
  async replayLog(@Param('id') id: string) {
    return this.sapService.replayLog(id);
  }

  @Get('event-mesh')
  async getEvents(@Query('limit') limit?: string) {
    return this.eventMesh.listRecentEvents(limit ? Number(limit) : 40);
  }

  @Patch('sites/:siteId/config')
  @Roles('ADMIN_USINE')
  async updateSiteSapConfig(
    @Param('siteId') siteId: string,
    @Body()
    body: {
      sapErpType: SapErpType;
      sapIntegrationMode: SapIntegrationMode;
      sapEndpointUrl?: string;
      sapPlantCode?: string;
      sapCompanyCode?: string;
      weighingTolerancePct?: number;
    },
  ) {
    return this.sapService.updateSiteSapConfig(siteId, body);
  }
}
