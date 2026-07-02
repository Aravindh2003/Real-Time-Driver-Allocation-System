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
import { CreateRideDto, CancelRideDto, RideResponseDto } from '../dto';
import { CreateRideUseCase } from '../use-cases/create-ride.use-case';
import { CancelRideUseCase } from '../use-cases/cancel-ride.use-case';
import { GetRideStatusUseCase } from '../use-cases/get-ride-status.use-case';

@Controller('v1/rides')
export class RideController {
  constructor(
    private readonly createRideUseCase: CreateRideUseCase,
    private readonly cancelRideUseCase: CancelRideUseCase,
    private readonly getRideStatusUseCase: GetRideStatusUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createRide(@Body() dto: CreateRideDto): Promise<RideResponseDto> {
    return this.createRideUseCase.execute(dto);
  }

  @Get(':rideId')
  async getRide(
    @Param('rideId', UuidValidationPipe) rideId: string,
  ): Promise<RideResponseDto> {
    return this.getRideStatusUseCase.execute(rideId);
  }

  @Get(':rideId/status')
  async getRideStatus(
    @Param('rideId', UuidValidationPipe) rideId: string,
  ): Promise<RideResponseDto> {
    return this.getRideStatusUseCase.execute(rideId);
  }

  @Post(':rideId/cancel')
  @HttpCode(HttpStatus.OK)
  async cancelRide(
    @Param('rideId', UuidValidationPipe) rideId: string,
    @Body() dto: CancelRideDto,
  ): Promise<RideResponseDto> {
    return this.cancelRideUseCase.execute({ rideId, reason: dto.reason });
  }
}
