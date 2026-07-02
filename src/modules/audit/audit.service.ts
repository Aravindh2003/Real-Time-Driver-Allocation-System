import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OnEvent } from '@nestjs/event-emitter';
import { AuditLogEntity } from './domain/entities/audit-log.entity';
import { generateUuid } from '@common/utils';

export interface AuditEntry {
  entityType: string;
  entityId: string;
  action: string;
  previousState?: Record<string, unknown> | null;
  newState: Record<string, unknown>;
  performedBy?: string;
  correlationId?: string;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectRepository(AuditLogEntity)
    private readonly auditRepo: Repository<AuditLogEntity>,
  ) {}

  async record(entry: AuditEntry): Promise<void> {
    try {
      const auditLog = new AuditLogEntity();
      auditLog.entityType = entry.entityType;
      auditLog.entityId = entry.entityId;
      auditLog.action = entry.action;
      auditLog.previousState = entry.previousState || null;
      auditLog.newState = entry.newState;
      auditLog.performedBy = entry.performedBy || null;
      auditLog.correlationId = entry.correlationId || generateUuid();
      auditLog.metadata = entry.metadata || {};

      await this.auditRepo.save(auditLog);
    } catch (error) {
      this.logger.error(
        `Failed to record audit entry: ${entry.action} for ${entry.entityType}:${entry.entityId}`,
        (error as Error).message,
      );
    }
  }

  @OnEvent('ride.created')
  async onRideCreated(event: Record<string, unknown>): Promise<void> {
    await this.record({
      entityType: 'ride',
      entityId: event.rideId as string,
      action: 'ride.created',
      newState: event,
    });
  }

  @OnEvent('ride.cancelled')
  async onRideCancelled(event: Record<string, unknown>): Promise<void> {
    await this.record({
      entityType: 'ride',
      entityId: event.rideId as string,
      action: 'ride.cancelled',
      newState: event,
    });
  }

  @OnEvent('allocation.driversNotified')
  async onDriversNotified(event: Record<string, unknown>): Promise<void> {
    await this.record({
      entityType: 'allocation',
      entityId: event.rideId as string,
      action: 'allocation.drivers_notified',
      newState: event,
    });
  }

  @OnEvent('allocation.failed')
  async onAllocationFailed(event: Record<string, unknown>): Promise<void> {
    await this.record({
      entityType: 'allocation',
      entityId: event.rideId as string,
      action: 'allocation.failed',
      newState: event,
    });
  }

  async findByEntity(entityType: string, entityId: string): Promise<AuditLogEntity[]> {
    return this.auditRepo.find({
      where: { entityType, entityId },
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }
}
