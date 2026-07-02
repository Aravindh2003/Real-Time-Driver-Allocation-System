import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { RedisService } from '@redis/redis.service';
import { REDIS_KEYS, REDIS_TTL } from '@common/constants';
import { RideStatus } from '@common/enums';
import { GeoSearchService } from '@modules/driver/domain/services/geo-search.service';
import { GeoPoint } from '@common/types';
import { addMs } from '@common/utils';

export interface StartAllocationInput {
  rideId: string;
  pickup: GeoPoint;
  searchRadiusKm: number;
  maxDriversToNotify: number;
  attemptNumber: number;
  excludeDriverIds: string[];
}

export interface AllocationStartResult {
  driversFound: string[];
  attemptNumber: number;
  expiresAt: Date;
}

@Injectable()
export class AllocationEngineService {
  private readonly logger = new Logger(AllocationEngineService.name);

  constructor(
    private readonly redisService: RedisService,
    private readonly geoSearchService: GeoSearchService,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async startAllocation(input: StartAllocationInput): Promise<AllocationStartResult> {
    const { rideId, pickup, searchRadiusKm, maxDriversToNotify, attemptNumber, excludeDriverIds } =
      input;

    const acceptanceWindowMs = this.configService.get<number>(
      'allocation.acceptanceWindowMs',
      30_000,
    );

    // Search for nearby available drivers
    const nearbyDrivers = await this.geoSearchService.searchNearbyAvailableDrivers({
      pickup,
      radiusKm: searchRadiusKm,
      maxResults: maxDriversToNotify,
      excludeDriverIds,
    });

    const driverIds = nearbyDrivers.map((d) => d.driverId);

    this.logger.log(
      `Allocation attempt #${attemptNumber} for ride=${rideId}: found ${driverIds.length} drivers within ${searchRadiusKm}km`,
    );

    if (driverIds.length === 0) {
      return { driversFound: [], attemptNumber, expiresAt: new Date() };
    }

    const expiresAt = addMs(new Date(), acceptanceWindowMs);

    // Set up Redis allocation state
    await this.redisService.hset(REDIS_KEYS.RIDE_ALLOCATION(rideId), {
      status: RideStatus.WAITING_FOR_ACCEPTANCE,
      attemptNumber: String(attemptNumber),
      expiresAt: String(expiresAt.getTime()),
      driversCount: String(driverIds.length),
    });
    await this.redisService.expire(
      REDIS_KEYS.RIDE_ALLOCATION(rideId),
      REDIS_TTL.ALLOCATION_STATE,
    );

    // Add notified drivers to the current attempt set
    await this.redisService.sadd(REDIS_KEYS.RIDE_NOTIFIED(rideId), ...driverIds);
    await this.redisService.expire(
      REDIS_KEYS.RIDE_NOTIFIED(rideId),
      REDIS_TTL.ALLOCATION_STATE,
    );

    // Also add to the "all ever notified" set (for dedup across retries)
    await this.redisService.sadd(REDIS_KEYS.RIDE_NOTIFIED_ALL(rideId), ...driverIds);
    await this.redisService.expire(
      REDIS_KEYS.RIDE_NOTIFIED_ALL(rideId),
      REDIS_TTL.IDEMPOTENCY_CACHE,
    );

    // Mark each driver as NOTIFIED in Redis
    for (const driverId of driverIds) {
      await this.redisService.set(REDIS_KEYS.DRIVER_STATUS(driverId), 'NOTIFIED');
    }

    // Emit event for notification delivery
    this.eventEmitter.emit('allocation.driversNotified', {
      rideId,
      driverIds,
      attemptNumber,
      pickup,
      expiresAt,
    });

    return { driversFound: driverIds, attemptNumber, expiresAt };
  }

  async getAllocationStatus(
    rideId: string,
  ): Promise<{ status: string; winnerId?: string; attemptNumber?: number } | null> {
    const data = await this.redisService.hgetall(REDIS_KEYS.RIDE_ALLOCATION(rideId));
    if (!data || Object.keys(data).length === 0) return null;

    return {
      status: data.status,
      winnerId: data.winnerId || undefined,
      attemptNumber: data.attemptNumber ? parseInt(data.attemptNumber, 10) : undefined,
    };
  }
}
