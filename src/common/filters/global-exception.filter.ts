import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ERROR_CODES } from '@common/constants';
import { BaseException } from '@common/exceptions';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const correlationId =
      (request.headers['x-correlation-id'] as string) || 'unknown';

    if (exception instanceof BaseException) {
      this.logger.warn(
        `[${correlationId}] ${exception.errorCode}: ${exception.message}`,
        { path: request.url, errorCode: exception.errorCode },
      );

      response.status(exception.getStatus()).json(exception.getResponse());
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      this.logger.warn(
        `[${correlationId}] HTTP ${status}: ${exception.message}`,
        { path: request.url },
      );

      response.status(status).json({
        success: false,
        data: null,
        meta: {
          requestId: correlationId,
          timestamp: new Date().toISOString(),
        },
        error: {
          code: status === 400 ? ERROR_CODES.VALIDATION_ERROR : ERROR_CODES.INTERNAL_ERROR,
          message: exception.message,
          details: typeof exceptionResponse === 'object' ? exceptionResponse : null,
        },
      });
      return;
    }

    this.logger.error(
      `[${correlationId}] Unhandled exception`,
      exception instanceof Error ? exception.stack : String(exception),
      { path: request.url },
    );

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      data: null,
      meta: {
        requestId: correlationId,
        timestamp: new Date().toISOString(),
      },
      error: {
        code: ERROR_CODES.INTERNAL_ERROR,
        message: 'An unexpected error occurred',
        details: null,
      },
    });
  }
}
