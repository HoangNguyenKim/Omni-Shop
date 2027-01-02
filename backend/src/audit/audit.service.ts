import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { AuditLog } from './entities/audit-log.entity.js';

export interface AuditActor {
  name: string;
  phone?: string | null;
  ip?: string | null;
  userAgent?: string | null;
}

export interface RecordAuditInput {
  actor: AuditActor;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  oldValue?: unknown;
  newValue?: unknown;
  note?: string | null;
  createdAt?: Date;
}

export interface QueryAuditLogsInput {
  actorPhone?: string;
  action?: string;
  entityType?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

function serializeAuditValue(val: unknown): string | null {
  if (val === undefined || val === null) return null;
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

function parseJsonSafe(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

/**
 * AuditService chỉ ghi thêm (append-only) theo AUD-01..AUD-05.
 * Tuyệt đối không có phương thức sửa hoặc xoá bản ghi audit.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
  ) {}

  async record(
    input: RecordAuditInput,
    manager?: EntityManager,
  ): Promise<AuditLog | null> {
    try {
      const repo = manager ? manager.getRepository(AuditLog) : this.auditRepo;
      const entry = repo.create({
        actorName: input.actor.name.slice(0, 120),
        actorPhone: input.actor.phone ? input.actor.phone.slice(0, 25) : null,
        action: input.action.slice(0, 80),
        entityType: input.entityType.slice(0, 60),
        entityId:
          input.entityId !== undefined && input.entityId !== null
            ? String(input.entityId).slice(0, 80)
            : null,
        oldValue: serializeAuditValue(input.oldValue),
        newValue: serializeAuditValue(input.newValue),
        note: input.note ? input.note.slice(0, 500) : null,
        ip: input.actor.ip ? input.actor.ip.slice(0, 64) : null,
        userAgent: input.actor.userAgent
          ? input.actor.userAgent.slice(0, 300)
          : null,
        ...(input.createdAt ? { createdAt: input.createdAt } : {}),
      });
      return await repo.save(entry);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Không thể ghi AuditLog (${input.action}): ${msg}`);
      if (manager) {
        throw err;
      }
      return null;
    }
  }

  async findPaginated(query: QueryAuditLogsInput) {
    const page = Math.max(1, Number.isFinite(query.page) ? Number(query.page) : 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.isFinite(query.limit) ? Number(query.limit) : 20),
    );

    const qb = this.auditRepo
      .createQueryBuilder('audit')
      .orderBy('audit.createdAt', 'DESC')
      .addOrderBy('audit.id', 'DESC');

    if (query.actorPhone?.trim()) {
      qb.andWhere('audit.actorPhone = :actorPhone', {
        actorPhone: query.actorPhone.trim(),
      });
    }
    if (query.action?.trim()) {
      qb.andWhere('audit.action = :action', { action: query.action.trim() });
    }
    if (query.entityType?.trim()) {
      qb.andWhere('audit.entityType = :entityType', {
        entityType: query.entityType.trim(),
      });
    }
    if (query.from?.trim()) {
      const fromDate = new Date(query.from);
      if (!Number.isNaN(fromDate.getTime())) {
        qb.andWhere('audit.createdAt >= :fromDate', { fromDate });
      }
    }
    if (query.to?.trim()) {
      const toDate = new Date(query.to);
      if (!Number.isNaN(toDate.getTime())) {
        qb.andWhere('audit.createdAt <= :toDate', { toDate });
      }
    }

    const [rows, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      items: rows.map((row) => ({
        ...row,
        oldValueParsed: parseJsonSafe(row.oldValue),
        newValueParsed: parseJsonSafe(row.newValue),
      })),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }
}
