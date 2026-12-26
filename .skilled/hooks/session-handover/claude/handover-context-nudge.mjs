// ───────────────────────────────────────────────────────────────────
// MODULE: Claude Session Context Nudge
// ───────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

import { readStdin, parseJsonFailOpen } from '../../shared/hook-adapter-shared.cjs';
import { isHookEnabled, loadConfigFile, configPath } from '../../shared/hook-flags.mjs';
import {
  appendLog,
  dropNestedLoop,
  isEntrypoint,
  payloadEventName,
} from '../lib/relaunch-core.cjs';
import { readClaudeFill, resolveWindow, fillRatio } from '../lib/context-usage.cjs';
import nudge from '../lib/nudge.cjs';
import subagent from '../lib/subagent-handover.cjs';
import withdraw from '../lib/withdraw.cjs';

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const CONCERN = 'session-handover';
// Claude delivers a background task's completion as a prompt, and that completion is what a
// deferred hand-over waits for, so it must never count as the operator carrying on.
const TASK_NOTIFICATION_PATTERN = /^\s*<task-notification>/;
const TASK_ID_PATTERN = /<task-id>([^<\s]+)<\/task-id>/;
const AGENT_TOOLS = Object.freeze(['Agent', 'Task']);

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function done() {
  process.exit(0);
}

// The envelope flushes before exit so a piped stdout cannot truncate it.
function emit(eventName, text) {
  const envelope = { hookSpecificOutput: { hookEventName: eventName, additionalContext: text } };
  process.stdout.write(JSON.stringify(envelope), done);
}

// Logging is best-effort: a state-dir failure must never break the hook.
function logEvent(event, fields) {
  try {
    appendLog(event, fields, process.env);
  } catch {}
}

// Only a prompt the operator typed means the session carries on past its hand-over. A record
// the session just prepared is left alone, but one a Stop deferred or armed is called off: the
// killer signals an armed session after a few quiet seconds, and a new turn running one long
// tool would be ended mid-turn and relaunched onto a note that predates it.
function withdrawOnOperatorPrompt(eventName, prompt, sessionId) {
  const loopId = process.env.SKILLED_LOOP_ID;
  if (eventName !== 'UserPromptSubmit' || !loopId) return false;
  if (typeof prompt !== 'string' || TASK_NOTIFICATION_PATTERN.test(prompt)) return false;
  // The withdrawn session may already have spent its last nudge, so the helper grants one
  // more. The grant is fixed to a fill ratio by the nudge decision that follows on this prompt.
  return withdraw.withdrawOnPrompt({
    loopId,
    sessionId,
    env: process.env,
    log: logEvent,
    withdrawnEvent: 'withdrawn',
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

// The payload names the parent's transcript, so the sub-agent's fill comes from its own log. A
// kind of sub-agent Claude logs elsewhere has no log at that path and is left alone.
function subagentRequest(payload, config) {
  const { agent_id: agentId, session_id: sessionId } = payload;
  if (payload.hook_event_name !== 'PostToolUse' || nudge.sessionIsChild(process.env)) return null;
  const logPath = subagent.claudeAgentLog(payload.transcript_path, agentId);
  if (logPath === null) return null;
  const fill = readClaudeFill(logPath, { sidechain: true });
  if (fill === null) return null;
  const windowTokens = resolveWindow({
    env: process.env,
    cwd: payload.cwd || process.cwd(),
    model: fill.model ?? '',
  });
  if (windowTokens === null && nudge.markWindowUnknown(agentId)) {
    logEvent('subagent-handover-window-unknown', { sessionId, agentId });
  }
  if (!subagent.pastHandoverPoint({
    fillTokens: fill.fillTokens, windowTokens, reserve: subagent.OUTPUT_RESERVE, config,
  })) return null;
  const continuation = subagent.continuationOf(subagent.claudeAgentTask(logPath));
  if (continuation >= subagent.MAX_CONTINUATIONS || !subagent.claimRequest(agentId, { continuation })) return null;
  logEvent('subagent-handover', { sessionId, agentId, continuation, fill: fill.fillTokens });
  return subagent.requestText({ runtime: 'claude', sessionId, agentId });
}

// A foreground sub-agent returns as a tool result and a background one as a prompt. The text
// alone proves nothing, since a sub-agent can quote what it read, so the id has to name a
// sub-agent this hook asked for a note.
function unfinishedResult(payload) {
  const { prompt, tool_response: result } = payload;
  let agentId;
  if (AGENT_TOOLS.includes(payload.tool_name)) {
    if (!subagent.holdsNote(result)) return null;
    agentId = result?.agentId;
  } else {
    if (typeof prompt !== 'string' || !TASK_NOTIFICATION_PATTERN.test(prompt)) return null;
    if (!subagent.holdsNote(prompt)) return null;
    agentId = TASK_ID_PATTERN.exec(prompt)?.[1];
  }
  const request = subagent.requestFor(agentId);
  return request === null ? null : subagent.parentReminder({ agentId, continuation: request.continuation ?? 0 });
}

async function main() {
  // The flags file is read once per run and shared by the enable check and the
  // threshold, so a hook that fires on every tool call does not re-read it.
  const config = loadConfigFile(configPath());
  let enabled = false;
  try {
    enabled = isHookEnabled(CONCERN, process.env, config, { runtime: 'claude' });
  } catch {}
  let trial = false;
  try {
    trial = subagent.subagentsEnabled('claude', config);
  } catch {}
  if (!enabled && !trial) return done();

  const payload = parseJsonFailOpen(await readStdin());
  if (payload === null || typeof payload !== 'object') return done();

  const isSubagent = typeof payload.agent_id === 'string' && payload.agent_id.trim() !== '';
  if (trial && nudge.validSessionId(payload.session_id)) {
    let text = null;
    try {
      // A nested sub-agent's result reaches a parent that is itself a sub-agent.
      text = unfinishedResult(payload) ?? (isSubagent ? subagentRequest(payload, config) : null);
    } catch (error) {
      logEvent('subagent-handover-error', { message: error.message });
    }
    if (text !== null) return emit(payload.hook_event_name, text);
  }

  // A sub-agent reports its parent's session and transcript, so its fill and note are the parent's.
  if (isSubagent || !enabled) return done();

  // A runtime started from this loop session's shell inherits the loop variables, so it
  // must act as a session outside the loop.
  dropNestedLoop(process.env);

  // One registration serves both events, so any named event is answered under its own name.
  const eventName = payloadEventName(payload, { runtime: 'claude' });
  const sessionId = payload.session_id;
  if (!nudge.validSessionId(sessionId)) return done();

  if (nudge.isSeedPrompt(payload.prompt)) {
    const seed = nudge.seedInstructions({ prompt: payload.prompt, sessionId });
    return seed === null ? done() : emit(eventName, seed);
  }

  const withdrawn = withdrawOnOperatorPrompt(eventName, payload.prompt, sessionId);
  // Every quiet exit below still tells the session its hand-over was withdrawn.
  const quiet = () => (withdrawn ? emit(eventName, nudge.WITHDRAWN_NOTICE) : done());

  if (typeof payload.transcript_path !== 'string' || !payload.transcript_path) return quiet();

  let ratio;
  let points;
  try {
    const fill = readClaudeFill(payload.transcript_path);
    if (fill === null) return quiet();
    const windowTokens = resolveWindow({
      env: process.env,
      cwd: payload.cwd || process.cwd(),
      model: fill.model ?? '',
    });
    // A fill measured against a guessed size nudges at the wrong moment, so an unknown window
    // stays quiet. This hook runs on every tool call, so the skip is logged once per session.
    if (windowTokens === null) {
      if (nudge.markWindowUnknown(sessionId)) {
        logEvent('context-nudge-skipped', { reason: 'window-unknown' });
      }
      return quiet();
    }
    points = nudge.handoverPoints({ windowTokens, runtime: 'claude', config });
    ratio = fillRatio(fill.fillTokens, points.window);
  } catch (error) {
    logEvent('context-nudge-error', { stage: 'usage', message: error.message });
    return quiet();
  }

  const decision = nudge.nudgeDecision({
    ratio,
    ...points,
    sessionId,
  });
  // The withdraw prompt answers with the notice alone; its decision only fixes the re-arm floor.
  if (!decision.nudge || withdrawn) return quiet();

  const notePath = nudge.plannedNotePath({ cwd: payload.cwd, sessionId });
  // A hook running beside this one may be delivering the same nudge, so only the hook that
  // holds the session's nudge claim delivers it, after deciding again under that claim.
  let committed;
  try {
    committed = nudge.commitNudge({
      ratio,
      ...points,
      sessionId,
    });
  } catch (error) {
    logEvent('context-nudge-error', { stage: 'state', message: error.message });
    committed = decision;
  }
  if (committed === null) return quiet();
  return emit(eventName, nudge.handoffText({
    notePath,
    sessionId,
    specFolder: nudge.specFolderInput({ payload }),
    runtime: 'claude',
    cliPath: nudge.CLI_COMMAND,
    cwd: payload.cwd || process.cwd(),
    ratio,
  }));
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. ENTRYPOINT
// ─────────────────────────────────────────────────────────────────────────────

if (isEntrypoint(import.meta.url)) main().catch(done);
