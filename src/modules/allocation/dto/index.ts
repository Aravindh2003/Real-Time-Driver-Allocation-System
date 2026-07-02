import { IsUUID, IsString, IsOptional } from 'class-validator';
import { AcceptanceOutcome } from '@common/enums';

export class AcceptRideDto {
  @IsUUID()
  driverId!: string;

  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

export class RejectRideDto {
  @IsUUID()
  driverId!: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class AcceptanceResponseDto {
  outcome!: AcceptanceOutcome;
  rideId!: string;
  assignmentId?: string;
  message!: string;
}

export class AllocationStatusResponseDto {
  rideId!: string;
  status!: string;
  winnerId?: string;
  attemptNumber?: number;
}
