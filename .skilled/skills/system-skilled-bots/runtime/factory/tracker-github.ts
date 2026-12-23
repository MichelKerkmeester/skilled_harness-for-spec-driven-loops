// ───────────────────────────────────────────────────────────────────
// MODULE: Factory GitHub Tracker
// ───────────────────────────────────────────────────────────────────
//
// The tracker interface over the issues of the profile's repository, where a
// state is a label. Anyone may open an issue and more people than may push can
// label one, so a run starts only when both its author and the person who set
// the trigger label have write access.

import type { Result } from '../lib/repo-config.js';
import type { GithubClient, Issue } from './github-client.js';
import type { TrackerProfile } from './profile.js';
import type { Ticket, TicketComment, TrackerAdapter } from './tracker.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The tracker entry, where it stands in the profile and the client of the profile's repository. */
export interface GithubTrackerInput {
  tracker: TrackerProfile;
  /** The entry's place in the profile, such as `trackers[0]`, which a refusal names. */
  at: string;
  /** The `owner/name` the client is bound to. */
  repository: string;
  client: GithubClient;
}

const ISSUE_ID = /^[1-9][0-9]{0,8}$/;

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

function unknown(detail: string): { ok: false; reason: 'tracker-unknown'; detail: string } {
  return { ok: false, reason: 'tracker-unknown', detail };
}

function fromClient(failure: { reason: string; detail?: string }): { ok: false; reason: 'tracker-unknown'; detail: string } {
  return unknown(failure.detail === undefined ? failure.reason : `${failure.reason}: ${failure.detail}`);
}

/** A write GitHub will refuse again, as against one that a later try may land. */
function writeFailure(failure: { reason: string; detail?: string }): { ok: false; reason: string; detail?: string } {
  const refused = failure.reason === 'github-permission-missing' || failure.detail?.startsWith('HTTP 422') === true;
  return refused ? { ok: false, reason: 'tracker-state-refused', detail: failure.detail } : fromClient(failure);
}

// ───────────────────────────────────────────────────────────────────
// 3. ADAPTER
// ───────────────────────────────────────────────────────────────────

/**
 * Make the adapter for the issues of one repository. Nothing is sent until a call needs it.
 *
 * @returns The adapter, or `field-invalid` when the tracker's scope is not the client's repository.
 */
export function createGithubTracker(input: GithubTrackerInput): Result<TrackerAdapter> {
  const { tracker, client } = input;
  // The client reaches one repository only, so another scope would read and write the wrong issues.
  if (tracker.scope.toLowerCase() !== input.repository.toLowerCase()) {
    return { ok: false, reason: 'field-invalid', detail: `${input.at}.scope` };
  }
  const allowed = new Set(tracker.allowedAuthors.map((login) => login.toLowerCase()));
  const trigger = tracker.triggerState.toLowerCase();

  const ticketOf = (issue: Issue): Ticket => ({
    id: String(issue.number),
    title: issue.title,
    body: issue.body,
    url: issue.url,
    author: issue.author ?? '',
    isTriggered: issue.state === 'open' && issue.labels.some((label) => label.toLowerCase() === trigger),
  });

  /** Whether a login may act here. `seen` spares a second call for one person within a call. */
  async function mayAct(login: string | null, seen: Map<string, boolean>): Promise<Result<boolean>> {
    const key = login?.toLowerCase() ?? '';
    if (login === null || key === '' || (allowed.size > 0 && !allowed.has(key))) return { ok: true, value: false };
    let may = seen.get(key);
    if (may === undefined) {
      const permission = await client.permission(login);
      if (!permission.ok) return fromClient(permission);
      may = permission.value === 'write' || permission.value === 'admin';
      seen.set(key, may);
    }
    return { ok: true, value: may };
  }

  const adapter: TrackerAdapter = {
    kind: 'github',

    async listTriggered() {
      const issues = await client.listIssues(tracker.triggerState);
      return issues.ok ? { ok: true, value: issues.value.map(ticketOf) } : fromClient(issues);
    },

    async getTicket(id) {
      if (!ISSUE_ID.test(id)) return unknown('the id is no issue number');
      const issue = await client.issue(Number(id));
      if (!issue.ok) return fromClient(issue);
      return { ok: true, value: issue.value === null ? null : ticketOf(issue.value) };
    },

    async listComments(id) {
      if (!ISSUE_ID.test(id)) return unknown('the id is no issue number');
      const listed = await client.latestComments(Number(id));
      if (!listed.ok) return fromClient(listed);
      const seen = new Map<string, boolean>();
      const comments: TicketComment[] = [];
      for (const comment of listed.value) {
        const may = comment.fromSelf ? { ok: true as const, value: false } : await mayAct(comment.author, seen);
        if (!may.ok) return may;
        comments.push({ body: comment.body, fromSelf: comment.fromSelf, authorAllowed: may.value });
      }
      return { ok: true, value: comments };
    },

    async startAllowed(ticket) {
      if (!ISSUE_ID.test(ticket.id)) return unknown('the id is no issue number');
      const seen = new Map<string, boolean>();
      const author = await mayAct(ticket.author, seen);
      if (!author.ok || !author.value) return author;
      const labeler = await client.labeledBy(Number(ticket.id), tracker.triggerState);
      if (!labeler.ok) return fromClient(labeler);
      return mayAct(labeler.value, seen);
    },

    async setState(id, state) {
      if (!ISSUE_ID.test(id)) return unknown('the id is no issue number');
      const issue = await client.issue(Number(id));
      if (!issue.ok) return fromClient(issue);
      if (issue.value === null) return { ok: false, reason: 'tracker-state-refused', detail: `issue ${id} is gone` };
      const label = tracker.states[state];
      // Added first, so a kill between two calls never leaves an issue with no state at all.
      const added = await client.addLabel(Number(id), label);
      if (!added.ok) return writeFailure(added);
      // A queued ticket still waits for its turn, so it keeps the label that asked for it.
      const stale = [...Object.values(tracker.states), ...(state === 'queued' ? [] : [tracker.triggerState])]
        .map((name) => name.toLowerCase())
        .filter((name) => name !== label.toLowerCase());
      for (const name of issue.value.labels.filter((held) => stale.includes(held.toLowerCase()))) {
        const removed = await client.removeLabel(Number(id), name);
        if (!removed.ok) return writeFailure(removed);
      }
      return { ok: true, value: null };
    },

    async postComment(id, text) {
      if (!ISSUE_ID.test(id)) return unknown('the id is no issue number');
      const marker = text.trimEnd().split(/\r?\n/).at(-1) ?? '';
      const found = await client.findOwnComment(Number(id), marker);
      if (!found.ok) return fromClient(found);
      if (found.value !== null) return { ok: true, value: null };
      const created = await client.createComment(Number(id), text);
      return created.ok ? { ok: true, value: null } : fromClient(created);
    },
  };
  return { ok: true, value: adapter };
}
