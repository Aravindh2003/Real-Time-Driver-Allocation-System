import { Injectable } from '@nestjs/common';
import { DriverStatus } from '@common/enums';
import { InvalidStateTransitionException } from '@common/exceptions';

@Injectable()
export class DriverStateMachineService {
  private readonly transitions: Map<DriverStatus, Set<DriverStatus>>;

  constructor() {
    this.transitions = new Map<DriverStatus, Set<DriverStatus>>();

    this.transitions.set(
      DriverStatus.OFFLINE,
      new Set<DriverStatus>([DriverStatus.ONLINE, DriverStatus.INACTIVE]),
    );
    this.transitions.set(
      DriverStatus.ONLINE,
      new Set<DriverStatus>([DriverStatus.OFFLINE, DriverStatus.AVAILABLE, DriverStatus.INACTIVE]),
    );
    this.transitions.set(
      DriverStatus.AVAILABLE,
      new Set<DriverStatus>([DriverStatus.OFFLINE, DriverStatus.NOTIFIED, DriverStatus.BUSY, DriverStatus.INACTIVE]),
    );
    this.transitions.set(
      DriverStatus.NOTIFIED,
      new Set<DriverStatus>([DriverStatus.RESPONDING, DriverStatus.AVAILABLE, DriverStatus.OFFLINE, DriverStatus.INACTIVE]),
    );
    this.transitions.set(
      DriverStatus.RESPONDING,
      new Set<DriverStatus>([DriverStatus.BUSY, DriverStatus.AVAILABLE, DriverStatus.INACTIVE]),
    );
    this.transitions.set(
      DriverStatus.BUSY,
      new Set<DriverStatus>([DriverStatus.ON_TRIP, DriverStatus.AVAILABLE, DriverStatus.INACTIVE]),
    );
    this.transitions.set(
      DriverStatus.ON_TRIP,
      new Set<DriverStatus>([DriverStatus.AVAILABLE, DriverStatus.ONLINE, DriverStatus.INACTIVE]),
    );
    this.transitions.set(
      DriverStatus.INACTIVE,
      new Set<DriverStatus>([DriverStatus.OFFLINE]),
    );
  }

  canTransition(from: DriverStatus, to: DriverStatus): boolean {
    const allowedTargets = this.transitions.get(from);
    return allowedTargets ? allowedTargets.has(to) : false;
  }

  validateTransition(from: DriverStatus, to: DriverStatus): void {
    if (!this.canTransition(from, to)) {
      throw new InvalidStateTransitionException('Driver', from, to);
    }
  }

  getAllowedTransitions(from: DriverStatus): DriverStatus[] {
    const allowedTargets = this.transitions.get(from);
    return allowedTargets ? Array.from(allowedTargets) : [];
  }
}
