import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { UuidValidationPipe } from '@common/pipes/uuid-validation.pipe';
import { AcceptanceOutcome } from '@common/enums';
import { generateUuid } from '@common/utils';
import { AcceptRideDto, RejectRideDto, AcceptanceResponseDto, AllocationStatusResponseDto } from '../dto';
import { AcceptanceService } from '../domain/services/acceptance.service';
import { AllocationEngineService } from '../domain/services/allocation-engine.service';
import { RedisService } from '@redis/redis.service';
import { REDIS_KEYS } from '@common/constants';

@Controller('v1/rides')
export class AllocationController {
  constructor(
    private readonly acceptanceService: AcceptanceService,
    private readonly allocationEngine: AllocationEngineService,
    private readonly redisService: RedisService,
  ) {}

  @Post(':rideId/accept')
  @HttpCode(HttpStatus.OK)
  async acceptRide(
    @Param('rideId', UuidValidationPipe) rideId: string,
    @Body() dto: AcceptRideDto,
  ): Promise<AcceptanceResponseDto> {
    const idempotencyKey = dto.idempotencyKey || `${rideId}:${dto.driverId}:${generateUuid()}`;

    const result = await this.acceptanceService.acceptRide({
      rideId,
      driverId: dto.driverId,
      idempotencyKey,
    });

    return {
      outcome: result.outcome,
      rideId,
      assignmentId: result.assignmentId,
      message: this.getOutcomeMessage(result.outcome),
    };
  }

  @Post(':rideId/reject')
  @HttpCode(HttpStatus.OK)
  async rejectRide(
    @Param('rideId', UuidValidationPipe) rideId: string,
    @Body() dto: RejectRideDto,
  ): Promise<{ acknowledged: boolean }> {
    // Reset driver status back to AVAILABLE
    await this.redisService.set(REDIS_KEYS.DRIVER_STATUS(dto.driverId), 'AVAILABLE');
    return { acknowledged: true };
  }

  @Get(':rideId/allocation')
  async getAllocationStatus(
    @Param('rideId', UuidValidationPipe) rideId: string,
  ): Promise<AllocationStatusResponseDto> {
    const status = await this.allocationEngine.getAllocationStatus(rideId);

    return {
      rideId,
      status: status?.status || 'UNKNOWN',
      winnerId: status?.winnerId,
      attemptNumber: status?.attemptNumber,
    };
  }

  private getOutcomeMessage(outcome: AcceptanceOutcome): string {
    switch (outcome) {
      case AcceptanceOutcome.WON:
        return 'You have been assigned this ride';
      case AcceptanceOutcome.LOST_RACE:
        return 'Another driver was assigned this ride';
      case AcceptanceOutcome.RIDE_EXPIRED:
        return 'The acceptance window for this ride has expired';
      case AcceptanceOutcome.RIDE_CANCELLED:
        return 'This ride has been cancelled';
      case AcceptanceOutcome.DRIVER_INELIGIBLE:
        return 'You are not eligible to accept this ride';
      case AcceptanceOutcome.DUPLICATE_REQUEST:
        return 'This request has already been processed';
      default:
        return 'Unknown outcome';
    }
  }
}
