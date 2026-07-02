import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode } from '@common/constants';

export class BaseException extends HttpException {
  public readonly errorCode: ErrorCode;
  public readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    errorCode: ErrorCode,
    statusCode: HttpStatus,
    details?: Record<string, unknown>,
  ) {
    super(
      {
        success: false,
        data: null,
        error: {
          code: errorCode,
          message,
          details: details || null,
        },
      },
      statusCode,
    );
    this.errorCode = errorCode;
    this.details = details;
  }
}
