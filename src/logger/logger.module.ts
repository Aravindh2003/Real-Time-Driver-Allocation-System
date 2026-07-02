import { Module, Global } from '@nestjs/common';
import { AppLoggerService } from './logger.service';
import { APP_LOGGER } from './logger.interface';

@Global()
@Module({
  providers: [
    AppLoggerService,
    {
      provide: APP_LOGGER,
      useClass: AppLoggerService,
    },
  ],
  exports: [AppLoggerService, APP_LOGGER],
})
export class LoggerModule {}
