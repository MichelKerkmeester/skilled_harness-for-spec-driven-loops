// ───────────────────────────────────────────────────────────────────
// MODULE: Process Stop
// ───────────────────────────────────────────────────────────────────
//
// Whether this process has been told to end. A run's signal handler sets it
// when it catches SIGTERM or SIGHUP, and it never clears: the process is on its
// way out, so nothing in it may start new work. A drain or listener pass reads
// it before each request and stops, a new run refuses before it takes a lease,
// and a token hold refuses before it mints, so the signal is not held up by
// work that started after it.

// ───────────────────────────────────────────────────────────────────
// 1. STATE
// ───────────────────────────────────────────────────────────────────

/** The refusal reason of work that would start after the process was told to end. */
export const PROCESS_STOPPING = 'process-stopping';

let stoppingSignal: NodeJS.Signals | null = null;

/**
 * The signal that told this process to end, or null while none has.
 *
 * @returns The first signal a run's handler caught, for the rest of the process's life.
 */
export function processStopping(): NodeJS.Signals | null {
  return stoppingSignal;
}

/** Record that the process was told to end. The first signal stands. */
export function markProcessStopping(signal: NodeJS.Signals): void {
  if (stoppingSignal === null) stoppingSignal = signal;
}
