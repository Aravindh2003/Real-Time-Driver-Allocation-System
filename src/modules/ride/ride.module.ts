import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RideEntity } from './domain/entities/ride.entity';
import { RideStateMachineService } from './domain/services/ride-state-machine.service';
import { RideRepository } from './infrastructure/repositories/ride.repository';
import { RIDE_REPOSITORY } from './infrastructure/repositories/ride.repository.interface';
import { RideController } from './controllers/ride.controller';
import { CreateRideUseCase } from './use-cases/create-ride.use-case';
import { CancelRideUseCase } from './use-cases/cancel-ride.use-case';
import { GetRideStatusUseCase } from './use-cases/get-ride-status.use-case';

@Module({
  imports: [TypeOrmModule.forFeature([RideEntity])],
  controllers: [RideController],
  providers: [
    RideStateMachineService,
    {
      provide: RIDE_REPOSITORY,
      useClass: RideRepository,
    },
    CreateRideUseCase,
    CancelRideUseCase,
    GetRideStatusUseCase,
  ],
  exports: [RideStateMachineService, RIDE_REPOSITORY],
})
export class RideModule {}
