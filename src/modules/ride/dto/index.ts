import {
  IsUUID,
  IsNumber,
  IsOptional,
  IsEnum,
  IsInt,
  Min,
  Max,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { GeoPointDto } from '@common/dto';
import { VehicleType, RideStatus } from '@common/enums';

export class CreateRideDto {
  @IsUUID()
  riderId!: string;

  @ValidateNested()
  @Type(() => GeoPointDto)
  pickup!: GeoPointDto;

  @ValidateNested()
  @Type(() => GeoPointDto)
  dropoff!: GeoPointDto;

  @IsOptional()
  @IsEnum(VehicleType)
  vehicleType?: VehicleType = VehicleType.SEDAN;

  @IsOptional()
  @IsNumber()
  @Min(0.1)
  @Max(50)
  searchRadiusKm?: number = 5;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  maxDriversToNotify?: number = 10;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  maxAttempts?: number = 3;
}

export class CancelRideDto {
  @IsOptional()
  reason?: string;
}

export class RideResponseDto {
  id!: string;
  riderId!: string;
  status!: RideStatus;
  pickup!: { latitude: number; longitude: number };
  dropoff!: { latitude: number; longitude: number };
  vehicleType!: VehicleType;
  searchRadiusKm!: number;
  currentAttempt!: number;
  maxAttempts!: number;
  assignedDriverId!: string | null;
  assignedAt!: Date | null;
  requestedAt!: Date;
  expiresAt!: Date;
  cancelledAt!: Date | null;
  createdAt!: Date;
}

export class RideStatusResponseDto {
  id!: string;
  status!: RideStatus;
  currentAttempt!: number;
  assignedDriverId!: string | null;
  assignedAt!: Date | null;
  expiresAt!: Date;
}
