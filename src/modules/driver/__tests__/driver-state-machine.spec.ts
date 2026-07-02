import { DriverStateMachineService } from '../domain/services/driver-state-machine.service';
import { DriverStatus } from '@common/enums';
import { InvalidStateTransitionException } from '@common/exceptions';

describe('DriverStateMachineService', () => {
  let service: DriverStateMachineService;

  beforeEach(() => {
    service = new DriverStateMachineService();
  });

  describe('valid transitions', () => {
    const validTransitions: [DriverStatus, DriverStatus][] = [
      [DriverStatus.OFFLINE, DriverStatus.ONLINE],
      [DriverStatus.ONLINE, DriverStatus.AVAILABLE],
      [DriverStatus.ONLINE, DriverStatus.OFFLINE],
      [DriverStatus.AVAILABLE, DriverStatus.NOTIFIED],
      [DriverStatus.AVAILABLE, DriverStatus.OFFLINE],
      [DriverStatus.NOTIFIED, DriverStatus.RESPONDING],
      [DriverStatus.NOTIFIED, DriverStatus.AVAILABLE],
      [DriverStatus.RESPONDING, DriverStatus.BUSY],
      [DriverStatus.RESPONDING, DriverStatus.AVAILABLE],
      [DriverStatus.BUSY, DriverStatus.ON_TRIP],
      [DriverStatus.BUSY, DriverStatus.AVAILABLE],
      [DriverStatus.ON_TRIP, DriverStatus.AVAILABLE],
      [DriverStatus.ON_TRIP, DriverStatus.ONLINE],
      [DriverStatus.INACTIVE, DriverStatus.OFFLINE],
    ];

    it.each(validTransitions)(
      'should allow transition from %s to %s',
      (from, to) => {
        expect(service.canTransition(from, to)).toBe(true);
      },
    );

    it.each(validTransitions)(
      'should not throw for valid transition from %s to %s',
      (from, to) => {
        expect(() => service.validateTransition(from, to)).not.toThrow();
      },
    );
  });

  describe('invalid transitions', () => {
    const invalidTransitions: [DriverStatus, DriverStatus][] = [
      [DriverStatus.OFFLINE, DriverStatus.AVAILABLE],
      [DriverStatus.OFFLINE, DriverStatus.NOTIFIED],
      [DriverStatus.OFFLINE, DriverStatus.ON_TRIP],
      [DriverStatus.ONLINE, DriverStatus.NOTIFIED],
      [DriverStatus.ONLINE, DriverStatus.ON_TRIP],
      [DriverStatus.AVAILABLE, DriverStatus.ON_TRIP],
      [DriverStatus.AVAILABLE, DriverStatus.RESPONDING],
      [DriverStatus.NOTIFIED, DriverStatus.ON_TRIP],
      [DriverStatus.NOTIFIED, DriverStatus.BUSY],
      [DriverStatus.RESPONDING, DriverStatus.ON_TRIP],
      [DriverStatus.RESPONDING, DriverStatus.OFFLINE],
      [DriverStatus.ON_TRIP, DriverStatus.NOTIFIED],
      [DriverStatus.ON_TRIP, DriverStatus.BUSY],
    ];

    it.each(invalidTransitions)(
      'should reject transition from %s to %s',
      (from, to) => {
        expect(service.canTransition(from, to)).toBe(false);
      },
    );

    it.each(invalidTransitions)(
      'should throw InvalidStateTransitionException for %s to %s',
      (from, to) => {
        expect(() => service.validateTransition(from, to)).toThrow(
          InvalidStateTransitionException,
        );
      },
    );
  });

  describe('INACTIVE state', () => {
    it('should allow transition from any state to INACTIVE', () => {
      const allStates = Object.values(DriverStatus).filter(
        (s) => s !== DriverStatus.INACTIVE,
      );

      for (const state of allStates) {
        expect(service.canTransition(state, DriverStatus.INACTIVE)).toBe(true);
      }
    });

    it('should only allow INACTIVE → OFFLINE', () => {
      expect(service.canTransition(DriverStatus.INACTIVE, DriverStatus.OFFLINE)).toBe(true);
      expect(service.canTransition(DriverStatus.INACTIVE, DriverStatus.ONLINE)).toBe(false);
      expect(service.canTransition(DriverStatus.INACTIVE, DriverStatus.AVAILABLE)).toBe(false);
    });
  });

  describe('getAllowedTransitions', () => {
    it('should return all valid targets from AVAILABLE', () => {
      const allowed = service.getAllowedTransitions(DriverStatus.AVAILABLE);
      expect(allowed).toContain(DriverStatus.NOTIFIED);
      expect(allowed).toContain(DriverStatus.OFFLINE);
      expect(allowed).toContain(DriverStatus.BUSY);
      expect(allowed).toContain(DriverStatus.INACTIVE);
      expect(allowed).not.toContain(DriverStatus.ON_TRIP);
    });

    it('should return empty array for unknown state', () => {
      const allowed = service.getAllowedTransitions('UNKNOWN' as DriverStatus);
      expect(allowed).toEqual([]);
    });
  });
});
