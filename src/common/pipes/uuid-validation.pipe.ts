import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';
import { isValidUuid } from '@common/utils';

@Injectable()
export class UuidValidationPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isValidUuid(value)) {
      throw new BadRequestException(`Invalid UUID format: ${value}`);
    }
    return value;
  }
}
