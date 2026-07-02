import {
  Controller,
  Post,
  Patch,
  Get,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { UuidValidationPipe } from '@common/pipes/uuid-validation.pipe';
import {
  UpdateLocationDto,
  UpdateAvailabilityDto,
  SearchNearbyDriversDto,
  DriverResponseDto,
  NearbyDriversListResponseDto,
  CreateDriverDto,
} from '../dto';
import { UpdateDriverLocationUseCase } from '../use-cases/update-driver-location.use-case';
import { UpdateDriverAvailabilityUseCase } from '../use-cases/update-driver-availability.use-case';
import { SearchNearbyDriversUseCase } from '../use-cases/search-nearby-drivers.use-case';
import { DriverEntity } from '../domain/entities/driver.entity';
import { Inject } from '@nestjs/common';
import { DRIVER_REPOSITORY, IDriverRepository } from '../infrastructure/repositories/driver.repository.interface';
import { RedisService } from '@redis/redis.service';
import { REDIS_KEYS } from '@common/constants';
import { DriverStatus } from '@common/enums';

@Controller('v1/drivers')
export class DriverController {
  constructor(
    private readonly updateLocationUseCase: UpdateDriverLocationUseCase,
    private readonly updateAvailabilityUseCase: UpdateDriverAvailabilityUseCase,
    private readonly searchNearbyDriversUseCase: SearchNearbyDriversUseCase,
    @Inject(DRIVER_REPOSITORY)
    private readonly driverRepository: IDriverRepository,
    private readonly redisService: RedisService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createDriver(@Body() dto: CreateDriverDto): Promise<DriverResponseDto> {
    const driver = new DriverEntity();
    driver.vehicleType = dto.vehicleType;
    if (dto.id) driver.id = dto.id;
    const saved = await this.driverRepository.save(driver);

    await this.redisService.set(REDIS_KEYS.DRIVER_STATUS(saved.id), DriverStatus.OFFLINE);

    return {
      id: saved.id,
      status: saved.status,
      currentLatitude: saved.currentLatitude,
      currentLongitude: saved.currentLongitude,
      vehicleType: saved.vehicleType,
      rating: saved.rating,
      totalTrips: saved.totalTrips,
      isVerified: saved.isVerified,
      lastLocationUpdateAt: saved.lastLocationUpdateAt,
      createdAt: saved.createdAt,
    };
  }

  @Post(':driverId/location')
  @HttpCode(HttpStatus.OK)
  async updateLocation(
    @Param('driverId', UuidValidationPipe) driverId: string,
    @Body() dto: UpdateLocationDto,
  ): Promise<DriverResponseDto> {
    return this.updateLocationUseCase.execute({ driverId, dto });
  }

  @Patch(':driverId/availability')
  @HttpCode(HttpStatus.OK)
  async updateAvailability(
    @Param('driverId', UuidValidationPipe) driverId: string,
    @Body() dto: UpdateAvailabilityDto,
  ): Promise<DriverResponseDto> {
    return this.updateAvailabilityUseCase.execute({ driverId, dto });
  }

  @Get('nearby')
  async searchNearby(@Query() dto: SearchNearbyDriversDto): Promise<NearbyDriversListResponseDto> {
    return this.searchNearbyDriversUseCase.execute(dto);
  }

  @Get(':driverId')
  async getDriver(
    @Param('driverId', UuidValidationPipe) driverId: string,
  ): Promise<DriverResponseDto> {
    const driver = await this.driverRepository.findByIdOrFail(driverId);
    return {
      id: driver.id,
      status: driver.status,
      currentLatitude: driver.currentLatitude,
      currentLongitude: driver.currentLongitude,
      vehicleType: driver.vehicleType,
      rating: driver.rating,
      totalTrips: driver.totalTrips,
      isVerified: driver.isVerified,
      lastLocationUpdateAt: driver.lastLocationUpdateAt,
      createdAt: driver.createdAt,
    };
  }
}
