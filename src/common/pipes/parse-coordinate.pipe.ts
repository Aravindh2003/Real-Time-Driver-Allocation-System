import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';

@Injectable()
export class ParseCoordinatePipe implements PipeTransform<string, number> {
  constructor(
    private readonly type: 'latitude' | 'longitude',
  ) {}

  transform(value: string): number {
    const num = parseFloat(value);

    if (isNaN(num)) {
      throw new BadRequestException(`Invalid ${this.type}: must be a number`);
    }

    if (this.type === 'latitude' && (num < -90 || num > 90)) {
      throw new BadRequestException('Latitude must be between -90 and 90');
    }

    if (this.type === 'longitude' && (num < -180 || num > 180)) {
      throw new BadRequestException('Longitude must be between -180 and 180');
    }

    return num;
  }
}
