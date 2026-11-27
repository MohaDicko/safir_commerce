import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { OrdersService, CreateOrderDto } from './orders.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  async list(@Req() req: any, @Query('siteId') siteId?: string) {
    return this.ordersService.listOrders(req.user, siteId);
  }

  @Post('credit-preview')
  @Roles('DISTRIBUTEUR')
  async creditPreview(
    @Req() req: any,
    @Body() body: { siteId: string; amountXof: number },
  ) {
    return this.ordersService.previewCreditCheck(
      req.user.distributorId,
      body.siteId,
      Number(body.amountXof),
    );
  }

  @Post()
  @Roles('DISTRIBUTEUR')
  async create(@Req() req: any, @Body() body: CreateOrderDto) {
    const headerKey = req.headers['x-idempotency-key'] as string | undefined;
    return this.ordersService.createOrder(req.user, {
      ...body,
      idempotencyKey: body.idempotencyKey || headerKey,
    });
  }

  @Post(':id/approve-financial')
  @Roles('ADMIN_USINE')
  async approveFinancial(@Param('id') id: string, @Body() body: { note?: string }) {
    return this.ordersService.approveFinancialOverride(id, body.note);
  }

  @Post(':id/reject')
  @Roles('ADMIN_USINE')
  async reject(@Param('id') id: string, @Body() body: { note?: string }) {
    return this.ordersService.rejectOrder(id, body.note);
  }
}
