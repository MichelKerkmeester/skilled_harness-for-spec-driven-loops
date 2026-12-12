// ───────────────────────────────────────────────────────────────────
// MODULE: Git Credential Helper
// ───────────────────────────────────────────────────────────────────
//
// Git asks a credential helper for a password by writing key=value lines on
// its stdin, and reads the answer from its stdout. This module answers that
// request from one run's token file, and only when the request is for
// https://github.com and names the one repository the token was minted for.
// Any other request gets no answer, so git moves on and a push to the wrong
// repository fails instead of carrying the run's token there.
//
// Git sends the repository path only when credential.useHttpPath is set, so
// a request with no path is refused rather than answered for any repository.
//
// Git runs the helper in the bot's worktree, whose bots/config.json the bot
// itself can edit. So the helper never reads that file: the state root and
// the identity come only from the environment the runner pins on the git
// command, which a bot's child cannot change.
//
// The helper cannot mint. It refuses a token inside the re-mint margin, so a
// push that started too late fails by name instead of dying mid-transfer. The
// caller re-mints with ensureRunToken before each git command.

import { isAbsolute } from 'node:path';

import { GITHUB_HOST, readRunToken, REMINT_MARGIN_MS, TOKEN_USERNAME } from './github-app.js';
import { PINNED_IDENTITY_ENV } from './identity.js';
import { IDENTITY_PATTERN } from './repo-config.js';
import { PINNED_STATE_ROOT_ENV } from './state-root.js';

import type { Result } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The attributes git sends for one credential request, by name. */
export type CredentialRequest = Record<string, string>;

/** Everything one answer needs: the request, and where the run's token file lives. */
export interface CredentialAnswerInput {
  request: CredentialRequest;
  stateRoot: string;
  identity: string;
  runId: string;
  now?: Date;
}

/** The actions git passes a helper. Only get is answered; store and erase have nothing to keep. */
export const CREDENTIAL_ACTIONS = ['get', 'store', 'erase'] as const;


// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

// Git writes `owner/name.git` for a clone URL and `owner/name` for one without the suffix, and
// GitHub matches both parts without regard to case.
function repositoryOfPath(path: string): string {
  return path.replace(/^\/+/, '').replace(/\/+$/, '').replace(/\.git$/, '').toLowerCase();
}

// ───────────────────────────────────────────────────────────────────
// 3. PARSE & ANSWER
// ───────────────────────────────────────────────────────────────────

/**
 * Read the run's state root and identity from the pinned environment only.
 *
 * @returns Both values, or `git-credential-unpinned` when either is unset or malformed.
 */
export function pinnedHelperContext(env: NodeJS.ProcessEnv): Result<{ stateRoot: string; identity: string }> {
  const stateRoot = env[PINNED_STATE_ROOT_ENV]?.trim() ?? '';
  const identity = env[PINNED_IDENTITY_ENV]?.trim() ?? '';
  if (!isAbsolute(stateRoot) || !IDENTITY_PATTERN.test(identity)) {
    return {
      ok: false,
      reason: 'git-credential-unpinned',
      detail: `the runner must pin ${PINNED_STATE_ROOT_ENV} to an absolute path and ${PINNED_IDENTITY_ENV} to owner/name`,
    };
  }
  return { ok: true, value: { stateRoot, identity } };
}

/**
 * Read git's request lines. A line without `=` is skipped, and the first blank line ends the request.
 *
 * @param text - What git wrote on the helper's stdin.
 * @returns Each attribute by name; a repeated name keeps its last value.
 */
export function parseCredentialRequest(text: string): CredentialRequest {
  const request: CredentialRequest = {};
  for (const line of text.replace(/\r/g, '').split('\n')) {
    if (line === '') break;
    const at = line.indexOf('=');
    if (at <= 0) continue;
    request[line.slice(0, at)] = line.slice(at + 1);
  }
  return request;
}

/**
 * Answer one git request from the run's token file.
 *
 * @returns The lines to print, `username=x-access-token` and the password, or a refusal naming
 *   why nothing is printed: `credential-host-refused`, `credential-path-missing`,
 *   `credential-repository-refused`, `run-token-expiring`, `run-token-expired` or a token file refusal.
 */
export function answerCredentialRequest(input: CredentialAnswerInput): Result<string> {
  const { request } = input;
  if (request.protocol !== 'https' || request.host?.toLowerCase() !== GITHUB_HOST) {
    return { ok: false, reason: 'credential-host-refused', detail: 'only https://github.com is answered' };
  }
  if (request.path === undefined || repositoryOfPath(request.path) === '') {
    return { ok: false, reason: 'credential-path-missing', detail: 'set credential.useHttpPath so git names the repository' };
  }
  const held = readRunToken(input.stateRoot, input.identity, input.runId);
  if (!held.ok) return held;
  if (repositoryOfPath(request.path) !== held.value.repository.toLowerCase()) {
    return { ok: false, reason: 'credential-repository-refused', detail: `the run token reaches ${held.value.repository} only` };
  }
  const left = Date.parse(held.value.expiresAt) - (input.now ?? new Date()).getTime();
  if (left <= 0) return { ok: false, reason: 'run-token-expired', detail: `the token expired at ${held.value.expiresAt}` };
  if (left <= REMINT_MARGIN_MS) {
    return { ok: false, reason: 'run-token-expiring', detail: `the token expires at ${held.value.expiresAt}; re-mint it before the git command` };
  }
  return { ok: true, value: `username=${TOKEN_USERNAME}\npassword=${held.value.token}\n` };
}
