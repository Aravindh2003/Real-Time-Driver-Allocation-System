import { ExceptionFilter, Catch, ArgumentsHost, BadRequestException } from '@nestjs/common';
import { Response } from 'express';
import { ERROR_CODES } from '@common/constants';

@Catch(BadRequestException)
export class ValidationExceptionFilter implements ExceptionFilter {
  catch(exception: BadRequestException, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const exceptionResponse = exception.getResponse() as Record<string, unknown>;

    const validationErrors = exceptionResponse.message;

    response.status(400).json({
      success: false,
      data: null,
      meta: {
        timestamp: new Date().toISOString(),
      },
      error: {
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Validation failed',
        details: {
          errors: Array.isArray(validationErrors) ? validationErrors : [validationErrors],
        },
      },
    });
  }
}
