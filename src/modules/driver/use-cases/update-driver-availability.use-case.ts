import { Injectable, Inject, Logger } from '@nestjs/common';
import { IUseCase } from '@common/interfaces';
import { DRIVER_REPOSITORY, IDriverRepository } from '../infrastructure/repositories/driver.repository.interface';
import { DriverStateMachineService } from '../domain/services/driver-state-machine.service';
import { GeoSearchService } from '../domain/services/geo-search.service';
import { RedisService } from '@redis/redis.service';
import { REDIS_KEYS } from '@common/constants';
import { DriverStatus, NOTIFIABLE_DRIVER_STATUSES } from '@common/enums';
import { UpdateAvailabilityDto, DriverResponseDto } from '../dto';

interface UpdateAvailabilityInput {
  driverId: string;
  dto: UpdateAvailabilityDto;
}

@Injectable()
export class UpdateDriverAvailabilityUseCase implements IUseCase<UpdateAvailabilityInput, DriverResponseDto> {
  private readonly logger = new Logger(UpdateDriverAvailabilityUseCase.name);

  constructor(
    @Inject(DRIVER_REPOSITORY)
    private readonly driverRepository: IDriverRepository,
    private readonly stateMachine: DriverStateMachineService,
    private readonly geoSearchService: GeoSearchService,
    private readonly redisService: RedisService,
  ) {}

  async execute(input: UpdateAvailabilityInput): Promise<DriverResponseDto> {
    const { driverId, dto } = input;

    const driver = await this.driverRepository.findByIdOrFail(driverId);

    this.stateMachine.validateTransition(driver.status, dto.status);

    await this.redisService.set(REDIS_KEYS.DRIVER_STATUS(driverId), dto.status);

    if (dto.status === DriverStatus.OFFLINE || dto.status === DriverStatus.INACTIVE) {
      await this.geoSearchService.removeDriverFromGeoIndex(driverId);
    }

    const updatedDriver = await this.driverRepository.updateStatus(driverId, dto.status, driver.version);

    this.logger.log(`Driver ${driverId} status: ${driver.status} → ${dto.status}`);

    return {
      id: updatedDriver.id,
      status: updatedDriver.status,
      currentLatitude: updatedDriver.currentLatitude,
      currentLongitude: updatedDriver.currentLongitude,
      vehicleType: updatedDriver.vehicleType,
      rating: updatedDriver.rating,
      totalTrips: updatedDriver.totalTrips,
      isVerified: updatedDriver.isVerified,
      lastLocationUpdateAt: updatedDriver.lastLocationUpdateAt,
      createdAt: updatedDriver.createdAt,
    };
  }
}
