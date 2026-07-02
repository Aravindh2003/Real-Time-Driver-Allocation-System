import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DriverEntity } from './domain/entities/driver.entity';
import { DriverStateMachineService } from './domain/services/driver-state-machine.service';
import { GeoSearchService } from './domain/services/geo-search.service';
import { DriverRepository } from './infrastructure/repositories/driver.repository';
import { DRIVER_REPOSITORY } from './infrastructure/repositories/driver.repository.interface';
import { DriverController } from './controllers/driver.controller';
import { UpdateDriverLocationUseCase } from './use-cases/update-driver-location.use-case';
import { UpdateDriverAvailabilityUseCase } from './use-cases/update-driver-availability.use-case';
import { SearchNearbyDriversUseCase } from './use-cases/search-nearby-drivers.use-case';

@Module({
  imports: [TypeOrmModule.forFeature([DriverEntity])],
  controllers: [DriverController],
  providers: [
    DriverStateMachineService,
    GeoSearchService,
    {
      provide: DRIVER_REPOSITORY,
      useClass: DriverRepository,
    },
    UpdateDriverLocationUseCase,
    UpdateDriverAvailabilityUseCase,
    SearchNearbyDriversUseCase,
  ],
  exports: [
    DriverStateMachineService,
    GeoSearchService,
    DRIVER_REPOSITORY,
  ],
})
export class DriverModule {}
