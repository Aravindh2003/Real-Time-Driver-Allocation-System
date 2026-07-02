import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RideAssignmentEntity } from './domain/entities/ride-assignment.entity';
import { AllocationAttemptEntity } from './domain/entities/allocation-attempt.entity';
import { AcceptanceRequestEntity } from './domain/entities/acceptance-request.entity';
import { AcceptanceService } from './domain/services/acceptance.service';
import { AllocationEngineService } from './domain/services/allocation-engine.service';
import { RetryOrchestratorService } from './domain/services/retry-orchestrator.service';
import { AllocationController } from './controllers/allocation.controller';
import { DriverModule } from '@modules/driver/driver.module';
import { RideModule } from '@modules/ride/ride.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RideAssignmentEntity,
      AllocationAttemptEntity,
      AcceptanceRequestEntity,
    ]),
    DriverModule,
    RideModule,
  ],
  controllers: [AllocationController],
  providers: [
    AcceptanceService,
    AllocationEngineService,
    RetryOrchestratorService,
  ],
  exports: [AllocationEngineService, RetryOrchestratorService],
})
export class AllocationModule {}
