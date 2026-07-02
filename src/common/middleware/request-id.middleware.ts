import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { generateUuid } from '@common/utils';

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const requestId = (req.headers['x-request-id'] as string) || generateUuid();
    req.headers['x-request-id'] = requestId;
    res.setHeader('x-request-id', requestId);

    if (!req.headers['x-correlation-id']) {
      req.headers['x-correlation-id'] = requestId;
    }

    next();
  }
}
