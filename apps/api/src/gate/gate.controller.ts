import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { GateService, GateValidateDto } from './gate.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('gate')
@UseGuards(JwtAuthGuard)
export class GateController {
  constructor(private readonly gateService: GateService) {}

  @Post('verify')
  @Roles('AGENT_GUERITE', 'ADMIN_USINE')
  async verify(@Body() body: { passCode?: string; qrPayloadRaw?: string }) {
    return this.gateService.verifyPickupPass(body);
  }

  @Post('validate')
  @Roles('AGENT_GUERITE', 'ADMIN_USINE')
  async validate(@Req() req: any, @Body() body: GateValidateDto) {
    const headerKey = req.headers['x-idempotency-key'] as string | undefined;
    return this.gateService.validateLoading(req.user.sub, {
      ...body,
      idempotencyKey: body.idempotencyKey || headerKey,
    });
  }

  @Post('sync-offline')
  @Roles('AGENT_GUERITE', 'ADMIN_USINE')
  async syncOffline(@Req() req: any, @Body() body: { items: GateValidateDto[] }) {
    return this.gateService.syncOfflineBatch(req.user.sub, body.items || []);
  }

  @Get('history')
  @Roles('AGENT_GUERITE', 'ADMIN_USINE')
  async history(@Req() req: any, @Query('siteId') siteId?: string) {
    const effectiveSite = req.user.role === 'AGENT_GUERITE' ? req.user.siteId : siteId;
    return this.gateService.listRecentGateChecks(effectiveSite);
  }
}
