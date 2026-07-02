import { Module } from '@nestjs/common';
import { AllocationEventHandler } from './handlers/allocation-event.handler';
import { AllocationModule } from '@modules/allocation/allocation.module';

@Module({
  imports: [AllocationModule],
  providers: [AllocationEventHandler],
})
export class EventsModule {}
