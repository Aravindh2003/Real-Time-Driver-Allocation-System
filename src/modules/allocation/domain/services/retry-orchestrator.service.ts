import { Injectable, Logger, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { RedisService } from '@redis/redis.service';
import { REDIS_KEYS } from '@common/constants';
import { RideStatus } from '@common/enums';
import { calculateBackoffMs, calculateExpandedRadius, sleep } from '@common/utils';
import { AllocationEngineService } from './allocation-engine.service';
import { RIDE_REPOSITORY, IRideRepository } from '@modules/ride/infrastructure/repositories/ride.repository.interface';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AllocationAttemptEntity } from '../entities/allocation-attempt.entity';
import { AttemptStatus } from '@common/enums';
import { addMs } from '@common/utils';

@Injectable()
export class RetryOrchestratorService {
  private readonly logger = new Logger(RetryOrchestratorService.name);
  private readonly activeTimers = new Map<string, NodeJS.Timeout>();

  constructor(
    private readonly allocationEngine: AllocationEngineService,
    private readonly redisService: RedisService,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
    @Inject(RIDE_REPOSITORY)
    private readonly rideRepository: IRideRepository,
    @InjectRepository(AllocationAttemptEntity)
    private readonly attemptRepo: Repository<AllocationAttemptEntity>,
  ) {}

  async startAllocationForRide(rideId: string): Promise<void> {
    const ride = await this.rideRepository.findByIdOrFail(rideId);

    const attemptNumber = ride.currentAttempt + 1;
    const searchRadiusKm = calculateExpandedRadius(
      ride.searchRadiusKm,
      attemptNumber,
      this.configService.get<number>('allocation.searchRadiusExpansionKm', 2),
      this.configService.get<number>('allocation.maxSearchRadiusKm', 20),
    );

    // Get previously notified drivers if excluding them
    let excludeDriverIds: string[] = [];
    const excludePrevious = this.configService.get<boolean>(
      'allocation.excludePreviouslyNotified',
      true,
    );
    if (excludePrevious) {
      excludeDriverIds = await this.redisService.smembers(REDIS_KEYS.RIDE_NOTIFIED_ALL(rideId));
    }

    // Update ride state
    ride.currentAttempt = attemptNumber;
    ride.status = RideStatus.SEARCHING;
    await this.rideRepository.save(ride);

    // Start allocation
    const result = await this.allocationEngine.startAllocation({
      rideId,
      pickup: { latitude: ride.pickupLatitude, longitude: ride.pickupLongitude },
      searchRadiusKm,
      maxDriversToNotify: ride.maxDriversToNotify,
      attemptNumber,
      excludeDriverIds,
    });

    // Record the attempt
    const acceptanceWindowMs = this.configService.get<number>('allocation.acceptanceWindowMs', 30_000);
    const attempt = new AllocationAttemptEntity();
    attempt.rideId = rideId;
    attempt.attemptNumber = attemptNumber;
    attempt.status = result.driversFound.length > 0 ? AttemptStatus.IN_PROGRESS : AttemptStatus.FAILED;
    attempt.driversNotified = result.driversFound;
    attempt.searchRadiusKm = searchRadiusKm;
    attempt.expiresAt = result.expiresAt;
    attempt.failureReason = result.driversFound.length === 0 ? 'No drivers found' : null;
    await this.attemptRepo.save(attempt);

    if (result.driversFound.length === 0) {
      // No drivers found — schedule retry or fail
      await this.handleNoDriversFound(rideId, attemptNumber);
      return;
    }

    // Update ride status to WAITING_FOR_ACCEPTANCE
    ride.status = RideStatus.WAITING_FOR_ACCEPTANCE;
    await this.rideRepository.save(ride);

    // Schedule timeout
    this.scheduleTimeout(rideId, acceptanceWindowMs);
  }

  async handleTimeout(rideId: string): Promise<void> {
    this.clearTimer(rideId);

    const allocationStatus = await this.allocationEngine.getAllocationStatus(rideId);
    if (!allocationStatus || allocationStatus.status !== RideStatus.WAITING_FOR_ACCEPTANCE) {
      return; // Already resolved (accepted or cancelled)
    }

    const ride = await this.rideRepository.findByIdOrFail(rideId);

    this.logger.log(`Timeout for ride=${rideId} attempt=${ride.currentAttempt}`);

    // Update attempt to TIMEOUT
    await this.attemptRepo.update(
      { rideId, attemptNumber: ride.currentAttempt },
      { status: AttemptStatus.TIMEOUT, completedAt: new Date() },
    );

    // Reset notified drivers back to AVAILABLE
    const notifiedDrivers = await this.redisService.smembers(REDIS_KEYS.RIDE_NOTIFIED(rideId));
    for (const driverId of notifiedDrivers) {
      const currentStatus = await this.redisService.get(REDIS_KEYS.DRIVER_STATUS(driverId));
      if (currentStatus === 'NOTIFIED' || currentStatus === 'RESPONDING') {
        await this.redisService.set(REDIS_KEYS.DRIVER_STATUS(driverId), 'AVAILABLE');
      }
    }

    // Clear the current notified set (all-ever set persists)
    await this.redisService.del(REDIS_KEYS.RIDE_NOTIFIED(rideId));

    await this.handleNoDriversFound(rideId, ride.currentAttempt);
  }

  private async handleNoDriversFound(rideId: string, currentAttempt: number): Promise<void> {
    const ride = await this.rideRepository.findByIdOrFail(rideId);
    const maxAttempts = ride.maxAttempts;

    if (currentAttempt >= maxAttempts) {
      // All retries exhausted
      ride.status = RideStatus.FAILED;
      await this.rideRepository.save(ride);
      await this.redisService.hset(REDIS_KEYS.RIDE_ALLOCATION(rideId), { status: 'FAILED' });
      this.logger.log(`Ride ${rideId} FAILED after ${currentAttempt} attempts`);
      this.eventEmitter.emit('allocation.failed', { rideId, reason: 'max_retries_exhausted' });
      return;
    }

    // Schedule retry with backoff
    ride.status = RideStatus.RETRYING;
    await this.rideRepository.save(ride);
    await this.redisService.hset(REDIS_KEYS.RIDE_ALLOCATION(rideId), { status: 'RETRYING' });

    const backoffMs = calculateBackoffMs(
      currentAttempt,
      this.configService.get<number>('allocation.retryBackoffBaseMs', 5000),
      this.configService.get<number>('allocation.retryBackoffMultiplier', 1.5),
      this.configService.get<number>('allocation.retryBackoffMaxMs', 30000),
    );

    this.logger.log(`Ride ${rideId} retrying in ${backoffMs}ms (attempt ${currentAttempt + 1})`);

    const timer = setTimeout(async () => {
      this.activeTimers.delete(rideId);
      // Check if ride is still in retrying state (could have been cancelled)
      const currentStatus = await this.redisService.hget(REDIS_KEYS.RIDE_ALLOCATION(rideId), 'status');
      if (currentStatus === 'RETRYING' || currentStatus === null) {
        const latestRide = await this.rideRepository.findByIdOrFail(rideId);
        if (latestRide.status === RideStatus.RETRYING) {
          await this.startAllocationForRide(rideId);
        }
      }
    }, backoffMs);

    this.activeTimers.set(rideId, timer);
  }

  private scheduleTimeout(rideId: string, windowMs: number): void {
    this.clearTimer(rideId);
    const timer = setTimeout(() => {
      this.handleTimeout(rideId).catch((err) =>
        this.logger.error(`Timeout handler error for ride=${rideId}`, err.message),
      );
    }, windowMs);
    this.activeTimers.set(rideId, timer);
  }

  private clearTimer(rideId: string): void {
    const existing = this.activeTimers.get(rideId);
    if (existing) {
      clearTimeout(existing);
      this.activeTimers.delete(rideId);
    }
  }

  cancelAllocation(rideId: string): void {
    this.clearTimer(rideId);
  }
}
