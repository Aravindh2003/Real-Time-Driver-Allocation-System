import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { RetryOrchestratorService } from '@modules/allocation/domain/services/retry-orchestrator.service';

interface RideCreatedEvent {
  rideId: string;
  riderId: string;
  pickup: { latitude: number; longitude: number };
  searchRadiusKm: number;
  maxDriversToNotify: number;
  maxAttempts: number;
}

@Injectable()
export class AllocationEventHandler {
  private readonly logger = new Logger(AllocationEventHandler.name);

  constructor(private readonly retryOrchestrator: RetryOrchestratorService) {}

  @OnEvent('ride.created')
  async handleRideCreated(event: RideCreatedEvent): Promise<void> {
    this.logger.log(`Handling ride.created event for ride=${event.rideId}`);

    try {
      await this.retryOrchestrator.startAllocationForRide(event.rideId);
    } catch (error) {
      this.logger.error(
        `Failed to start allocation for ride=${event.rideId}`,
        (error as Error).message,
      );
    }
  }

  @OnEvent('ride.cancelled')
  handleRideCancelled(event: { rideId: string }): void {
    this.logger.log(`Handling ride.cancelled event for ride=${event.rideId}`);
    this.retryOrchestrator.cancelAllocation(event.rideId);
  }
}
