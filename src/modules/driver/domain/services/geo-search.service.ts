import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '@redis/redis.service';
import { REDIS_KEYS } from '@common/constants';
import { DriverGeoResult, GeoPoint } from '@common/types';
import { DriverStatus } from '@common/enums';
import { VehicleType } from '@common/enums';

export interface GeoSearchOptions {
  pickup: GeoPoint;
  radiusKm: number;
  maxResults: number;
  vehicleType?: VehicleType;
  excludeDriverIds?: string[];
}

@Injectable()
export class GeoSearchService {
  private readonly logger = new Logger(GeoSearchService.name);

  constructor(private readonly redisService: RedisService) {}

  async searchNearbyAvailableDrivers(options: GeoSearchOptions): Promise<DriverGeoResult[]> {
    const { pickup, radiusKm, maxResults, excludeDriverIds = [] } = options;

    const fetchCount = maxResults + excludeDriverIds.length + 10;

    const rawResults = await this.redisService.geoSearch(
      REDIS_KEYS.DRIVER_GEO_LOCATIONS,
      pickup.longitude,
      pickup.latitude,
      radiusKm,
      fetchCount,
    );

    const availableDrivers: DriverGeoResult[] = [];
    const excludeSet = new Set(excludeDriverIds);

    for (const result of rawResults) {
      if (excludeSet.has(result.member)) continue;

      const driverStatus = await this.redisService.get(
        REDIS_KEYS.DRIVER_STATUS(result.member),
      );

      if (driverStatus !== DriverStatus.AVAILABLE) continue;

      availableDrivers.push({
        driverId: result.member,
        latitude: result.latitude,
        longitude: result.longitude,
        distanceKm: result.distance,
      });

      if (availableDrivers.length >= maxResults) break;
    }

    this.logger.debug(
      `Geo search: found ${availableDrivers.length} available drivers within ${radiusKm}km`,
      {
        pickup,
        radiusKm,
        totalCandidates: rawResults.length,
        excluded: excludeDriverIds.length,
        available: availableDrivers.length,
      },
    );

    return availableDrivers;
  }

  async updateDriverLocation(driverId: string, location: GeoPoint): Promise<void> {
    await this.redisService.geoAdd(
      REDIS_KEYS.DRIVER_GEO_LOCATIONS,
      location.longitude,
      location.latitude,
      driverId,
    );
  }

  async removeDriverFromGeoIndex(driverId: string): Promise<void> {
    await this.redisService.geoRemove(REDIS_KEYS.DRIVER_GEO_LOCATIONS, driverId);
  }
}
