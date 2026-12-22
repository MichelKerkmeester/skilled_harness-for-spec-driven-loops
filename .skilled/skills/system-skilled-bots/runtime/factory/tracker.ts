// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Tracker
// ───────────────────────────────────────────────────────────────────
//
// What the feeder and the ticket rule know of a ticket tracker. ClickUp and
// GitHub issues answer the same calls, so neither caller has to name one.
// Every call returns a `Result`, because a query that failed must not read as
// a list with nothing in it. Ticket text is written outside the factory and
// has no useful upper length, so it is cut before it reaches a prompt.

import type { Result } from '../lib/repo-config.js';
import type { TICKET_STATES, TrackerProfile } from './profile.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** A state of a ticket, which the profile maps to the tracker's own name for it. */
export type TicketState = (typeof TICKET_STATES)[number];

/** A ticket as far as the factory reads it. */
export interface Ticket {
  /** The tracker's own id as text: a ClickUp task id or an issue number. */
  id: string;
  title: string;
  /** Empty when the ticket has no description. */
  body: string;
  url: string;
  /** Who wrote it: a ClickUp user id as text or a GitHub login. */
  author: string;
  /** Whether it stands in the trigger state now. */
  isTriggered: boolean;
}

/** One comment on a ticket. The adapter settles both flags, since only it knows the accounts. */
export interface TicketComment {
  body: string;
  /** The factory wrote it. */
  fromSelf: boolean;
  /** Its author may give the factory text to read. */
  authorAllowed: boolean;
}

/** The calls on one tracker of the profile. An `id` is that of `Ticket`, not of a work item. */
export interface TrackerAdapter {
  readonly kind: TrackerProfile['kind'];
  /** The tickets that stand in the trigger state, whoever wrote them. */
  listTriggered(): Promise<Result<Ticket[]>>;
  /** One ticket, or null when the id names none. */
  getTicket(id: string): Promise<Result<Ticket | null>>;
  /** The latest comments, newest first. */
  listComments(id: string): Promise<Result<TicketComment[]>>;
  /** Whether the people behind this ticket may start a run. */
  startAllowed(ticket: Ticket): Promise<Result<boolean>>;
  setState(id: string, state: TicketState): Promise<Result<null>>;
  /**
   * Post a comment whose last line names what it is about. Posts nothing when a comment of the
   * factory already ends with that line, so a call repeated after a kill leaves one comment.
   */
  postComment(id: string, text: string): Promise<Result<null>>;
}

/**
 * The most a prompt takes of each part of a ticket, in characters, and how many comments. The
 * sum stays well under what the runtime accepts for a whole prompt.
 */
export const CLIP_LIMITS = Object.freeze({
  title: 300,
  body: 8_000,
  comments: 5,
  comment: 600,
  reason: 400,
});

// ───────────────────────────────────────────────────────────────────
// 2. CLIPPING
// ───────────────────────────────────────────────────────────────────

const leftOut = (count: number): string => `\n[${count} characters left out]`;

/**
 * Cut a text to a length that includes the line saying how much is missing.
 *
 * @param text - The text as the tracker holds it.
 * @param max - The most characters of the result, the added line among them.
 * @returns The text itself when it fits, else its start and that line.
 */
export function clipText(text: string, max: number): string {
  if (text.length <= max) return text;
  // The whole length has at least as many digits as the count, so the line can only get shorter.
  const room = Math.max(0, max - leftOut(text.length).length);
  // A cut inside a character would leave half of it, which is no valid text to send.
  const kept = text.slice(0, room).replace(/[\uD800-\uDBFF]$/, '');
  return `${kept}${leftOut(text.length - kept.length)}`;
}
