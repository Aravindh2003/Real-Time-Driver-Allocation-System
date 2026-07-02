import { IsNumber, IsOptional, IsEnum, Min, Max, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';
import { DriverStatus } from '@common/enums';
import { VehicleType } from '@common/enums';

export class UpdateLocationDto {
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(360)
  heading?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  speed?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  accuracy?: number;
}

export class UpdateAvailabilityDto {
  @IsEnum(DriverStatus)
  status!: DriverStatus;
}

export class SearchNearbyDriversDto {
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @Max(50)
  radiusKm!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(50)
  limit?: number = 10;

  @IsOptional()
  @IsEnum(VehicleType)
  vehicleType?: VehicleType;
}

export class CreateDriverDto {
  @IsEnum(VehicleType)
  vehicleType!: VehicleType;

  @IsOptional()
  @IsUUID()
  id?: string;
}

export class DriverResponseDto {
  id!: string;
  status!: DriverStatus;
  currentLatitude!: number | null;
  currentLongitude!: number | null;
  vehicleType!: VehicleType;
  rating!: number;
  totalTrips!: number;
  isVerified!: boolean;
  lastLocationUpdateAt!: Date | null;
  createdAt!: Date;
}

export class NearbyDriverResponseDto {
  id!: string;
  distanceKm!: number;
  latitude!: number;
  longitude!: number;
  vehicleType?: VehicleType;
  rating?: number;
  estimatedArrivalSeconds?: number;
}

export class NearbyDriversListResponseDto {
  drivers!: NearbyDriverResponseDto[];
  searchRadius!: number;
  totalFound!: number;
}
