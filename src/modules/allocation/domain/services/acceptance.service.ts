import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '@redis/redis.service';
import { REDIS_KEYS, REDIS_TTL } from '@common/constants';
import { AcceptanceOutcome, RideStatus, DriverStatus, AssignmentStatus } from '@common/enums';
import {
  ConcurrencyConflictException,
  AllocationExpiredException,
  DriverIneligibleException,
  RideCancelledException,
} from '@common/exceptions';
import { nowMs } from '@common/utils';
import { RideAssignmentEntity } from '../entities/ride-assignment.entity';
import { AcceptanceRequestEntity } from '../entities/acceptance-request.entity';
import { RideEntity } from '@modules/ride/domain/entities/ride.entity';
import { DriverEntity } from '@modules/driver/domain/entities/driver.entity';

export interface AcceptanceResult {
  outcome: AcceptanceOutcome;
  idempotent: boolean;
  assignmentId?: string;
}

export interface AcceptRideInput {
  rideId: string;
  driverId: string;
  idempotencyKey: string;
}

@Injectable()
export class AcceptanceService {
  private readonly logger = new Logger(AcceptanceService.name);

  constructor(
    private readonly redisService: RedisService,
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource,
    @InjectRepository(RideAssignmentEntity)
    private readonly assignmentRepo: Repository<RideAssignmentEntity>,
    @InjectRepository(AcceptanceRequestEntity)
    private readonly acceptanceRepo: Repository<AcceptanceRequestEntity>,
  ) {}

  async acceptRide(input: AcceptRideInput): Promise<AcceptanceResult> {
    const { rideId, driverId, idempotencyKey } = input;
    const startTime = Date.now();

    // Execute the atomic Lua script — this is the race resolution point
    const luaResult = await this.redisService.evalScript(
      'allocation-accept',
      [
        REDIS_KEYS.RIDE_ALLOCATION(rideId),
        REDIS_KEYS.RIDE_ACCEPTED(rideId),
        REDIS_KEYS.RIDE_NOTIFIED(rideId),
        REDIS_KEYS.DRIVER_STATUS(driverId),
        REDIS_KEYS.RIDE_IDEMPOTENCY(rideId, driverId),
      ],
      [driverId, String(nowMs()), String(REDIS_TTL.IDEMPOTENCY_CACHE)],
    );

    const result = JSON.parse(luaResult as string) as { outcome: string; idempotent: boolean };
    const outcome = result.outcome as AcceptanceOutcome;
    const latencyMs = Date.now() - startTime;

    this.logger.log(
      `Acceptance result for ride=${rideId} driver=${driverId}: ${outcome} (${latencyMs}ms, idempotent=${result.idempotent})`,
    );

    // Record the acceptance request for audit trail (async, non-blocking for losers)
    this.recordAcceptanceRequest(rideId, driverId, idempotencyKey, outcome, latencyMs).catch(
      (err) => this.logger.error(`Failed to record acceptance: ${err.message}`),
    );

    if (outcome === AcceptanceOutcome.WON) {
      // Winner path: persist assignment to PostgreSQL
      const assignmentId = await this.persistAssignment(rideId, driverId);
      return { outcome, idempotent: result.idempotent, assignmentId };
    }

    // Loser paths: throw appropriate exception for non-idempotent losses
    if (result.idempotent) {
      // Duplicate request — return cached result without throwing
      return { outcome, idempotent: true };
    }

    this.throwForOutcome(outcome, rideId, driverId);
    return { outcome, idempotent: result.idempotent };
  }

  private async persistAssignment(rideId: string, driverId: string): Promise<string> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction('SERIALIZABLE');

    try {
      // Get current ride state
      const ride = await queryRunner.manager.findOne(RideEntity, {
        where: { id: rideId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!ride) {
        throw new Error(`Ride ${rideId} not found during assignment`);
      }

      // Get allocation attempt number
      const attemptNumber = ride.currentAttempt || 1;

      // Create assignment record (UNIQUE constraint on ride_id is defense-in-depth)
      const assignment = new RideAssignmentEntity();
      assignment.rideId = rideId;
      assignment.driverId = driverId;
      assignment.attemptNumber = attemptNumber;
      assignment.assignedAt = new Date();
      assignment.status = AssignmentStatus.CONFIRMED;

      const savedAssignment = await queryRunner.manager.save(assignment);

      // Update ride to ASSIGNED
      await queryRunner.manager.update(RideEntity, rideId, {
        status: RideStatus.ASSIGNED,
        assignedDriverId: driverId,
        assignedAt: new Date(),
      });

      // Update driver to ON_TRIP
      await queryRunner.manager.update(DriverEntity, driverId, {
        status: DriverStatus.ON_TRIP,
        currentRideId: rideId,
      });

      await queryRunner.commitTransaction();

      this.logger.log(
        `Assignment persisted: ride=${rideId} driver=${driverId} assignment=${savedAssignment.id}`,
      );

      return savedAssignment.id;
    } catch (error) {
      await queryRunner.rollbackTransaction();

      // Compensate in Redis: remove the accepted key so allocation can retry
      await this.compensateRedisState(rideId, driverId);

      this.logger.error(
        `Assignment persistence failed for ride=${rideId} driver=${driverId}`,
        (error as Error).message,
      );

      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  private async compensateRedisState(rideId: string, driverId: string): Promise<void> {
    try {
      await this.redisService.del(REDIS_KEYS.RIDE_ACCEPTED(rideId));
      await this.redisService.hset(REDIS_KEYS.RIDE_ALLOCATION(rideId), {
        status: RideStatus.WAITING_FOR_ACCEPTANCE,
      });
      await this.redisService.set(
        REDIS_KEYS.DRIVER_STATUS(driverId),
        DriverStatus.AVAILABLE,
      );
      await this.redisService.del(REDIS_KEYS.RIDE_IDEMPOTENCY(rideId, driverId));

      this.logger.warn(
        `Redis state compensated after failed PG commit: ride=${rideId} driver=${driverId}`,
      );
    } catch (err) {
      this.logger.error(
        `Redis compensation failed: ride=${rideId} driver=${driverId}`,
        (err as Error).message,
      );
    }
  }

  private async recordAcceptanceRequest(
    rideId: string,
    driverId: string,
    idempotencyKey: string,
    outcome: AcceptanceOutcome,
    latencyMs: number,
  ): Promise<void> {
    try {
      const record = new AcceptanceRequestEntity();
      record.rideId = rideId;
      record.driverId = driverId;
      record.idempotencyKey = idempotencyKey;
      record.outcome = outcome;
      record.latencyMs = latencyMs;
      record.attemptNumber = 1;
      await this.acceptanceRepo.save(record);
    } catch (error) {
      // Duplicate idempotency key - ignore
      if ((error as Error).message?.includes('duplicate key')) {
        return;
      }
      throw error;
    }
  }

  private throwForOutcome(outcome: AcceptanceOutcome, rideId: string, driverId: string): never {
    switch (outcome) {
      case AcceptanceOutcome.LOST_RACE:
        throw new ConcurrencyConflictException(rideId);
      case AcceptanceOutcome.RIDE_EXPIRED:
        throw new AllocationExpiredException(rideId);
      case AcceptanceOutcome.RIDE_CANCELLED:
        throw new RideCancelledException(rideId);
      case AcceptanceOutcome.DRIVER_INELIGIBLE:
        throw new DriverIneligibleException(driverId, rideId);
      case AcceptanceOutcome.DUPLICATE_REQUEST:
        throw new ConcurrencyConflictException(rideId);
      default:
        throw new ConcurrencyConflictException(rideId);
    }
  }
}
