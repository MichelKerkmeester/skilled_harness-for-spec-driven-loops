// ───────────────────────────────────────────────────────────────────
// MODULE: Spec Gate Enforcement Adapter
// ───────────────────────────────────────────────────────────────────

import {
  bindQuestionToolAnswer,
  resolveSessionKey,
  runEnforceGate,
} from '../lib/spec-gate/spec-gate-core.mjs';
import { bindQuestionToolAnswers, dshQuestionAnswers } from '../lib/spec-gate/question-tool-answers.mjs';
import { loadDshLlm } from '../../../../../hooks/shared/dsh/dsh-llm.mjs';

const { env: runtimeEnv } = process;

export const ERROR_POLICY = 'fail-closed';

const GUARDED_TOOLS = new Set(['write', 'edit', 'apply_patch', 'bash']);
const QUESTION_TOOL = 'ask_user_question';
// A timed question that times out is answered later by a steered user message.
const LATE_REPLY_SOURCE = 'user-question-reply';

function contentText(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.filter((item) => item?.type === 'text' && typeof item.text === 'string')
    .map((item) => item.text).join('\n');
}

function parsedObject(text) {
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function filePathFrom(args) {
  for (const key of ['path', 'file_path', 'filePath']) {
    if (typeof args?.[key] === 'string' && args[key]) return args[key];
  }
  return undefined;
}

async function makeNotice(text) {
  const { createUserMessage } = await loadDshLlm();
  return createUserMessage({
    content: [{ type: 'text', text }],
    source: { kind: 'repo-guards' },
  });
}

function logFailure(ctx, error) {
  try {
    ctx.logger.error(`repo-guards spec-gate-enforce: ${String(error)}`);
  } catch {
    // A logging failure cannot change the deny decision.
  }
}

/**
 * Deny a write, edit, patch or bash call the shared spec gate blocks, and ask
 * before a write or edit while the gate is open and its notice is undelivered.
 * A packet the core binds on its own is announced on that call's result, and
 * an answered question-tool call binds, rebinds or skips the session when the
 * question asks about the spec folder.
 *
 * @param {Object} ctx - dsh plugin context with `on` and `logger`.
 * @param {Object} [options] - Shared core, notice factory, environment and cwd for tests.
 */
export function registerSpecGateEnforce(ctx, {
  core = { resolveSessionKey, runEnforceGate, bindQuestionToolAnswer },
  createNotice = makeNotice,
  env = runtimeEnv,
  cwd = process.cwd(),
} = {}) {
  // A detected packet binds without asking, so its one-line announcement rides
  // on the result of the call that bound it; the model can then correct it.
  const pendingBoundNotices = new Map();

  ctx.on('tools/pre-execute', async (exec, next) => {
    if (!GUARDED_TOOLS.has(exec.name)) return next();

    const projectDir = exec.agent?.session?.header?.cwd ?? cwd;
    let result;
    try {
      const sessionID = core.resolveSessionKey({ sessionId: exec.agent?.session?.id });
      result = core.runEnforceGate({
        tool: exec.name,
        filePath: filePathFrom(exec.arguments),
        toolInput: exec.arguments,
        sessionID,
        projectDir,
        env,
        runtimeKey: 'dsh',
      });
      if (result.decision === 'deny') {
        return { kind: 'deny', reason: result.detail || 'Blocked by the spec gate.' };
      }
      if (result.autoBound && result.detail) pendingBoundNotices.set(sessionID, result.detail);
      if ((exec.name === 'write' || exec.name === 'edit') && result.gateOpenUndelivered) {
        const verdict = { kind: 'ask', reason: result.detail || 'Choose a spec folder before this write.' };
        // The returned verdict is the delivery, so record it now or every later write asks again.
        result.observe?.();
        return verdict;
      }
    } catch (error) {
      logFailure(ctx, error);
      return { kind: 'deny', reason: 'Spec gate enforcement failed closed because the shared guard could not complete.' };
    }
    return next();
  });

  // The operator's choice in the question tool comes back as a tool result the
  // classify step never sees, so it is handed to the core. Binding only
  // observes: a failure is logged and never touches the result or the call.
  const bindAnswers = (session, pairs) => {
    if (pairs.length === 0 || typeof core.bindQuestionToolAnswer !== 'function') return;
    bindQuestionToolAnswers(pairs, {
      sessionID: core.resolveSessionKey({ sessionId: session?.id }),
      projectDir: session?.header?.cwd ?? cwd,
      env,
    }, core.bindQuestionToolAnswer);
  };

  ctx.on('tools/result', (exec, result) => {
    if (exec?.name !== QUESTION_TOOL || result?.isError) return;
    try {
      bindAnswers(exec.agent?.session, dshQuestionAnswers(exec.arguments, result?.value ?? contentText(result?.content)));
    } catch (error) {
      logFailure(ctx, error);
    }
  });

  ctx.on('session/event', (session, event) => {
    const source = event?.data?.source;
    if (event?.type !== 'user/message' || source?.kind !== LATE_REPLY_SOURCE || source.outcome !== 'answered') return;
    try {
      const reply = parsedObject(contentText(event.data.content));
      if (reply?.tool !== QUESTION_TOOL) return;
      bindAnswers(session, dshQuestionAnswers({ questions: reply.questions }, { answers: reply.answers }));
    } catch (error) {
      logFailure(ctx, error);
    }
  });

  ctx.on('tools/post-execute', async (exec, result, next) => {
    const downstream = await next();
    try {
      const sessionID = core.resolveSessionKey({ sessionId: exec.agent?.session?.id });
      const detail = pendingBoundNotices.get(sessionID);
      if (!detail) return downstream;
      pendingBoundNotices.delete(sessionID);
      const notice = await createNotice(detail);
      return { ...downstream, additionalContexts: [...(downstream?.additionalContexts ?? []), notice] };
    } catch (error) {
      logFailure(ctx, error);
      return downstream;
    }
  });
}
