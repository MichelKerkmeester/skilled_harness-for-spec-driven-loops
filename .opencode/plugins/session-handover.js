// ───────────────────────────────────────────────────────────────────
// MODULE: Session Handover OpenCode Plugin
// ───────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

import { createRequire } from 'node:module';
import { definePlugin } from './lib/v2-bridge.js';

const require = createRequire(import.meta.url);
const childProcess = require('node:child_process');
const fs = require('node:fs');
const core = require('../hooks/session-handover/lib/relaunch-core.cjs');
const contextUsage = require('../hooks/session-handover/lib/context-usage.cjs');
const nudge = require('../hooks/session-handover/lib/nudge.cjs');
const subagent = require('../hooks/session-handover/lib/subagent-handover.cjs');
const withdraw = require('../hooks/session-handover/lib/withdraw.cjs');
const hookFlags = require('../hooks/shared/hook-flags.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS AND HELPERS
// ─────────────────────────────────────────────────────────────────────────────

const CONCERN = 'session-handover';
const QUESTION_TOOL = 'question';
const MAX_SESSIONS = 1_000;
const KILLER_PATH = require.resolve('../hooks/session-handover/lib/killer.cjs');
// Both the nudge and the seed read a note through the core's one classification:
// a note that is missing or cannot be parsed proves nothing was written or claimed.
const NOTE_NOT_WRITTEN = new Set(['missing', 'invalid']);

// message.part.updated fires for every streamed part, so a flags read per event
// would parse the same file many times per turn. A stat is enough to notice the
// edit that changes the answer, and a missing file is a stable answer too.
// The cache rereads the file whenever mtime, ctime, size or inode changes. A
// rewrite that changes none of them within the filesystem's timestamp resolution
// is served stale until the next change.
let flagsCache = null;

function flagsConfig() {
  const configPath = hookFlags.configPath();
  let stat = null;
  try {
    stat = fs.statSync(configPath);
  } catch {}
  const mtimeMs = stat ? stat.mtimeMs : null;
  const ctimeMs = stat ? stat.ctimeMs : null;
  const size = stat ? stat.size : null;
  const ino = stat ? stat.ino : null;
  if (
    flagsCache
    && flagsCache.path === configPath
    && flagsCache.mtimeMs === mtimeMs
    && flagsCache.ctimeMs === ctimeMs
    && flagsCache.size === size
    && flagsCache.ino === ino
  ) return flagsCache.config;

  const config = hookFlags.loadConfigFile(configPath);
  flagsCache = { path: configPath, mtimeMs, ctimeMs, size, ino, config };
  return config;
}

function positiveNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function sessionIdOf(input) {
  const value = input?.sessionID;
  return nudge.validSessionId(value) ? value : null;
}

function resolveWindow(modelWindow) {
  return positiveNumber(process.env.SESSION_HANDOVER_WINDOW_TOKENS)
    ?? positiveNumber(modelWindow);
}

// A model busy with a long turn passes over a changed system prompt, and the change makes the
// host read the whole prompt again uncached. A message in the running turn avoids both. False
// means the host cannot send one, so the caller falls back to the system prompt.
async function steerText(input, sessionID, text) {
  if (typeof input?.steerSession !== 'function') return false;
  try {
    await input.steerSession({ text, description: 'session handover request' });
    return true;
  } catch (error) {
    logEvent('context-nudge-error', { stage: 'steer', sessionId: sessionID, message: error?.message });
    return false;
  }
}

// OpenCode 1 puts the limits on the model it passes, OpenCode 2 only answers when asked. Every
// model request asks, so a failing answer is logged once per session.
async function requestWindow(input, sessionID) {
  let modelWindow = input?.model?.limit?.context ?? null;
  if (modelWindow === null && typeof input?.readModelWindow === 'function') {
    try {
      modelWindow = await input.readModelWindow();
    } catch (error) {
      if (nudge.markWindowUnknown(sessionID)) {
        logEvent('context-nudge-error', { stage: 'window', sessionId: sessionID, message: error?.message });
      }
    }
  }
  return resolveWindow(modelWindow);
}

function validLoopId(loopId) {
  if (!loopId) return null;
  try {
    core.relaunchFilePath(loopId, process.env);
    return loopId;
  } catch {
    return null;
  }
}

// A record this session already owns suppresses the nudge: pending always, and
// armed until it goes stale, because a stale record's killer died before firing
// and can never relaunch. The nudge module answers that same question for every
// runtime, so the age limit keeps one reader instead of two that can disagree.
function shouldPushActiveNudge(activeNudge, sessionID) {
  if (!activeNudge) return false;
  // A session at its hop cap cannot relaunch, so even a held nudge is spent.
  if (nudge.hopLimitReached(process.env)) return false;
  // The shared decision never queues a nudge outside the loop, so this branch is a loop
  // id that cannot name a record: a readable note is then the only proof this session
  // already wrote its handoff; a missing or broken one is not.
  if (!validLoopId(process.env.SKILLED_LOOP_ID)) {
    return NOTE_NOT_WRITTEN.has(core.noteState(activeNudge.notePath));
  }
  return !nudge.handoffPending({ sessionId: sessionID, env: process.env });
}

// A claimed note already ran the claim steps, so repeating the full seed text asks
// for work the note records as done. The completion step is the one still owed.
function claimedReminder(seed) {
  const complete = nudge.completeCommandFor(seed.notePath, nudge.CLI_COMMAND);
  return `[${CONCERN}] This session claimed handoff note ${seed.notePath}. `
    + `When the remaining work is done, run \`${complete}\` to close the note.`;
}

// The note's own frontmatter names the spec folder a claim of it should resume into, and
// its date, so the session can check git for work done since.
function noteFields(notePath) {
  try {
    const { frontmatter } = core.parseHandoff(fs.readFileSync(notePath, 'utf8'));
    return {
      specFolder: typeof frontmatter.spec_folder === 'string' ? frontmatter.spec_folder : '',
      createdAt: typeof frontmatter.created_at === 'string' ? frontmatter.created_at : '',
    };
  } catch {
    return { specFolder: '', createdAt: '' };
  }
}

function makeState() {
  return {
    contextWindow: null,
    lastAssistantMessageId: null,
    latestUserMessageId: null,
    nudgeLevel: 0,
    activeNudge: null,
    pendingNudge: null,
    activeSeed: null,
    pendingUsage: null,
  };
}

function stateFor(sessionStates, sessionID) {
  let state = sessionStates.get(sessionID);
  if (state) {
    sessionStates.delete(sessionID);
    sessionStates.set(sessionID, state);
    return state;
  }

  if (sessionStates.size >= MAX_SESSIONS) {
    sessionStates.delete(sessionStates.keys().next().value);
  }
  state = makeState();
  sessionStates.set(sessionID, state);
  return state;
}

// A step's usage reaches the plugin from its event or from the stored messages, so both go
// through one dedup: whichever path sees a step first records it, and the other drops it.
// Returns the session's state, or null when there is neither state nor usage to start one.
function applyStoredUsage(sessionStates, sessionID, latestUsage) {
  const hasLatestUsage = Boolean(
    latestUsage
    && typeof latestUsage.messageId === 'string'
    && latestUsage.tokens
    && typeof latestUsage.tokens === 'object',
  );
  let state = sessionStates.get(sessionID);
  if (!state && !hasLatestUsage) return null;
  if (!state) state = stateFor(sessionStates, sessionID);
  if (hasLatestUsage && state.lastAssistantMessageId !== latestUsage.messageId) {
    state.lastAssistantMessageId = latestUsage.messageId;
    if (!state.pendingNudge) {
      state.pendingUsage = {
        fillTokens: contextUsage.fillFromOpenCodeTokens(latestUsage.tokens),
      };
    }
  }
  return state;
}

function trackChildSession(sessionStates, childSessions, sessionID, parentID) {
  if (!childSessions.has(sessionID) && childSessions.size >= MAX_SESSIONS) {
    childSessions.delete(childSessions.keys().next().value);
  }
  const tracked = childSessions.get(sessionID);
  childSessions.set(sessionID, {
    ...tracked,
    parentID,
    busy: tracked?.parentID === parentID ? tracked.busy : true,
  });
  sessionStates.delete(sessionID);
}

function subagentsOn() {
  try {
    return subagent.subagentsEnabled('opencode', flagsConfig());
  } catch {
    return false;
  }
}

// A child session has its own id and usage, so its fill needs no log. The system prompt is
// rebuilt for every request, so a request that stands there is repeated until the child ends.
async function childHandoverRequest(child, input, sessionID) {
  const config = flagsConfig();
  if (!subagentsOn() || nudge.sessionIsChild(process.env)) return null;
  if (child.request) {
    // This is the first request that can hold the steered message, so the closing calls start here.
    child.closingCalls ??= 0;
    return child.isSteered ? null : child.request;
  }
  const continuation = child.continuation ?? 0;
  if (continuation >= subagent.MAX_CONTINUATIONS) return null;
  const usage = typeof input?.readLatestUsage === 'function' ? await input.readLatestUsage() : null;
  if (!usage?.tokens) return null;
  const fillTokens = contextUsage.fillFromOpenCodeTokens(usage.tokens);
  const windowTokens = await requestWindow(input, sessionID);
  if (windowTokens === null && nudge.markWindowUnknown(sessionID)) {
    logEvent('subagent-handover-window-unknown', { sessionId: sessionID });
  }
  if (!subagent.pastHandoverPoint({
    fillTokens, windowTokens, reserve: subagent.OUTPUT_RESERVE, config,
  })) return null;
  child.request = subagent.requestText({ runtime: 'opencode', sessionId: sessionID });
  // The step under way was planned before the child could read a message, so nothing counts yet.
  child.closingCalls = null;
  try {
    core.appendLog('subagent-handover', { sessionId: sessionID, continuation, fill: fillTokens });
  } catch {}
  child.isSteered = await steerText(input, sessionID, child.request);
  if (child.isSteered) return null;
  child.closingCalls = 0;
  return child.request;
}

// A new child answers one waiting note. Which one shows only when its task arrives, so the oldest
// is taken at the start and given back when the task names another or continues none.
function takeOldestNote(unfinishedChildren, parentID, child) {
  const notes = unfinishedChildren.get(parentID);
  if (!notes) return;
  const [childID, note] = notes.entries().next().value;
  notes.delete(childID);
  child.takenNote = { childID, note };
  if (notes.size === 0) unfinishedChildren.delete(parentID);
}

function settleTakenNote(unfinishedChildren, child, taskText) {
  const { takenNote } = child;
  child.takenNote = undefined;
  if (!takenNote || taskText.includes(takenNote.childID)) return;
  const others = unfinishedChildren.get(child.parentID) ?? new Map();
  const namedID = [...others.keys()].find((childID) => taskText.includes(childID));
  if (!namedID && child.continuation > 0) return;
  others.delete(namedID);
  // Back at the front, because it has waited longest.
  unfinishedChildren.set(child.parentID, new Map([[takenNote.childID, takenNote.note], ...others]));
}

// Only a busy child of this session can still need the runtime the parent would end, so
// the busy flag gates the arm and lets the child that finishes last run the deferral.
function hasBusyChild(childSessions, parentID) {
  for (const child of childSessions.values()) {
    if (child.parentID === parentID && child.busy) return true;
  }
  return false;
}

function queueNudge(state, sessionID, fillTokens, windowTokens, directory) {
  if (state.pendingNudge) {
    state.pendingUsage = null;
    return;
  }

  const points = nudge.handoverPoints({ windowTokens, runtime: 'opencode', config: flagsConfig() });
  const ratio = contextUsage.fillRatio(fillTokens, points.window);
  state.pendingUsage = null;
  if (ratio < points.threshold) return;

  const persistedLevel = nudge.readState(sessionID, process.env);
  // A restarted plugin host has lost the nudge it held, so a spent level is shown again.
  const decision = nudge.nudgeDecision({
    ratio,
    ...points,
    sessionId: sessionID,
    env: process.env,
    level: Math.max(persistedLevel, state.nudgeLevel),
    resume: !state.activeNudge && persistedLevel >= 1,
  });
  if (!decision.nudge) return;

  // Reusing the note this session already has open is the shared planner's job.
  const notePath = state.activeNudge?.notePath
    ?? nudge.plannedNotePath({ cwd: directory, sessionId: sessionID });
  const nextNudge = {
    level: decision.level,
    notePath,
    text: nudge.handoffText({
      notePath,
      sessionId: sessionID,
      specFolder: nudge.specFolderInput({ env: process.env }),
      runtime: 'opencode',
      cliPath: nudge.CLI_COMMAND,
      cwd: directory || process.cwd(),
      ratio,
    }),
  };
  state.activeNudge = nextNudge;
  state.pendingNudge = nextNudge;
}

// Logging is best-effort: a state-dir failure must never break the plugin host.
function logEvent(event, fields) {
  try {
    core.appendLog(event, fields, process.env);
  } catch {}
}

function logSpawnError(loopId, error) {
  logEvent('session-idle-arm-error', {
    stage: 'spawn',
    loopId,
    message: error?.message || 'killer spawn failed',
  });
}

// An idle that cannot arm this session's pending record marks it, so the next user message
// withdraws it. Left unmarked, the record would wait for a later idle and relaunch from a note
// that predates the work done since.
function markParked(loopId, error) {
  logEvent('session-idle-arm-error', {
    stage: 'arm',
    loopId,
    message: error?.message || 'arm failed',
  });
  try {
    core.markDeferred({ loopId, env: process.env });
  } catch (deferError) {
    logEvent('session-idle-arm-error', {
      stage: 'defer',
      loopId,
      message: deferError?.message || 'defer failed',
    });
  }
}

// OpenCode 2 loads plugins in a server process its TUI starts, so signalling the plugin's
// own pid ends that server and leaves the TUI the loop waits on still running. The loop's
// direct child is the runtime the loop started on every version. A host the walk cannot
// place below the loop keeps its own pid, which the killer then refuses.
function killerTargetPid(loopId) {
  try {
    return core.findLoopChildPid(loopId, { pid: process.pid }) ?? process.pid;
  } catch {
    return process.pid;
  }
}

function spawnKiller(loopId) {
  const command = process.versions.bun ? 'node' : process.execPath;
  try {
    const child = childProcess.spawn(
      command,
      [KILLER_PATH, '--loop-id', loopId, '--target-pid', String(killerTargetPid(loopId))],
      { detached: true, stdio: 'ignore' },
    );
    if (typeof child?.on === 'function') {
      child.on('error', (error) => logSpawnError(loopId, error));
    }
    if (typeof child?.unref === 'function') child.unref();
  } catch (error) {
    logSpawnError(loopId, error);
  }
}

// A hand-off record is already gone when its receiver starts, so the launch name reaches
// this session only through the environment the wrapper exports. The event path must not
// wait on the server, and a failed title may never stop the seed, so every error is caught.
function titleSeedSession(client, sessionID) {
  const title = process.env.SKILLED_LOOP_NAME;
  if (!title) return;
  if (typeof client?.session?.update !== 'function') return;
  try {
    Promise.resolve(client.session.update({
      path: { id: sessionID },
      body: { title },
    })).catch(() => {});
  } catch {}
}

// The killer runs without a transcript, so it never sees the operator's next turn arrive;
// the arm is withdrawn here, before its fixed idle wait ends and it signals a relaunch. A
// record an idle could not arm is withdrawn here too, rather than armed by a later idle.
// Returns whether an arm was withdrawn, so the caller can drop what the hand-over made stale.
function withdrawArmForUserMessage(loopId, sessionID) {
  return withdraw.withdrawOnPrompt({
    loopId,
    sessionId: sessionID,
    env: process.env,
    log: logEvent,
    withdrawnEvent: 'arm-cancelled',
  });
}

// What a compaction tells the session about its open note. A note whose hand-over was
// withdrawn predates the work done since, so it is background to read, never a claim.
function compactionSeed(sessionID, notePath) {
  if (nudge.handoffWithdrawn({ sessionId: sessionID, notePath, env: process.env })) {
    logEvent('compact-pointer-stale-note', { sessionId: sessionID, note: notePath });
    return { notePath, withdrawn: true, text: nudge.staleNoteText({ notePath }) };
  }
  logEvent('compact-pointer', { sessionId: sessionID, note: notePath });
  const { specFolder, createdAt } = noteFields(notePath);
  return {
    notePath,
    withdrawn: false,
    text: nudge.seedText({
      notePath,
      specFolder,
      sessionId: sessionID,
      cliPath: nudge.CLI_COMMAND,
      afterCompaction: true,
      createdAt,
    }),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. PLUGIN FACTORY
// ─────────────────────────────────────────────────────────────────────────────

function sessionHandoverPlugin(ctx = {}) {
  const sessionStates = new Map();
  // A sub-agent runs as a child session with its own id and its own fill, so its nudge,
  // seed or idle would hand off or end the parent's runtime.
  const childSessions = new Map();
  // A child can outlive the parent's idle, and a child event is the only later trigger
  // the parent gets, so a deferred arm waits here for the child that finishes last.
  const deferredArms = new Set();
  // Parent id -> the children that returned a note, each until the parent starts a child for it.
  const unfinishedChildren = new Map();

  // A runtime started from inside another loop's process inherits that loop's variables, so a
  // nested run would arm and relaunch a runtime that is not its own.
  try {
    core.dropNestedLoop(process.env, { hostPid: process.pid });
  } catch {}

  function isEnabled() {
    try {
      return hookFlags.isHookEnabled(CONCERN, process.env, flagsConfig(), { runtime: 'opencode' });
    } catch {
      return false;
    }
  }

  function armOnIdle(sessionID) {
    const loopId = process.env.SKILLED_LOOP_ID;
    if (!loopId) return;
    const record = core.readRelaunchFile(loopId, process.env);
    const verdict = core.armableRecord(record, {
      loopId,
      sessionId: sessionID,
      runtime: 'opencode',
      env: process.env,
    });
    if (!verdict.armable) return;

    if (hasBusyChild(childSessions, sessionID)) {
      deferredArms.add(sessionID);
      return;
    }

    const directory = typeof ctx.directory === 'string'
      ? ctx.directory
      : process.cwd();
    let armed;
    try {
      armed = core.arm({ loopId, cwd: directory, env: process.env });
    } catch (error) {
      markParked(loopId, error);
      return;
    }
    if (armed?.status !== 'armed') return;
    spawnKiller(loopId);
  }

  return {
    async event(payload) {
      try {
        const enabled = isEnabled();
        if (!enabled && !subagentsOn()) return;
        const event = payload?.event;
        const properties = event?.properties;
        if (event?.type === 'session.created' || event?.type === 'session.updated') {
          const info = properties?.info;
          const topParentID = properties?.parentID;
          const infoParentID = info?.parentID;
          const parentID = typeof topParentID === 'string' && topParentID
            ? topParentID
            : (typeof infoParentID === 'string' ? infoParentID : null);
          const childID = nudge.validSessionId(info?.id)
            ? info.id
            : (nudge.validSessionId(properties?.sessionID) ? properties.sessionID : null);
          if (parentID && childID) {
            const isNewChild = !childSessions.has(childID);
            trackChildSession(sessionStates, childSessions, childID, parentID);
            if (isNewChild) takeOldestNote(unfinishedChildren, parentID, childSessions.get(childID));
            return;
          }
        }

        const sessionID = properties?.sessionID;
        if (!nudge.validSessionId(sessionID)) return;
        if (childSessions.has(sessionID)) {
          const child = childSessions.get(sessionID);
          // The first text part is the task the child started on, which says whether it already
          // continues an earlier child.
          const part = event.type === 'message.part.updated' ? properties.part : null;
          if (part?.type === 'text' && child.continuation === undefined) {
            child.continuation = subagent.continuationOf(part.text);
            settleTakenNote(unfinishedChildren, child, part.text);
          }
          // Only a child that was asked can hand over, so text it merely quotes changes nothing.
          if (part?.type === 'text' && child.request && subagent.holdsNote(part.text)) {
            const notes = unfinishedChildren.get(child.parentID) ?? new Map();
            notes.set(sessionID, { agentId: sessionID, continuation: child.continuation ?? 0 });
            unfinishedChildren.set(child.parentID, notes);
          }
          // Compaction can summarise the message away, so from here the system prompt repeats it.
          if (event.type === 'session.compacted' && child.request) {
            child.isSteered = false;
            child.closingCalls = 0;
          }
          // A tracked child is working until it reports an end, so any other event keeps
          // the parent's runtime needed. Idle and deletion are the ends the bridge sends.
          if (event.type === 'session.idle' || event.type === 'session.deleted') {
            child.busy = false;
            const parentID = child.parentID;
            if (event.type === 'session.deleted') childSessions.delete(sessionID);
            if (deferredArms.has(parentID) && !hasBusyChild(childSessions, parentID)) {
              deferredArms.delete(parentID);
              armOnIdle(parentID);
            }
          } else {
            child.busy = true;
          }
          return;
        }
        if (!enabled) return;

        if (event.type === 'message.updated') {
          const info = properties.info;
          if (!info || typeof info !== 'object') return;

          if (info.role === 'user' && typeof info.id === 'string') {
            const state = stateFor(sessionStates, sessionID);
            const isNewUserMessage = state.latestUserMessageId !== info.id;
            if (
              isNewUserMessage
              && state.activeSeed?.messageID !== null
              && info.id !== state.activeSeed?.messageID
            ) state.activeSeed = null;
            if (
              isNewUserMessage
              && process.env.SKILLED_LOOP_ID
              && withdrawArmForUserMessage(process.env.SKILLED_LOOP_ID, sessionID)
            ) {
              // The nudge that asked for the withdrawn hand-over is spent with it. Held on, it
              // would be shown again at the next turn, ahead of the one nudge the session was
              // granted for a step above its fill.
              state.activeNudge = null;
              state.pendingNudge = null;
              // The model asked for the hand-over and would otherwise still expect to end.
              state.withdrawnNotice = true;
            } else if (isNewUserMessage) {
              state.withdrawnNotice = false;
            }
            state.latestUserMessageId = info.id;
            return;
          }

          if (info.role !== 'assistant') return;
          const completedAt = positiveNumber(info.time?.completed);
          if (completedAt === null) return;

          const state = stateFor(sessionStates, sessionID);
          if (
            typeof info.id === 'string'
            && state.lastAssistantMessageId === info.id
          ) return;
          state.lastAssistantMessageId = info.id || null;
          if (state.pendingNudge) return;

          const fillTokens = contextUsage.fillFromOpenCodeTokens(info.tokens);
          state.pendingUsage = { fillTokens };
          const windowTokens = resolveWindow(state.contextWindow);
          if (windowTokens !== null) {
            queueNudge(
              state,
              sessionID,
              fillTokens,
              windowTokens,
              ctx.directory,
            );
          }
          return;
        }

        if (event.type === 'message.part.updated') {
          const state = sessionStates.get(sessionID);
          const part = properties.part;
          if (
            !state
            || part?.type !== 'text'
            || typeof part.text !== 'string'
            || part.messageID !== state.latestUserMessageId
          ) return;

          const seedText = nudge.seedInstructions({ prompt: part.text, sessionId: sessionID });
          if (seedText !== null) {
            if (state.activeSeed?.messageID !== part.messageID) {
              titleSeedSession(ctx.client, sessionID);
            }
            state.activeSeed = {
              messageID: part.messageID,
              notePath: nudge.notePathFromSeed(part.text),
              text: seedText,
            };
          }
          return;
        }

        if (event.type === 'session.idle') {
          armOnIdle(sessionID);
          return;
        }

        if (event.type === 'session.compacted') {
          // A compacted session keeps its id but loses the detail its open note holds, and the
          // freed context makes the spent nudge level stale; the nudge the plugin still holds
          // goes with it, since its text quotes the fill the compaction freed. A note a prepared
          // hop already owns is left for that hop to claim.
          try {
            nudge.writeState(sessionID, 0, process.env);
          } catch {}
          const state = sessionStates.get(sessionID);
          if (state) {
            state.nudgeLevel = 0;
            state.activeNudge = null;
            state.pendingNudge = null;
            state.pendingUsage = null;
            // The compaction's own text about a withdrawn note replaces the notice.
            state.withdrawnNotice = false;
          }
          if (nudge.handoffPending({ sessionId: sessionID, env: process.env })) return;

          const notePath = nudge.openNotePathFor({
            repoRoot: nudge.resolveRepoRoot(),
            sessionId: sessionID,
          });
          if (notePath === null) return;

          const seed = compactionSeed(sessionID, notePath);
          stateFor(sessionStates, sessionID).activeSeed = { messageID: null, ...seed };
        }
      } catch {
        return undefined;
      }
    },

    async 'experimental.chat.system.transform'(input, output) {
      try {
        const enabled = isEnabled();
        if ((!enabled && !subagentsOn()) || !output || typeof output !== 'object') return;
        output.system = Array.isArray(output.system) ? output.system : [];

        const sessionID = sessionIdOf(input);
        if (!sessionID) return;
        if (childSessions.has(sessionID)) {
          const request = await childHandoverRequest(childSessions.get(sessionID), input, sessionID);
          if (request !== null) output.system.push(request);
        }
        // A child can be a parent too, so its own unfinished children are looked up as well.
        for (const note of unfinishedChildren.get(sessionID)?.values() ?? []) {
          output.system.push(subagent.parentReminder(note));
        }
        if (childSessions.has(sessionID) || !enabled) return;
        const windowTokens = await requestWindow(input, sessionID);
        // A step's usage event can arrive after this request is built, so the stored usage is
        // read here. State is read after the await, since the event may have landed while the
        // read was in flight.
        const latestUsage = typeof input?.readLatestUsage === 'function'
          ? await input.readLatestUsage()
          : null;
        const state = applyStoredUsage(sessionStates, sessionID, latestUsage);
        if (!state) return;

        if (windowTokens !== null) state.contextWindow = windowTokens;
        else if (state.pendingUsage && nudge.markWindowUnknown(sessionID)) {
          logEvent('context-nudge-skipped', { reason: 'window-unknown', sessionId: sessionID });
        }
        if (state.pendingUsage && windowTokens !== null && !state.pendingNudge) {
          queueNudge(
            state,
            sessionID,
            state.pendingUsage.fillTokens,
            windowTokens,
            ctx.directory,
          );
        }

        // A turn rebuilds the system prompt for every model request, and an auxiliary
        // request may consume the first one, so the claim instructions stay in place
        // until the note leaves the open state; a note not yet readable keeps them too.
        if (state.activeSeed) {
          const seed = state.activeSeed;
          const status = core.noteState(seed.notePath);
          // The stale-note text lasts only while the withdrawal does: once the session updates
          // the note or prepares again, it no longer describes the note.
          if (
            seed.withdrawn
            && !nudge.handoffWithdrawn({
              sessionId: sessionID,
              notePath: seed.notePath,
              env: process.env,
            })
          ) {
            state.activeSeed = null;
          } else if (status === 'open' || NOTE_NOT_WRITTEN.has(status)) {
            if (!output.system.includes(seed.text)) output.system.push(seed.text);
          } else if (status === 'claimed') {
            const reminder = claimedReminder(seed);
            if (!output.system.includes(reminder)) output.system.push(reminder);
          } else {
            state.activeSeed = null;
          }
        }
        // Every request of the withdrawing turn rebuilds this prompt, so the notice stays until
        // the next operator prompt, as the seed does until its note is claimed.
        if (state.withdrawnNotice && !output.system.includes(nudge.WITHDRAWN_NOTICE)) {
          output.system.push(nudge.WITHDRAWN_NOTICE);
        }
        const activeNudge = state.activeNudge;
        let shouldPushNudge = shouldPushActiveNudge(activeNudge, sessionID) && !activeNudge.isSteered;
        // A continuation is a message already, so its nudge stays in the system prompt. So does one
        // the host refused to send, because taking it out again would cost another uncached read.
        if (shouldPushNudge && activeNudge.isSteered === undefined && state.continuedNudge !== activeNudge) {
          activeNudge.isSteered = await steerText(input, sessionID, activeNudge.text);
          shouldPushNudge = !activeNudge.isSteered;
        }
        if (state.pendingNudge) {
          const pending = state.pendingNudge;
          state.nudgeLevel = pending.level;
          state.pendingNudge = null;
          try {
            nudge.writeState(sessionID, pending.level, process.env);
          } catch {}
        }
        if (shouldPushNudge) output.system.push(activeNudge.text);

        state.latestUserMessageId = null;
      } catch {
        return undefined;
      }
    },

    // A turn whose last step crossed the threshold ends with no request left to carry the
    // nudge, so the session would sit idle holding it until the operator types. One queued
    // continuation per nudge gives the model a request that carries it. The host ends the
    // execution, and sends the idle other plugins act on, only after that continuation.
    async 'experimental.session.idle'(input) {
      try {
        if (!isEnabled()) return;
        const sessionID = sessionIdOf(input);
        if (!sessionID || childSessions.has(sessionID)) return;
        if (typeof input?.continueSession !== 'function') return;
        // Running background work wakes the session again, and the idle after it continues.
        if (Array.isArray(input.background) && input.background.length > 0) return;
        // This hook runs before the final step's usage event reaches the plugin.
        const latestUsage = typeof input.readLatestUsage === 'function'
          ? await input.readLatestUsage()
          : null;
        const state = applyStoredUsage(sessionStates, sessionID, latestUsage);
        if (!state) return;
        const windowTokens = resolveWindow(state.contextWindow);
        if (state.pendingUsage && windowTokens !== null && !state.pendingNudge) {
          queueNudge(
            state,
            sessionID,
            state.pendingUsage.fillTokens,
            windowTokens,
            ctx.directory,
          );
        }
        // A queued nudge is also the active one, so the push rule decides for both: a nudge the
        // transform would not push is not worth a turn either.
        const owed = state.activeNudge;
        if (!owed || state.continuedNudge === owed) return;
        if (!shouldPushActiveNudge(owed, sessionID)) return;
        state.continuedNudge = owed;
        await input.continueSession({
          text: `[${CONCERN}] The context window is near its limit and the turn ended before the `
            + 'handover instructions were followed. Follow the handover instructions you were '
            + 'given now.',
          description: 'session handover continuation',
        });
      } catch {
        return undefined;
      }
    },

    // Only the idle event arms a prepared hand-over, and a question dialog holds the session
    // busy until the operator answers, so the dialog is refused while this session's record
    // can be armed. A throw is how both OpenCode hosts refuse a call, so it leaves the guard.
    async 'tool.execute.before'(input) {
      let reason = null;
      try {
        const sessionID = input?.sessionID;
        if (!nudge.validSessionId(sessionID)) return;
        const child = childSessions.get(sessionID);
        if (child) {
          // A model can read the request and still carry on until compaction, so a few closing
          // calls are left to it and every later one is refused.
          if (!child.request || child.closingCalls === null || !subagentsOn()) return;
          child.closingCalls += 1;
          if (child.closingCalls > subagent.CLOSING_CALLS) reason = subagent.closingReason();
        } else if (input.tool === QUESTION_TOOL && isEnabled()) {
          reason = nudge.questionHoldReason({ sessionId: sessionID, runtime: 'opencode', env: process.env });
        }
      } catch {
        return;
      }
      if (reason !== null) throw new Error(reason);
    },
  };
}

export default definePlugin('session-handover', sessionHandoverPlugin);
