import { Injectable } from '@nestjs/common';
import { RideStatus, TERMINAL_RIDE_STATUSES } from '@common/enums';
import { InvalidStateTransitionException } from '@common/exceptions';

@Injectable()
export class RideStateMachineService {
  private readonly transitions: Map<RideStatus, Set<RideStatus>>;

  constructor() {
    this.transitions = new Map<RideStatus, Set<RideStatus>>();

    this.transitions.set(
      RideStatus.REQUESTED,
      new Set<RideStatus>([RideStatus.SEARCHING, RideStatus.CANCELLED]),
    );
    this.transitions.set(
      RideStatus.SEARCHING,
      new Set<RideStatus>([
        RideStatus.NOTIFYING,
        RideStatus.RETRYING,
        RideStatus.FAILED,
        RideStatus.EXPIRED,
        RideStatus.CANCELLED,
      ]),
    );
    this.transitions.set(
      RideStatus.NOTIFYING,
      new Set<RideStatus>([RideStatus.WAITING_FOR_ACCEPTANCE, RideStatus.CANCELLED]),
    );
    this.transitions.set(
      RideStatus.WAITING_FOR_ACCEPTANCE,
      new Set<RideStatus>([RideStatus.ASSIGNING, RideStatus.TIMEOUT, RideStatus.CANCELLED]),
    );
    this.transitions.set(
      RideStatus.ASSIGNING,
      new Set<RideStatus>([
        RideStatus.ASSIGNED,
        RideStatus.WAITING_FOR_ACCEPTANCE,
        RideStatus.CANCELLED,
      ]),
    );
    this.transitions.set(
      RideStatus.ASSIGNED,
      new Set<RideStatus>([RideStatus.DRIVER_EN_ROUTE]),
    );
    this.transitions.set(
      RideStatus.DRIVER_EN_ROUTE,
      new Set<RideStatus>([RideStatus.CANCELLED]),
    );
    this.transitions.set(
      RideStatus.TIMEOUT,
      new Set<RideStatus>([RideStatus.RETRYING, RideStatus.FAILED, RideStatus.CANCELLED]),
    );
    this.transitions.set(
      RideStatus.RETRYING,
      new Set<RideStatus>([RideStatus.SEARCHING, RideStatus.FAILED, RideStatus.CANCELLED]),
    );
    // Terminal states — no transitions out
    this.transitions.set(RideStatus.FAILED, new Set<RideStatus>());
    this.transitions.set(RideStatus.EXPIRED, new Set<RideStatus>());
    this.transitions.set(RideStatus.CANCELLED, new Set<RideStatus>());
  }

  canTransition(from: RideStatus, to: RideStatus): boolean {
    if (TERMINAL_RIDE_STATUSES.has(from) && from !== RideStatus.ASSIGNED) {
      return false;
    }
    const allowedTargets = this.transitions.get(from);
    return allowedTargets ? allowedTargets.has(to) : false;
  }

  validateTransition(from: RideStatus, to: RideStatus): void {
    if (!this.canTransition(from, to)) {
      throw new InvalidStateTransitionException('Ride', from, to);
    }
  }

  isTerminal(status: RideStatus): boolean {
    return TERMINAL_RIDE_STATUSES.has(status);
  }

  getAllowedTransitions(from: RideStatus): RideStatus[] {
    const allowedTargets = this.transitions.get(from);
    return allowedTargets ? Array.from(allowedTargets) : [];
  }
}
