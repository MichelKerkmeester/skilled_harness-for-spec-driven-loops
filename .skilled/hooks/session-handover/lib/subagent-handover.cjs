// ───────────────────────────────────────────────────────────────────
// MODULE: Sub-Agent Handover
// ───────────────────────────────────────────────────────────────────
// A sub-agent cannot be relaunched as a process without losing its parent. It ends early with
// a note as its result instead, and the parent starts a fresh sub-agent on that note.
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const path = require('node:path');

const hookFlags = require('../../shared/hook-flags.cjs');
const core = require('./relaunch-core.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// A concern of its own, so it can be on while the main session's hand-over is off.
const CONCERN = 'subagent-handover';
const TOKENS_SETTING = 'SUBAGENT_HANDOVER_TOKENS';
const MARKER = 'Handover note: this sub-agent ran out of context and the task is unfinished.';
const CONTINUES_PATTERN = /\[subagent-handover\] continuation (\d{1,3})\b/;
// A task that never fits one window would otherwise hand over for ever.
const MAX_CONTINUATIONS = 5;
const AGENT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
// The latest point that still left room for a note before the earliest compaction seen.
const DEFAULT_TOKENS = 400000;
const WINDOW_SHARE = 0.85;
// Claude Code and OpenCode compact this far before the end of the window.
const OUTPUT_RESERVE = 32000;
const HEAD_BYTES = 256 * 1024;
// Calls a child may still make after the request, to leave its work in a clean state.
const CLOSING_CALLS = 2;
const HISTORY_SCRIPT = path.join(__dirname, '..', 'bin', 'subagent-history.mjs');

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function setting(name, config, env) {
  return String(env?.[name] ?? '').trim() || String(config?.[name] ?? '').trim();
}

function shellQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

function validAgentId(agentId) {
  return typeof agentId === 'string' && AGENT_ID_PATTERN.test(agentId);
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

/** Whether sub-agent handover is switched on; it is off unless the switch says so. */
function subagentsEnabled(runtime, config = {}, env = process.env) {
  return hookFlags.isHookEnabled(CONCERN, env, config, { runtime });
}

/**
 * Decide whether a sub-agent's fill has reached its handover point.
 *
 * Each handover costs the parent a turn, so the point sits late: most sub-agents finish before
 * it. A smaller window pulls it down, so the request always comes before compaction.
 *
 * @param {{fillTokens: number, windowTokens: number|null, reserve?: number, config?: Object,
 *   env?: NodeJS.ProcessEnv}} input - Measured fill, the window or compaction point, the
 *   part of that window the runtime keeps free and compacts before, settings.
 * @returns {boolean} True at or past the point.
 */
function pastHandoverPoint({ fillTokens, windowTokens, reserve = 0, config = {}, env = process.env }) {
  const configured = Number(setting(TOKENS_SETTING, config, env));
  const point = Number.isFinite(configured) && configured > 0 ? configured : DEFAULT_TOKENS;
  if (windowTokens === null) return fillTokens >= point;
  // A reserve that would swallow a tiny window is left out.
  const usable = windowTokens > reserve * 2 ? windowTokens - reserve : windowTokens;
  return fillTokens >= Math.min(point, usable * WINDOW_SHARE);
}

/** Return which continuation a sub-agent's task text makes it, or 0 for the first sub-agent. */
function continuationOf(taskText) {
  const match = CONTINUES_PATTERN.exec(String(taskText ?? ''));
  return match ? Number(match[1]) : 0;
}

/** Return the log Claude keeps for one sub-agent, or null when the id or path is unusable. */
function claudeAgentLog(transcriptPath, agentId) {
  if (!validAgentId(agentId) || typeof transcriptPath !== 'string') return null;
  if (!transcriptPath.endsWith('.jsonl')) return null;
  const logPath = path.join(transcriptPath.slice(0, -'.jsonl'.length), 'subagents', `agent-${agentId}.jsonl`);
  return fs.existsSync(logPath) ? logPath : null;
}

/** Read the task text a Claude sub-agent started on from the head of its log. */
function claudeAgentTask(logPath) {
  const handle = fs.openSync(logPath, 'r');
  try {
    const buffer = Buffer.alloc(HEAD_BYTES);
    const length = fs.readSync(handle, buffer, 0, HEAD_BYTES, 0);
    for (const line of buffer.toString('utf8', 0, length).split('\n')) {
      let entry;
      try {
        entry = JSON.parse(line);
      } catch {
        continue;
      }
      if (entry?.type !== 'user') continue;
      const content = entry.message?.content;
      if (typeof content === 'string') return content;
      return Array.isArray(content) ? content.map((part) => part?.text ?? '').join('\n') : '';
    }
    return '';
  } finally {
    fs.closeSync(handle);
  }
}

function requestPath(agentId, env) {
  return path.join(core.ensureStateDir(env), `subagent-${agentId}.asked`);
}

/**
 * Claim the one handover request a sub-agent gets; parallel tool calls run parallel hooks.
 *
 * @param {string} agentId - The sub-agent's id.
 * @param {{continuation?: number|null, parent?: string, log?: string}} details - What the parent's
 *   hook needs later. A null continuation means the task text could not be read.
 * @param {NodeJS.ProcessEnv} [env=process.env] - Runtime environment.
 * @returns {boolean} True for the one caller that may deliver the request.
 */
function claimRequest(agentId, details = {}, env = process.env) {
  if (!validAgentId(agentId)) return false;
  return createOnce(requestPath(agentId, env), JSON.stringify(details));
}

function createOnce(filePath, text) {
  try {
    fs.writeFileSync(filePath, text, { flag: 'wx', mode: 0o600 });
    return true;
  } catch (error) {
    if (error.code === 'EEXIST') return false;
    throw error;
  }
}

/** Return what was stored for a sub-agent this hook asked for a note, or null. */
function requestFor(agentId, env = process.env) {
  if (!validAgentId(agentId)) return null;
  try {
    return JSON.parse(fs.readFileSync(requestPath(agentId, env), 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Return the parent's instruction for the first asked sub-agent whose note it has not acted on.
 *
 * @param {{parent: string, reportOf: Function, env?: NodeJS.ProcessEnv}} input - The parent's
 *   session id and a reader that returns a finished sub-agent's report or null.
 * @returns {string|null} The instruction, given once per sub-agent, or null.
 */
function nextReminder({ parent, reportOf, env = process.env }) {
  const directory = core.ensureStateDir(env);
  for (const name of fs.readdirSync(directory)) {
    const agentId = /^subagent-(.+)\.asked$/.exec(name)?.[1];
    if (!agentId || fs.existsSync(path.join(directory, `subagent-${agentId}.told`))) continue;
    const request = requestFor(agentId, env);
    if (request?.parent !== parent) continue;
    const report = reportOf({ agentId, ...request });
    if (typeof report !== 'string' || !holdsNote(report)) continue;
    if (!createOnce(path.join(directory, `subagent-${agentId}.told`), '')) continue;
    return parentReminder({ agentId, continuation: request.continuation ?? continuationOf(report) });
  }
  return null;
}

/** Find the rollout Codex keeps for one sub-agent, beside the parent's or in today's folder. */
function codexAgentLog(transcriptPath, agentId, now = new Date()) {
  if (!validAgentId(agentId) || typeof transcriptPath !== 'string' || !transcriptPath) return null;
  const suffix = `-${agentId}.jsonl`;
  if (transcriptPath.endsWith(suffix)) return transcriptPath;
  const parentFolder = path.dirname(transcriptPath);
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0'));
  for (const folder of [parentFolder, path.join(parentFolder, '..', '..', '..', ...day)]) {
    try {
      const name = fs.readdirSync(folder).find((entry) => entry.endsWith(suffix));
      if (name) return path.join(folder, name);
    } catch {}
  }
  return null;
}

/** Return the last message of a finished Codex sub-agent, or null while it still runs. */
function codexAgentReport(logPath) {
  try {
    const lines = fs.readFileSync(logPath, 'utf8').trimEnd().split('\n');
    for (let index = lines.length - 1; index >= 0; index -= 1) {
      if (!lines[index].includes('"task_complete"')) continue;
      const { payload } = JSON.parse(lines[index]);
      if (payload?.type === 'task_complete') return payload.last_agent_message ?? null;
    }
  } catch {}
  return null;
}

/** Return the shell command that reads an earlier sub-agent's redacted turns. */
function historyCommand({ runtime, sessionId, agentId, transcript }) {
  const parts = ['node', shellQuote(HISTORY_SCRIPT), '--runtime', runtime, '--session', shellQuote(sessionId)];
  if (agentId) parts.push('--agent', shellQuote(agentId));
  if (transcript) parts.push('--transcript', shellQuote(transcript));
  return parts.join(' ');
}

/**
 * Build the request a nearly full sub-agent receives.
 *
 * The note holds facts only. A runtime rightly tells a parent not to obey its sub-agent's
 * report, so what the parent should do next comes from the hook and never from the note.
 *
 * @param {{runtime: string, sessionId: string, agentId?: string, transcript?: string,
 *   countInNote?: boolean}} input - Runtime, where this sub-agent's history is stored, and whether
 *   the note must carry the continuation count because the hook cannot read the task text.
 * @returns {string} The instructions, with the exact shape of the note.
 */
function requestText({ runtime, sessionId, agentId, transcript, countInNote = false }) {
  return [
    '[subagent-handover] Your context window is nearly full, so a fresh sub-agent will finish this',
    'task. This takes priority over finishing the task yourself. Start no new part of the work and',
    'end your turn now. Only when every part is already done, give your normal final answer.',
    'Otherwise your final message is this note, with nothing before or after it:',
    '',
    MARKER,
    ...(countInNote ? ['<the "[subagent-handover] continuation" line of your own task, only if it has one>'] : []),
    '## Done',
    '<results so far, with every exact value the final answer needs>',
    '## Remaining',
    '<what is left, in order>',
    '## State',
    '<files changed, working directory, running processes, or none>',
    '## Lookup',
    'The turns of this sub-agent can be searched with:',
    `${historyCommand({ runtime, sessionId, agentId, transcript })} --search '<words>'`,
    '',
    'Keep the first line and the lookup command unchanged. Copy any earlier lookup command from your',
    'own task under yours. Never write passwords or keys in the note.',
  ].join('\n');
}

/**
 * Whether a sub-agent's report is a handover note.
 *
 * @param {string|{content?: string|Array<{text?: string}>}} report - The report text, or Claude's
 *   tool result, of which only the content counts: it also repeats the prompt, and a
 *   continuation's prompt holds the note of the sub-agent before it.
 * @returns {boolean} True when the note's first line stands on a line of its own.
 */
function holdsNote(report) {
  const content = typeof report === 'string' ? report : report?.content;
  const text = Array.isArray(content) ? content.map((part) => part?.text ?? '').join('\n') : content;
  if (typeof text !== 'string') return false;
  return text.split('\n').some((line) => line.replace(/^.*<result>|<\/result>.*$/g, '').trim() === MARKER);
}

/** Return the instruction a parent gets when a sub-agent this hook asked returned its note. */
function parentReminder({ agentId, continuation }) {
  if (continuation >= MAX_CONTINUATIONS) {
    return `[subagent-handover] Sub-agent ${agentId} returned a handover note, and this task has already been `
      + 'continued as often as the hook allows. Do not start another sub-agent for it. Finish what remains '
      + 'yourself in smaller steps, or tell the operator plainly what is done and what is not.';
  }
  return `[subagent-handover] Sub-agent ${agentId} was asked by the session handover hook to stop because its `
    + 'context was nearly full, and it returned a handover note, not a result. The operator switched this '
    + 'on. Start one new sub-agent of the same type now, in the same working directory. Its prompt is the '
    + `original task word for word, then the line "[subagent-handover] continuation ${continuation + 1}", then `
    + '"You continue the work of an earlier sub-agent. Do not repeat what is done. Search its turns with the '
    + 'lookup command when a detail is missing.", then the note. Do not finish the work yourself and do not '
    + 'report the task as done before the new sub-agent returns.';
}

/** Return why a child past its closing calls may not start another tool. */
function closingReason() {
  return '[subagent-handover] Your context is nearly full and a fresh sub-agent takes over. No more tool '
    + 'calls are accepted. End your turn now with the handover note the '
    + '[subagent-handover] request describes.';
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  OUTPUT_RESERVE,
  MARKER,
  MAX_CONTINUATIONS,
  CLOSING_CALLS,
  subagentsEnabled,
  pastHandoverPoint,
  continuationOf,
  validAgentId,
  claudeAgentLog,
  claudeAgentTask,
  claimRequest,
  requestFor,
  nextReminder,
  codexAgentLog,
  codexAgentReport,
  requestText,
  holdsNote,
  parentReminder,
  closingReason,
};
