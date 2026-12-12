// ───────────────────────────────────────────────────────────────────
// MODULE: Channel Send Errors
// ───────────────────────────────────────────────────────────────────
//
// The one place a network transport reads why a send threw. Node's fetch
// rejects every network failure with the same `fetch failed` message, so the
// message cannot tell a send that never left the host from one that may have
// reached the provider. Only the code on the error or on its cause can.
//
// A code is trusted as "nothing left the host" only when it names a failure
// that happens before a connection exists: a refused port, an unresolvable
// name or no route. Every other code, a dropped socket after the body or a TLS
// failure included, may follow a request the provider already read, so it
// stays uncertain. The list is an allowlist on purpose: a code nobody has
// classified must never turn an uncertain send into a resend.
//
// This module imports no sibling, so every transport and the queue may load it
// without closing a cycle.

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/**
 * The cause codes that mean the request never reached a connection, so
 * nothing was sent. Node's fetch carries them on the cause of `fetch failed`.
 *
 * The routing codes assume a fresh connection. On a reused keep-alive socket
 * the network stack could in principle report one after the request was
 * written, which would make the send a duplicate rather than a loss. That case
 * was not observed, and the send timeout usually ends such a call first.
 */
export const PRE_CONNECT_CODES: readonly string[] = Object.freeze([
  'ECONNREFUSED',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ENETUNREACH',
  'EHOSTUNREACH',
]);

/**
 * The send error kind a cloud transport returns when the host could not reach
 * the provider and no chunk of the entry landed. The drain keeps the entry
 * queued with its attempt count unchanged and stops the whole pass, every
 * channel's later entries included: a host that cannot reach one provider is
 * likely offline, and the next pass tries again. A channel's listener drains
 * only its own channel, so there the stop holds back no other channel.
 */
export const CHANNEL_OFFLINE = 'channel-offline';

/**
 * How long one cloud send or edit may wait for the provider, in milliseconds.
 * A slow mobile link still answers well inside it, and a provider that never
 * answers no longer holds the drain. A send that hits it ends uncertain,
 * because the provider may have taken the message before it went quiet.
 */
export const SEND_TIMEOUT_MS = 30_000;

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

/** Read one value as an object, or null when it is not one. */
function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

// ───────────────────────────────────────────────────────────────────
// 3. CLASSIFICATION
// ───────────────────────────────────────────────────────────────────

/**
 * The code a thrown fetch error carries, read from the error itself or from
 * its cause.
 *
 * Only a string code counts: an abort's DOMException carries a numeric legacy
 * code that names no network failure.
 *
 * @param error - What the fetch call threw.
 * @returns The code, or null when neither the error nor its cause names one.
 */
export function errorCodeOf(error: unknown): string | null {
  const own = asRecord(error)?.code;
  if (typeof own === 'string') return own;
  const cause = asRecord(asRecord(error)?.cause)?.code;
  return typeof cause === 'string' ? cause : null;
}

/**
 * Whether a cause code proves the request never left the host.
 *
 * @param code - A code `errorCodeOf` read, or null.
 * @returns True only for a code on the pre-connect allowlist.
 */
export function isPreConnectCode(code: string | null): boolean {
  return code !== null && PRE_CONNECT_CODES.includes(code);
}
