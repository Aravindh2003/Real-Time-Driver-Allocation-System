import { RideStateMachineService } from '../domain/services/ride-state-machine.service';
import { RideStatus } from '@common/enums';
import { InvalidStateTransitionException } from '@common/exceptions';

describe('RideStateMachineService', () => {
  let service: RideStateMachineService;

  beforeEach(() => {
    service = new RideStateMachineService();
  });

  describe('happy path transitions', () => {
    const happyPath: RideStatus[] = [
      RideStatus.REQUESTED,
      RideStatus.SEARCHING,
      RideStatus.NOTIFYING,
      RideStatus.WAITING_FOR_ACCEPTANCE,
      RideStatus.ASSIGNING,
      RideStatus.ASSIGNED,
    ];

    it('should allow the complete happy path', () => {
      for (let i = 0; i < happyPath.length - 1; i++) {
        expect(service.canTransition(happyPath[i], happyPath[i + 1])).toBe(true);
      }
    });
  });

  describe('retry path', () => {
    it('should allow timeout → retrying → searching', () => {
      expect(service.canTransition(RideStatus.WAITING_FOR_ACCEPTANCE, RideStatus.TIMEOUT)).toBe(true);
      expect(service.canTransition(RideStatus.TIMEOUT, RideStatus.RETRYING)).toBe(true);
      expect(service.canTransition(RideStatus.RETRYING, RideStatus.SEARCHING)).toBe(true);
    });

    it('should allow timeout → failed when retries exhausted', () => {
      expect(service.canTransition(RideStatus.TIMEOUT, RideStatus.FAILED)).toBe(true);
    });
  });

  describe('cancellation from any active state', () => {
    const cancellableStates = [
      RideStatus.REQUESTED,
      RideStatus.SEARCHING,
      RideStatus.NOTIFYING,
      RideStatus.WAITING_FOR_ACCEPTANCE,
      RideStatus.ASSIGNING,
      RideStatus.TIMEOUT,
      RideStatus.RETRYING,
    ];

    it.each(cancellableStates)(
      'should allow cancellation from %s',
      (state) => {
        expect(service.canTransition(state, RideStatus.CANCELLED)).toBe(true);
      },
    );
  });

  describe('terminal states', () => {
    const terminalStates = [
      RideStatus.CANCELLED,
      RideStatus.FAILED,
      RideStatus.EXPIRED,
    ];

    it.each(terminalStates)(
      'should not allow any transition from terminal state %s',
      (state) => {
        const allStates = Object.values(RideStatus);
        for (const target of allStates) {
          if (target === state) continue;
          expect(service.canTransition(state, target)).toBe(false);
        }
      },
    );

    it.each(terminalStates)(
      'should identify %s as terminal',
      (state) => {
        expect(service.isTerminal(state)).toBe(true);
      },
    );
  });

  describe('non-terminal states', () => {
    const nonTerminalStates = [
      RideStatus.REQUESTED,
      RideStatus.SEARCHING,
      RideStatus.NOTIFYING,
      RideStatus.WAITING_FOR_ACCEPTANCE,
      RideStatus.ASSIGNING,
      RideStatus.TIMEOUT,
      RideStatus.RETRYING,
    ];

    it.each(nonTerminalStates)(
      'should not identify %s as terminal',
      (state) => {
        expect(service.isTerminal(state)).toBe(false);
      },
    );
  });

  describe('invalid transitions', () => {
    it('should reject backwards transitions', () => {
      expect(service.canTransition(RideStatus.ASSIGNED, RideStatus.SEARCHING)).toBe(false);
      expect(service.canTransition(RideStatus.WAITING_FOR_ACCEPTANCE, RideStatus.REQUESTED)).toBe(false);
    });

    it('should throw InvalidStateTransitionException', () => {
      expect(() =>
        service.validateTransition(RideStatus.ASSIGNED, RideStatus.SEARCHING),
      ).toThrow(InvalidStateTransitionException);
    });

    it('should reject ASSIGNED → CANCELLED (ride is in progress)', () => {
      // ASSIGNED allows DRIVER_EN_ROUTE only
      expect(service.canTransition(RideStatus.ASSIGNED, RideStatus.CANCELLED)).toBe(false);
    });
  });

  describe('ASSIGNED state special handling', () => {
    it('should allow ASSIGNED → DRIVER_EN_ROUTE', () => {
      expect(service.canTransition(RideStatus.ASSIGNED, RideStatus.DRIVER_EN_ROUTE)).toBe(true);
    });

    it('should be identified as terminal (no further state changes)', () => {
      // ASSIGNED is terminal in the sense that it's in TERMINAL_RIDE_STATUSES set
      expect(service.isTerminal(RideStatus.ASSIGNED)).toBe(true);
    });
  });

  describe('ASSIGNING recovery', () => {
    it('should allow ASSIGNING → WAITING_FOR_ACCEPTANCE (on PG failure)', () => {
      expect(
        service.canTransition(RideStatus.ASSIGNING, RideStatus.WAITING_FOR_ACCEPTANCE),
      ).toBe(true);
    });
  });
});
