import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AdminAuthGuard } from '../admin/guards/admin-auth.guard.js';
import { AuditService } from './audit.service.js';

@Controller('admin/audit-logs')
@UseGuards(AdminAuthGuard)
export class AdminAuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  listAuditLogs(
    @Query('actorPhone') actorPhone?: string,
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.auditService.findPaginated({
      actorPhone,
      action,
      entityType,
      from,
      to,
      page: page ? Number.parseInt(page, 10) : 1,
      limit: limit ? Number.parseInt(limit, 10) : 20,
    });
  }
}
