// ───────────────────────────────────────────────────────────────────
// MODULE: Listener Backoff
// ───────────────────────────────────────────────────────────────────
//
// The wait a channel listener takes after a transient fault, shared by every
// polling or socket listener that reconnects, so all of them grow the same way.
// The first fault of a row waits the listener's base delay and each further fault
// doubles it up to one cap, so an outage is neither a busy loop nor an
// unbounded wait. Only the fault that opens a row and the success that closes
// it are worth a log line, so a day-long outage writes two lines, not one per
// attempt.

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The longest any listener waits between attempts, so an outage that ends is noticed within a minute. */
export const LISTENER_BACKOFF_MAX_MS = 60_000;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/** What one recorded fault means for the loop: how long to wait and whether to log it. */
export interface BackoffStep {
  /** The wait before the next attempt, in milliseconds. */
  waitMs: number;
  /** True for the fault that opens a row, the one a listener logs. */
  first: boolean;
}

/** The backoff state of one listener loop. */
export interface ListenerBackoff {
  /** Record one transient fault and return the wait before the next attempt. */
  fail(): BackoffStep;
  /**
   * Record one success and reset the wait to the base delay.
   *
   * @returns How many faults the row it closed held, 0 when no row was open, so a listener logs a recovery only after a fault.
   */
  succeed(): number;
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/**
 * Create the backoff of one listener loop.
 *
 * @param baseMs - The wait after the first fault of a row, the listener's own retry delay.
 * @param maxMs - The cap the doubling stops at.
 * @returns The fault and success recorder the loop calls.
 */
export function createListenerBackoff(baseMs: number, maxMs: number = LISTENER_BACKOFF_MAX_MS): ListenerBackoff {
  let failures = 0;
  let wait = baseMs;

  return {
    fail(): BackoffStep {
      failures += 1;
      const step = { waitMs: wait, first: failures === 1 };
      wait = Math.min(wait * 2, maxMs);
      return step;
    },
    succeed(): number {
      const closed = failures;
      failures = 0;
      wait = baseMs;
      return closed;
    },
  };
}
