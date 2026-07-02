import { Injectable, Inject, Logger } from '@nestjs/common';
import { IUseCase } from '@common/interfaces';
import { DRIVER_REPOSITORY, IDriverRepository } from '../infrastructure/repositories/driver.repository.interface';
import { GeoSearchService } from '../domain/services/geo-search.service';
import { RedisService } from '@redis/redis.service';
import { REDIS_KEYS } from '@common/constants';
import { UpdateLocationDto, DriverResponseDto } from '../dto';

interface UpdateLocationInput {
  driverId: string;
  dto: UpdateLocationDto;
}

@Injectable()
export class UpdateDriverLocationUseCase implements IUseCase<UpdateLocationInput, DriverResponseDto> {
  private readonly logger = new Logger(UpdateDriverLocationUseCase.name);

  constructor(
    @Inject(DRIVER_REPOSITORY)
    private readonly driverRepository: IDriverRepository,
    private readonly geoSearchService: GeoSearchService,
    private readonly redisService: RedisService,
  ) {}

  async execute(input: UpdateLocationInput): Promise<DriverResponseDto> {
    const { driverId, dto } = input;

    const driver = await this.driverRepository.findByIdOrFail(driverId);

    await this.driverRepository.updateLocation(driverId, dto.latitude, dto.longitude);

    await this.geoSearchService.updateDriverLocation(driverId, {
      latitude: dto.latitude,
      longitude: dto.longitude,
    });

    const driverMeta: Record<string, string> = {
      vehicleType: driver.vehicleType,
      rating: String(driver.rating),
    };
    await this.redisService.hset(REDIS_KEYS.DRIVER_META(driverId), driverMeta);

    this.logger.debug(`Driver ${driverId} location updated: ${dto.latitude}, ${dto.longitude}`);

    return {
      id: driver.id,
      status: driver.status,
      currentLatitude: dto.latitude,
      currentLongitude: dto.longitude,
      vehicleType: driver.vehicleType,
      rating: driver.rating,
      totalTrips: driver.totalTrips,
      isVerified: driver.isVerified,
      lastLocationUpdateAt: new Date(),
      createdAt: driver.createdAt,
    };
  }
}
