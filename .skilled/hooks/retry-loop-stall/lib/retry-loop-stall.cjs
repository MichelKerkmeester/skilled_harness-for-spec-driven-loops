// ╔══════════════════════════════════════════════════════════════════════════╗
// ║ COMPONENT: retry-loop-stall core (runtime-neutral policy)                ║
// ╠══════════════════════════════════════════════════════════════════════════╣
// ║ PURPOSE: Count consecutive failures of one tool name in one session and  ║
// ║          return one advisory at the third, so the stop-and-escalate rule ║
// ║          reaches the agent while it applies. Each runtime adapter maps   ║
// ║          its own post-tool payload through payloadToObservation() and    ║
// ║          prints the advisory in its own context envelope. This module    ║
// ║          never writes to stdout or stderr and never throws to a caller   ║
// ║          of observe().                                                   ║
// ╚══════════════════════════════════════════════════════════════════════════╝
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } = require('node:fs');
const crypto = require('node:crypto');
const { join, resolve } = require('node:path');

const { parseJsonFailOpen, readStdin } = require('../../shared/hook-adapter-shared.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const CONCERN = 'retry-loop-stall';
const THRESHOLD = 3;
const STATE_VERSION = 1;
const SESSION_KEY_HEX_LENGTH = 16;
const MAX_TOOL_NAME_LENGTH = 128;

// Anchored to the checkout that holds this file, so a hook started from a
// subfolder or a vendored tree still writes beside its own hooks.
const DEFAULT_STATE_DIR = resolve(__dirname, '..', '..', '..', 'skills', '.state', CONCERN);

// ─────────────────────────────────────────────────────────────────────────────
// 3. PAYLOAD MAPPING
// ─────────────────────────────────────────────────────────────────────────────

function nonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

function nonZeroNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value !== 0;
}

/**
 * Normalize a tool name so one runtime's casing cannot split a streak.
 *
 * @param {unknown} raw - tool name as the runtime reported it
 * @returns {string|null} lowercased name, or null when unusable
 */
function normalizeTool(raw) {
  const name = nonEmptyString(raw);
  if (name === null || name.length > MAX_TOOL_NAME_LENGTH) return null;
  return name.toLowerCase();
}

// Claude Code reports a failed call on its own PostToolUseFailure event and a
// successful one on PostToolUse. A user interrupt is neither a retry nor a fix.
function mapClaude(payload) {
  const event = payload.hook_event_name;
  if (event === 'PostToolUseFailure') {
    if (payload.is_interrupt === true) return null;
    return { sessionId: payload.session_id, tool: payload.tool_name, ok: false };
  }
  if (event === 'PostToolUse') return { sessionId: payload.session_id, tool: payload.tool_name, ok: true };
  return null;
}

// OpenCode, through the repository's v2 bridge: `{ input, output }` as the
// tool.execute.after hook receives them. A tool error carries metadata.error,
// and a shell command that ran but exited non-zero carries metadata.exit.
function mapOpencode(payload) {
  const input = payload.input;
  const metadata = payload.output?.metadata;
  if (!input || typeof input !== 'object') return null;
  const failed = Boolean(metadata && typeof metadata === 'object'
    && (metadata.error !== undefined && metadata.error !== null || nonZeroNumber(metadata.exit)));
  return { sessionId: input.sessionID, tool: input.tool, ok: !failed };
}

// Pi: the tool_result event plus the session id the adapter read from its
// context. isError covers both a tool error and a non-zero shell exit.
function mapPi(payload) {
  const event = payload.event;
  if (!event || typeof event !== 'object' || typeof event.isError !== 'boolean') return null;
  return { sessionId: payload.sessionId, tool: event.toolName, ok: !event.isError };
}

// Vibe: tool_status is `failure` for a tool error, while a shell command that
// exits non-zero still reports `success` with a non-zero returncode. Any other
// status (a skipped or cancelled call) is ignored.
function mapVibe(payload) {
  const status = payload.tool_status;
  let ok;
  if (status === 'failure') ok = false;
  else if (status === 'success') ok = !nonZeroNumber(payload.tool_output?.returncode);
  else return null;
  return { sessionId: payload.session_id, tool: payload.tool_name, ok };
}

const MAPPERS = Object.freeze({
  claude: mapClaude,
  opencode: mapOpencode,
  pi: mapPi,
  vibe: mapVibe,
});

/**
 * Map one runtime's post-tool payload onto the fields the streak needs.
 *
 * @param {string} runtime - claude, opencode, pi or vibe
 * @param {unknown} payload - the payload as the adapter received it
 * @returns {{ sessionId: string, tool: string, ok: boolean }|null} the
 *   observation, or null when the payload names no session, no tool, or no
 *   outcome this concern counts
 */
function payloadToObservation(runtime, payload) {
  const mapper = MAPPERS[runtime];
  if (!mapper || !payload || typeof payload !== 'object') return null;
  const mapped = mapper(payload);
  if (!mapped) return null;
  const sessionId = nonEmptyString(mapped.sessionId);
  const tool = normalizeTool(mapped.tool);
  if (sessionId === null || tool === null) return null;
  return { sessionId, tool, ok: mapped.ok };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. STREAK STATE
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The on-disk name for a session: a digest, so the raw id never reaches disk.
 *
 * @param {string} sessionId - runtime session id
 * @returns {string} 16 hex characters
 */
function sessionKey(sessionId) {
  return crypto.createHash('sha256').update(String(sessionId), 'utf8').digest('hex').slice(0, SESSION_KEY_HEX_LENGTH);
}

function statePath(stateDir, sessionId) {
  return join(stateDir, `${sessionKey(sessionId)}.json`);
}

// A missing or corrupt file starts a fresh count rather than failing the hook.
function readState(file) {
  let raw;
  try {
    raw = readFileSync(file, 'utf8');
  } catch {
    return { version: STATE_VERSION, tools: {} };
  }
  const parsed = parseJsonFailOpen(raw);
  if (!parsed || typeof parsed.tools !== 'object' || parsed.tools === null || Array.isArray(parsed.tools)) {
    return { version: STATE_VERSION, tools: {} };
  }
  const tools = {};
  for (const [name, count] of Object.entries(parsed.tools)) {
    if (Number.isInteger(count) && count > 0) tools[name] = count;
  }
  return { version: STATE_VERSION, tools };
}

// Written through a temporary file and a rename, so a concurrent reader never
// sees half a file.
function writeState(stateDir, file, state, now) {
  mkdirSync(stateDir, { recursive: true });
  const body = `${JSON.stringify({ version: STATE_VERSION, tools: state.tools, updatedAt: new Date(now).toISOString() })}\n`;
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
  try {
    writeFileSync(temp, body, 'utf8');
    renameSync(temp, file);
  } catch (error) {
    try { unlinkSync(temp); } catch { /* the temp file may never have been written */ }
    throw error;
  }
}

/**
 * Apply one observation to its session's streak.
 *
 * A success clears that tool's count, and writes only when there was a count to
 * clear. A failure increments it, and the failure that brings it to exactly the
 * threshold returns the advisory, so a streak advises once and re-arms only
 * after a success.
 *
 * @param {{ sessionId: string, tool: string, ok: boolean }} observation
 * @param {{ stateDir?: string, now?: number }} [options]
 * @returns {{ count: number, advisory: string|null }}
 */
function recordObservation(observation, options = {}) {
  const stateDir = options.stateDir || DEFAULT_STATE_DIR;
  const now = typeof options.now === 'number' ? options.now : Date.now();
  const file = statePath(stateDir, observation.sessionId);
  const state = readState(file);
  const previous = state.tools[observation.tool] || 0;

  if (observation.ok) {
    if (previous === 0) return { count: 0, advisory: null };
    delete state.tools[observation.tool];
    writeState(stateDir, file, state, now);
    return { count: 0, advisory: null };
  }

  const count = previous + 1;
  state.tools[observation.tool] = count;
  writeState(stateDir, file, state, now);
  return { count, advisory: count === THRESHOLD ? renderAdvisory(observation.tool, count) : null };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. ADVISORY
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The one advisory line an adapter prints as context.
 *
 * @param {string} tool - normalized tool name
 * @param {number} count - consecutive failures so far
 * @returns {string}
 */
function renderAdvisory(tool, count) {
  return `[${CONCERN}] The \`${tool}\` tool has failed ${count} times in a row in this session. `
    + 'If these were fixes for the same symptom, AGENTS.md asks you to stop local retries now and escalate: '
    + 'say what you tried, what failed and the two or three options left, instead of trying another variation.';
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. ADAPTER ENTRY
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The whole decision an adapter needs, fail-open: any error answers with no
 * advisory and leaves the state as it was.
 *
 * @param {string} runtime - claude, opencode, pi or vibe
 * @param {unknown} payload - the payload as the adapter received it
 * @param {{ stateDir?: string, now?: number }} [options]
 * @returns {{ advisory: string|null }}
 */
function observe(runtime, payload, options = {}) {
  try {
    const observation = payloadToObservation(runtime, payload);
    if (!observation) return { advisory: null };
    return { advisory: recordObservation(observation, options).advisory };
  } catch {
    return { advisory: null };
  }
}

/**
 * Read and parse a hook payload from stdin, fail-open.
 *
 * @returns {Promise<object|null>} the parsed object, or null when stdin is
 *   empty, unreadable or not a JSON object
 */
async function readPayload() {
  try {
    return parseJsonFailOpen(await readStdin());
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  CONCERN,
  THRESHOLD,
  DEFAULT_STATE_DIR,
  payloadToObservation,
  recordObservation,
  renderAdvisory,
  sessionKey,
  observe,
  readPayload,
};
