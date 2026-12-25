// ───────────────────────────────────────────────────────────────────
// MODULE: Pi Dispatch Preflight Tests
// ───────────────────────────────────────────────────────────────────

import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { inspectDispatch } from '../lib/dispatch-audit.mjs';
import promptAdvisor from '../../../skills/system-skilled-advisor/hooks/pi/prompt-advisor';
import dispatchPreflightLint, {
  captureRawPiUserInput,
  resetRawPiUserInputCapture,
  shouldDenyPiDispatch,
} from './dispatch-preflight-lint';

import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

type Handler = (event: any, ctx: any) => unknown;

type FactoryInvocation = {
  result: any;
  transformedTexts: string[];
};

type FakeContext = {
  cwd: string;
  sessionManager: {
    getSessionId: () => string;
  };
};

const REPO_ROOT = new URL('../../../../', import.meta.url).pathname;

function denied(command: string, userText: string, options: Record<string, unknown> = {}): boolean {
  const inspection = inspectDispatch(command);
  return shouldDenyPiDispatch({
    runtime: options.runtime ?? 'pi',
    toolName: options.toolName ?? 'bash',
    command,
    dispatchSkill: inspection.kind === 'direct' ? inspection.executor : null,
    inspectedExecutor: inspection.kind === 'direct' ? inspection.executor : null,
    inspectionKind: inspection.kind,
    userText,
  });
}

function makeExtensionApi(): {
  api: ExtensionAPI;
  handlers: Map<string, Handler[]>;
} {
  const handlers = new Map<string, Handler[]>();
  const api = {
    on(event: string, handler: Handler) {
      const registered = handlers.get(event) ?? [];
      registered.push(handler);
      handlers.set(event, registered);
    },
  } as unknown as ExtensionAPI;
  return { api, handlers };
}

function context(sessionId = 'session-a'): FakeContext {
  return {
    cwd: REPO_ROOT,
    sessionManager: { getSessionId: () => sessionId },
  };
}

function registerInjectedInput(api: ExtensionAPI, suffix = 'Advisor: injected cli-claude-code example') {
  api.on('input', ((event: any, ctx: FakeContext) => {
    captureRawPiUserInput(event.text, ctx.sessionManager.getSessionId());
    return {
      action: 'transform',
      text: `${event.text}\n\n${suffix}`,
    };
  }) as any);
}

async function invokeFactory(
  rawText: string,
  command: string,
  options: { transformFirst?: boolean; inputSession?: string; toolSession?: string } = {},
): Promise<FactoryInvocation> {
  resetRawPiUserInputCapture();
  const { api, handlers } = makeExtensionApi();
  if (options.transformFirst) {
    registerInjectedInput(api);
    dispatchPreflightLint(api);
  } else {
    dispatchPreflightLint(api);
    registerInjectedInput(api);
  }

  const transformedTexts: string[] = [];
  const inputHandlers = handlers.get('input') ?? [];
  const inputContext = context(options.inputSession ?? 'session-a');
  let inputEvent: any = { type: 'input', source: 'interactive', text: rawText };
  for (const handler of inputHandlers) {
    const output = await handler(inputEvent, inputContext);
    const transformed = output as { action?: unknown; text?: unknown };
    if (transformed?.action === 'transform' && typeof transformed.text === 'string') {
      transformedTexts.push(transformed.text);
      inputEvent = { ...inputEvent, text: transformed.text };
    }
  }

  const toolHandler = handlers.get('tool_call')?.[0];
  if (!toolHandler) throw new Error('tool_call handler was not registered');
  const result = await toolHandler({
    type: 'tool_call',
    toolCallId: 'call-1',
    toolName: 'bash',
    input: { command },
  }, context(options.toolSession ?? options.inputSession ?? 'session-a'));
  return { result, transformedTexts };
}

describe('Pi dispatch deny matrix', () => {
  it.each([
    ['matching cli mode override', 'claude -p "task"', 'dispatch via cli-claude-code', false],
    ['deep-loop executor', 'opencode run "task"', '/deep:review --executor cli-opencode', false],
    ['deep-loop executor mismatch', 'claude -p "task"', '/deep:review --executor cli-opencode', true],
    ['deep-loop executor equals', 'claude -p "task"', '/deep:review --executor cli-claude-code', false],
    ['negated deep-loop executor', 'claude -p "task"', 'do not run /deep:review --executor cli-claude-code', true],
    ['bare not before a deep-loop executor', 'claude -p "task"', 'not /deep:review --executor cli-claude-code', true],
    ['negation of a different executor before a comma', 'claude -p "task"', 'not opencode, use cli-claude-code', false],
    ['negation of a different executor before but', 'claude -p "task"', 'not opencode but cli-claude-code', false],
    ['negation in the same clause as a deep-loop executor', 'claude -p "task"', 'please, not /deep:review --executor cli-claude-code', true],
    ['negation across a parenthetical', 'claude -p "task"', 'do not, under any circumstances, use cli-claude-code', true],
    ['negation across a parenthetical before a deep-loop executor', 'claude -p "task"', 'do not, under any circumstances, run /deep:review --executor cli-claude-code', true],
    ['never, ever before the mention', 'claude -p "task"', 'never, ever, use cli-claude-code', true],
    ['negation across nested parentheticals', 'claude -p "task"', 'do not, for any reason, at any point, use cli-claude-code', true],
    ['dont across a parenthetical', 'claude -p "task"', 'dont, whatever happens, use cli-claude-code', true],
    ['upper-case NOT across a parenthetical', 'claude -p "task"', 'do NOT, even once, use cli-claude-code', true],
    ['avoid across a parenthetical', 'claude -p "task"', 'avoid, if possible, cli-claude-code', true],
    ['without across a parenthetical', 'claude -p "task"', 'run it without, of course, cli-claude-code', true],
    ['negated list of executors', 'claude -p "task"', 'do not use opencode, codex, or cli-claude-code', true],
    ['negated list of cli names', 'claude -p "task"', 'never use cli-opencode, cli-codex, cli-claude-code', true],
    ['negation across a parenthetical into a list', 'claude -p "task"', 'do not, please, use opencode or cli-claude-code', true],
    ['negated executor then a new imperative (policy deny)', 'claude -p "task"', 'do not use opencode, use cli-claude-code', true],
    ['never one executor then run another (policy deny)', 'claude -p "task"', 'never use codex, run cli-claude-code', true],
    ["don't one executor then try another (policy deny)", 'claude -p "task"', "don't use cli-opencode, try cli-claude-code", true],
    ['never one executor then launch another (policy deny)', 'claude -p "task"', 'never use codex, launch cli-claude-code', true],
    ['avoid one executor then prefer another (policy deny)', 'claude -p "task"', 'avoid opencode, prefer cli-claude-code', true],
    ['quoted deep-loop executor', 'claude -p "task"', 'say "run /deep:review --executor cli-claude-code"', true],
    ['backtick deep-loop executor', 'claude -p "task"', 'the form is `run /deep:review --executor cli-claude-code`', true],
    ['deep-loop executor quoted after /deep:', 'claude -p "task"', 'run /deep:research "then --executor cli-claude-code"', true],
    ['deep-loop executor single-quoted after /deep:', 'claude -p "task"', "run /deep:research 'then --executor cli-claude-code'", true],
    ['deep-loop executor in a substitution after /deep:', 'claude -p "task"', '/deep:research $(echo --executor cli-claude-code)', true],
    ['deep-loop executor in backticks after /deep:', 'claude -p "task"', '/deep:research `echo --executor cli-claude-code`', true],
    ['deep-loop executor in a brace after /deep:', 'claude -p "task"', '/deep:research ${x:- --executor cli-claude-code}', true],
    ['quoted deep-loop executor beside a plain request', 'claude -p "task"', '/deep:research "then --executor cli-claude-code" and use cli-opencode', true],
    ['negation in an earlier sentence (policy deny)', 'claude -p "task"', 'never mind. /deep:review --executor cli-claude-code', true],
    ['cli-pi named by the user', 'pi -p "task"', 'use cli-pi', false],
    ['cli-pi without an override', 'pi -p "task"', 'run the task', true],
    ['negated mode mention', 'claude -p "task"', 'do not use cli-claude-code', true],
    ['quoted mode mention', 'claude -p "task"', 'use "cli-claude-code"', true],
    ['history mode mention is not current authorization', 'claude -p "task"', '[user] dispatch via cli-claude-code [assistant] done [user] run the task', true],
    ['history deep-loop mention is not current authorization', 'claude -p "task"', '[user] /deep:review --executor cli-claude-code [assistant] done [user] run the task', true],
    ['spec-gate question is not authorization', 'claude -p "task"', 'run the task\n\nSPEC FOLDER QUESTION: this turn looks like it will mutate a file. Before any Write/Edit, pick one:\nA) Use an existing spec folder', true],
    ['injected capsule is not an override', 'claude -p "task"', 'run the task\n\nAdvisor: live; use cli-claude-code 0.95/0.20 pass.', true],
    ['printf payload is not a dispatch', 'printf "claude -p task"', 'run the task', false],
    ['ambiguous variable command', '$CLI -p task', 'use cli-claude-code', true],
    ['non-bash tool is not a dispatch', 'claude -p "task"', 'run the task', false],
    ['non-dispatch bash', 'npm test', 'run the tests', false],
    ['non-Pi runtime', 'claude -p "task"', 'run the task', false],
  ])('%s', (name, command, userText, expected) => {
    const options = name === 'non-bash tool is not a dispatch'
      ? { toolName: 'read' }
      : name === 'non-Pi runtime'
        ? { runtime: 'claude' }
        : {};
    expect(denied(command, userText, options)).toBe(expected);
  });
});

describe('Pi refusal phrasings', () => {
  it.each([
    // A list joined past the comma keeps the negation open instead of reading the last item
    // as a fresh imperative.
    ['do not use opencode, use codex, or use cli-claude-code', true],
    ['do not use opencode, use codex, and use cli-claude-code', true],
    ['never run codex, run opencode, or run cli-claude-code', true],
    ['you cannot use opencode, codex, or cli-claude-code', true],
    // Every refusal word reads as a negation.
    ['cannot use cli-claude-code', true],
    ["can't use cli-claude-code", true],
    ['can not use cli-claude-code', true],
    ["mustn't use cli-claude-code", true],
    ['must not use cli-claude-code', true],
    ["shouldn't use cli-claude-code", true],
    ['should not use cli-claude-code', true],
    ["won't use cli-claude-code", true],
    ['will not use cli-claude-code', true],
    // A directive refusal before the mention withdraws authority just as a negated verb does.
    ['stop using cli-claude-code', true],
    ['skip cli-claude-code', true],
    ['refuse to use cli-claude-code', true],
    ['ban cli-claude-code', true],
    ['drop cli-claude-code', true],
    ['forget cli-claude-code', true],
    ['exclude cli-claude-code', true],
    ['nobody should use cli-claude-code', true],
    ['no one may run cli-claude-code', true],
    // A curly apostrophe spells the same contraction, so it negates the same way.
    ['don’t use cli-claude-code', true],
    ['can’t use cli-claude-code', true],
    ['mustn’t use cli-claude-code', true],
    ['shouldn’t use cli-claude-code', true],
    ['won’t use cli-claude-code', true],
    // A curly or low quote delimits the same span a straight one does, so a quoted mention is not
    // a request, and a pair that mixes the two forms still encloses it.
    ['use “cli-claude-code”', true],
    ['use ‘cli-claude-code’', true],
    ['say “run /deep:review --executor cli-claude-code”', true],
    ['use “cli-claude-code"', true],
    ['use ”cli-claude-code“', true],
    ['use „cli-claude-code“', true],
    // Nesting is counted, not guessed from the last pair of brackets, so a closed inner
    // substitution cannot hide the outer one still open around the mention.
    ['$(echo $(true) cli-claude-code)', true],
    ['$(echo $(echo $(true)) cli-claude-code)', true],
    ['$(a $(b) $(c) cli-claude-code)', true],
    ['$(echo (1) cli-claude-code)', true],
    // A quoted or escaped bracket is a literal to the shell, so it cannot close the level the
    // mention sits in, and a quoted backtick cannot open a span that is already closed.
    ['$(echo ")" cli-claude-code)', true],
    ["$(echo '\\)' cli-claude-code)", true],
    ['$(echo \\) cli-claude-code)', true],
    ['$(echo "a)b" `true` cli-claude-code)', true],
    ['$(echo "$(true)" ")" cli-claude-code)', true],
    ['$(echo "`" "`" ")" cli-claude-code)', true],
    // A backtick or `$(` starts a fresh quoting context even inside double quotes, so a quote
    // inside it cannot close the double quote around it, and structure the scan cannot resolve
    // is refused rather than guessed.
    ['$(echo "`printf ")"`" cli-claude-code)', true],
    ['$(echo "`printf ")"`" "x" cli-claude-code)', true],
    ['$(echo "`printf ")" "x"`" cli-claude-code)', true],
    ['$(echo "\\"`printf ")"`" cli-claude-code)', true],
    ["$(echo '\"' \"`printf \")\"`\" cli-claude-code)", true],
    ['$(echo "`printf ")"`" `true` cli-claude-code)', true],
    ['$(echo "`a`" ")" "`printf ")"`" cli-claude-code)', true],
    ['`echo "`" cli-claude-code`', true],
    ['`echo "$(printf "`")" cli-claude-code`', true],
    ['$(echo "`printf ")"`" cli-claude-code', true],
    [`${'$(x '.repeat(33)}${')'.repeat(33)} use cli-claude-code`, true],
    // Every context closed before the mention leaves it in plain text.
    ['$(echo "`printf ")"`") use cli-claude-code', false],
    ["$(echo 'a\"b') use cli-claude-code", false],
    ['echo "\\"" and use cli-claude-code', false],
    ["use cli-claude-code on the users' files", false],
    // A single quote is a literal inside double quotes, and a quote left open still encloses the
    // mention after it.
    ["\"'\" $(echo \"'\" cli-claude-code)", true],
    ["use 'cli-claude-code", true],
    ["use 'cli-claude-code now", true],
    // Comments, curly quotes and in-word apostrophes are read every way a shell or the operator
    // could mean them, and a mention any reading encloses is refused.
    ['echo # "\n" cli-claude-code "\n# "', true],
    ['echo # `\n` cli-claude-code `\n# `', true],
    ['$(echo hi # ignored )\ncli-claude-code)', true],
    ['$(case x in x) cli-claude-code;; esac)', true],
    ["foo'cli-claude-code'", true],
    ['use “x" cli-claude-code "”', true],
    ["use ‘x' cli-claude-code '’", true],
    ['"${x:-"} cli-claude-code', true],
    // Plain prose with a hash, a contraction, the word case or a closed brace still authorizes.
    ['use cli-claude-code # fast', false],
    ['see #12 and use cli-claude-code', false],
    ["it's fine, use cli-claude-code", false],
    ['in case it fails, use cli-claude-code', false],
    ['${HOME} is set, use cli-claude-code', false],
    // A comment can follow a closing parenthesis, a case can follow one, a turn marker inside an
    // open quote is the operator's own text, and a possessive apostrophe is a shell quote.
    ['echo $( (echo hi)# )\ncli-claude-code\n)', true],
    ['use $( (echo hi)# )\nand then cli-claude-code\n)', true],
    ['echo $( f()case y in y) cli-claude-code;; esac; f )', true],
    ['say "please [user] cli-claude-code', true],
    ['say `please [user] cli-claude-code', true],
    ['say $(please [user] cli-claude-code', true],
    ["the file's data and cli-claude-code's settings", true],
    ["echo a's cli-claude-code'", true],
    ["use the file's cli-claude-code'", true],
    // A backtick still ends a comment inside it, a hash inside a brace is literal, and plain
    // contractions, a possessive after the mention and a closed quote before a marker still pass.
    ['echo `echo hi #` and use cli-claude-code', false],
    ['echo ${x:- #} and use cli-claude-code', false],
    ["we'll see; use cli-claude-code", false],
    ["use cli-claude-code for the user's task", false],
    ['earlier "quoted" text [user] use cli-claude-code', false],
    // Every level closed, so the mention stands in plain text again.
    ['$(echo ")") use cli-claude-code', false],
    // A substitution that closed before the mention leaves it in plain text.
    ['$(true) and then use cli-claude-code', false],
    // A quoted word that closes before the mention is a quotation, not an enclosure.
    ['the “fast” path: use cli-claude-code', false],
    ['you cannot, under any circumstances, use cli-claude-code', true],
    ["you mustn't, ever, run /deep:review --executor cli-claude-code", true],
    ['cannot run /deep:review --executor cli-claude-code', true],
    ['no, no, no, use cli-claude-code', true],
    // A refusal stated after the mention withholds authority as well.
    ['cli-claude-code is not allowed', true],
    ['cli-claude-code is forbidden', true],
    ['cli-claude-code is banned here', true],
    ['cli-claude-code must not be used', true],
    ['cli-claude-code must never be used', true],
    ['cli-claude-code should never run', true],
    ["cli-claude-code isn't allowed", true],
    ['using cli-claude-code is prohibited', true],
    ['cli-claude-code is off-limits', true],
    ['cli-claude-code is disallowed', true],
    ['/deep:review --executor cli-claude-code is forbidden', true],
    // A refusal on either side of the mention refuses the sentence it sits in.
    ['You are forbidden from using cli-claude-code', true],
    ['cli-claude-code, do not use it', true],
    // Fail-closed deny accepted by policy: the operator states the request in its own sentence.
    ['Use cli-claude-code, it is not forbidden', true],
    // An exclusion phrase right before the mention names it as the thing to avoid.
    ['use anything instead of cli-claude-code', true],
    ['rather than cli-claude-code, do it by hand', true],
    ['instead of /deep:review --executor cli-claude-code, do it by hand', true],
    ['use any executor except cli-claude-code', true],
    ['use all executors except for cli-claude-code', true],
    ['no cli-claude-code', true],
    ['no cli-claude-code please', true],
    ['anything but cli-claude-code', true],
    ['use something other than cli-claude-code', true],
    ['use any tool apart from cli-claude-code', true],
    ['run it with everything excluding cli-claude-code', true],
    ['not even cli-claude-code', true],
    // Every inflection of each refusal verb refuses the sentence, as a whole word.
    ['forbid cli-claude-code', true],
    ['we forbid cli-claude-code here', true],
    ['prohibit cli-claude-code', true],
    ['disallow cli-claude-code', true],
    ['block cli-claude-code', true],
    ['prevent cli-claude-code from running', true],
    ['reject cli-claude-code', true],
    ['veto cli-claude-code', true],
    ['quit using cli-claude-code', true],
    // A semicolon, a line break or an abbreviation period leaves the refusal sentence open.
    ['not opencode; use cli-claude-code', true],
    ['never use codex; use cli-claude-code', true],
    ['do not use cli-claude-code\nuse cli-claude-code', true],
    ['not opencode\r\nuse cli-claude-code', true],
    ['never use it, e.g. cli-claude-code', true],
    ['avoid these, etc. cli-claude-code', true],
    ['skip the rest, i.e. cli-claude-code', true],
    // A later sentence, or a sentence with no refusal word in it, still leaves the mention a request.
    ['not opencode, use cli-claude-code', false],
    // Policy deny: a refusal anywhere in the sentence refuses it, list item or not.
    ["don't use codex, use cli-claude-code and opencode", true],
    // Policy deny: a second refusal after the mention refuses the whole sentence.
    ['not opencode, use cli-claude-code, not codex', true],
    ['go with cli-claude-code', false],
    ['not opencode but cli-claude-code', false],
    // Policy deny: the refusal after the mention refuses the sentence with it.
    ['use cli-claude-code, not opencode', true],
    // Policy deny: an exclusion phrase refuses the mention, before or after it.
    ['use cli-claude-code instead of opencode', true],
    // Policy deny: an exclusion phrase refuses the mention, before or after it.
    ['use cli-claude-code rather than codex', true],
    ['dispatch via cli-claude-code please', false],
    ['cli-claude-code is allowed here', false],
    // Policy deny: `do not` opens the sentence, so the sentence is not a reset form.
    ['do not use opencode, use cli-claude-code', true],
    // Policy deny: a lowercase follow-on phrase stays inside the refusal sentence.
    ['never use codex. use cli-claude-code', true],
    // A terminator followed by a capital starts a new sentence, so the earlier refusal no longer applies.
    ['Never use codex. Use cli-claude-code', false],
    ['Skip the tests! Run cli-claude-code', false],
    ["it's fine to use cli-claude-code", false],
    // A list noun refuses without a verb next to the mention.
    ['prohibition on cli-claude-code', true],
    ['blocklist cli-claude-code', true],
    // `w/o` expands to `without`, so the token refuses the way the full word does.
    ['w/o cli-claude-code', true],
    // A bare refusal after the mention reads as its answer.
    ['cli-claude-code: nope', true],
    // The one sentence after the mention can withdraw the request the mention's sentence made.
    ['cli-claude-code? No.', true],
    ['Use cli-claude-code. Actually, no.', true],
    ['Use cli-claude-code. Never mind.', true],
    ['Run cli-claude-code! Scratch that.', true],
    // A refusal in that sentence that names only other executors governs those names instead, and
    // a sentence with no refusal word leaves the request standing. A refusal that names the
    // mention's own executor, under any spelling, withdraws the request.
    ['Use cli-claude-code. Never use codex.', false],
    ['Use cli-claude-code. Never use claude.', true],
    ['Use cli-claude-code. Never use cli-claude-code.', true],
    ['Use cli-claude-code. Do not run Claude.', true],
    ['Use cli-claude-code. Skip claude, use codex.', true],
    ['Use cli-claude-code. Then report back.', false],
  ])('%s', (userText, expected) => {
    expect(denied('claude -p "task"', userText)).toBe(expected);
  });
});

describe('Pi natural executor mentions', () => {
  // A person names an executor the way they say it, not by its skill folder. Multi-word names
  // stand wherever a skill name does; one-word names also mean ordinary things and folders, so
  // they count only right after an intent verb, and a path or a surface noun never counts.
  it.each([
    ['claude -p "task"', 'use cli claude code opus medium', false],
    ['claude -p "task"', 'Use Claude Code.', false],
    ['claude -p "task"', 'use claude-code for this', false],
    ['claude -p "task"', 'use claude for this', false],
    ['claude -p "task"', 'ask Claude to review the diff', false],
    ['codex exec "task" </dev/null', 'have codex review the diff', false],
    ['codex exec "task" </dev/null', 'run the review on codex', false],
    ['codex exec "task" </dev/null', 'use the Codex CLI', false],
    ['opencode run -m p/m "task" </dev/null', 'delegate it to opencode', false],
    ['opencode run -m p/m "task" </dev/null', 'switch to OpenCode', false],
    ['pi --offline -p "task" </dev/null', 'via pi please', false],
    ['pi --offline -p "task" </dev/null', 'send the task over to pi', false],
    ['vibe -p "task" --output-dir out </dev/null', 'use Mistral Vibe', false],
    ['vibe -p "task" --output-dir out </dev/null', 'go with vibe', false],
    // No request, or a request for another executor.
    ['claude -p "task"', 'run the task', true],
    ['claude -p "task"', 'Use Codex.', true],
    ['codex exec "task" </dev/null', 'Use Claude Code.', true],
    ['vibe -p "task" --output-dir out </dev/null', 'use Claude Code', true],
    // A bare word with no intent verb, a path, or a surface noun.
    ['claude -p "task"', 'Claude, what do you think?', true],
    ['pi --offline -p "task" </dev/null', 'the pi extension is broken', true],
    ['vibe -p "task" --output-dir out </dev/null', 'that design has a nice vibe', true],
    ['pi --offline -p "task" </dev/null', 'fix .skilled/hooks/cli-dispatch/pi/README.md', true],
    ['claude -p "task"', 'open claude.md and use it', true],
    ['claude -p "task"', 'update the Claude Code hooks', true],
    ['opencode run -m p/m "task" </dev/null', 'look at the opencode adapter', true],
    ['pi --offline -p "task" </dev/null', 'use the pi extension', true],
    // Quoting, negation, retraction, history, injection and assignment still refuse.
    ['claude -p "task"', 'use "Claude Code"', true],
    ['claude -p "task"', 'use `claude code`', true],
    ['claude -p "task"', 'do not use Claude Code', true],
    ['codex exec "task" </dev/null', 'never have codex do it', true],
    ['claude -p "task"', 'Use Claude Code. Never mind.', true],
    ['claude -p "task"', 'Use Claude Code. Never use claude.', true],
    ['claude -p "task"', 'Use Claude Code. Never use codex.', false],
    ['claude -p "task"', '[user] use Claude Code [assistant] done [user] run the task', true],
    ['claude -p "task"', 'run the task\n\nAdvisor: live; use Claude Code 0.95/0.20 pass.', true],
    ['claude -p "task"', 'set EXECUTOR=claude code and go', true],
    // Reset forms across natural names, on both sides.
    ['claude -p "task"', 'not opencode, use Claude Code', false],
    ['codex exec "task" </dev/null', 'not Claude Code, use codex', false],
    ['claude -p "task"', 'not Mistral Vibe but claude code', false],
    ['claude -p "task"', 'not Claude, use claude code', true],
    ['claude -p "task"', 'not claude code, use cli-claude-code', true],
  ])('%s with %j', (command, userText, expected) => {
    expect(denied(command, userText)).toBe(expected);
  });
});

describe('Pi reset forms across executor aliases', () => {
  // A reset names a different executor; two spellings of one executor are that one executor,
  // so refusing `claude` must not authorize `cli-claude-code`.
  it.each([
    ['claude -p "task"', 'not claude, use cli-claude-code', true],
    ['codex exec "task"', 'not codex, use cli-codex', true],
    ['opencode run "task"', 'not opencode, use cli-opencode', true],
    ['opencode run "task"', 'not opencode9, use cli-opencode', true],
    ['claude -p "task"', 'not claude, use cli-claude-code', true],
    ['claude -p "task"', 'not Claude, use cli-claude-code', true],
    ['pi -p "task"', 'not pi, use cli-pi', true],
    ['claude -p "task"', 'not cli-claude-code but cli-claude-code', true],
    ['claude -p "task"', 'not opencode, use cli-claude-code', false],
    ['claude -p "task"', 'not codex, use cli-claude-code', false],
  ])('%s', (command, userText, expected) => {
    expect(denied(command, userText)).toBe(expected);
  });
});

describe('Pi next-sentence retraction across aliases', () => {
  // A retraction names a skill rather than a spelling, so refusing any alias of the mention's
  // executor withdraws the request while a refusal that names only another executor leaves it.
  it.each([
    ['claude -p "task"', 'Use cli-claude-code. Never use claude.', true],
    ['codex exec "task"', 'Use cli-codex. Avoid codex.', true],
    ['opencode run "task"', 'Use cli-opencode. Skip opencode9.', true],
    ['claude -p "task"', 'Use cli-claude-code. Never use codex.', false],
  ])('%s', (command, rawText, expected) => {
    expect(denied(command, rawText)).toBe(expected);
  });
});

describe('registered Pi extension boundary', () => {
  // The tool_call path runs every hard rule, the binary availability checks included, and
  // those read PATH. A CI runner has no claude or pi, so a dispatch these tests allow would
  // be refused for the machine instead of the command. Stub binaries keep the verdict about
  // the command alone.
  let stubDir = '';
  let savedPath: string | undefined;
  beforeAll(() => {
    stubDir = mkdtempSync(join(tmpdir(), 'pi-preflight-bin-'));
    for (const name of ['claude', 'pi']) {
      const file = join(stubDir, name);
      writeFileSync(file, '#!/bin/sh\nexit 0\n');
      chmodSync(file, 0o755);
    }
    savedPath = process.env.PATH;
    process.env.PATH = `${stubDir}${delimiter}${savedPath ?? ''}`;
  });
  afterAll(() => {
    if (savedPath === undefined) delete process.env.PATH;
    else process.env.PATH = savedPath;
    rmSync(stubDir, { recursive: true, force: true });
  });

  it('registers input and tool_call callbacks on the default factory', () => {
    const { api, handlers } = makeExtensionApi();
    dispatchPreflightLint(api);
    expect(handlers.get('input')).toHaveLength(1);
    expect(handlers.get('tool_call')).toHaveLength(1);
  });

  it.each([false, true])('keeps raw authorization stable across transform order: %s', async (transformFirst) => {
    const { result, transformedTexts } = await invokeFactory('run the task', 'claude -p "task"', { transformFirst });
    expect(transformedTexts[0]).toContain('Advisor: injected cli-claude-code example');
    expect(result?.block).toBe(true);
  });

  it('allows a positive raw user override for the inspected executor', async () => {
    const { result } = await invokeFactory('dispatch via cli-pi', 'pi --offline -m p/m -p "task" </dev/null');
    expect(result).toBeUndefined();
  });

  // A wrapped payload with escaped quotes is read whole, so a named dispatch is allowed
  // rather than cut at the first escaped quote and denied as ambiguous.
  it('allows a named dispatch wrapped in bash -c with escaped quotes', async () => {
    const { result } = await invokeFactory(
      'dispatch via cli-pi',
      String.raw`bash -c "pi --offline -m p/m -p \"task\" </dev/null"`,
    );
    expect(result).toBeUndefined();
  });

  // An authorized executor is still bound by its skill's hard rules: a dispatch
  // without `</dev/null` can hang on inherited stdin, so the rule blocks it.
  it('blocks a permitted dispatch that omits the stdin redirect', async () => {
    const { result } = await invokeFactory('dispatch via cli-claude-code', 'claude -p "task"');
    expect(result?.block).toBe(true);
    expect(result?.reason).toContain('[stdin-redirect-required]');
  });

  // A wrapper word hides the executor from the command-word classifier, so these dispatches
  // reached neither authorization nor the hard rules. Both now follow the resolved packet.
  it.each([
    'command codex exec task </dev/null',
    'nohup opencode run -m p/m "task" </dev/null',
    'timeout 60 claude -p "task" </dev/null',
    String.raw`perl -e 'alarm 60; exec @ARGV' -- pi --offline -m p/m -p "task" </dev/null`,
  ])('denies a wrapped dispatch: %s', async (command) => {
    const { result } = await invokeFactory('run the task', command);
    expect(result?.block).toBe(true);
  });

  // Naming the executor authorizes a wrapped dispatch exactly as it authorizes the bare form.
  it('allows a named dispatch behind an exec wrapper', async () => {
    const { result } = await invokeFactory(
      'dispatch via cli-opencode',
      'nohup opencode run -m p/m "task" </dev/null',
    );
    expect(result).toBeUndefined();
  });

  // Authorization is not exemption: the wrapped dispatch still answers to its packet's rules,
  // and a run without the stdin redirect can hang on inherited stdin.
  it('blocks a named wrapper dispatch that omits the stdin redirect', async () => {
    const { result } = await invokeFactory('dispatch via cli-opencode', 'nohup opencode run -m p/m "task"');
    expect(result?.block).toBe(true);
    expect(result?.reason).toContain('[stdin-redirect-required]');
  });

  // A variable executor stays unproven no matter how the dispatch is named: the request
  // authorizes a skill, it does not turn an unreadable command into a known one.
  it('keeps an ambiguous dispatch denied even when it is named', async () => {
    const { result } = await invokeFactory('dispatch via cli-claude-code', 'claude -p "$TASK" </dev/null');
    expect(result?.block).toBe(true);
  });

  // A heredoc fed to a shell runs its body, so a dispatch in that body is a dispatch even
  // though the command word belongs to the shell.
  it('denies a dispatch in a heredoc a shell runs', async () => {
    const { result } = await invokeFactory('run the task', 'bash <<\'EOF\'\nclaude -p "task" </dev/null\nEOF');
    expect(result?.block).toBe(true);
  });

  // Allowed is not the same as silent: a warn-severity rule earns an advisory,
  // and an advisory must never read as a denial.
  it('advises without blocking when a permitted dispatch trips a warn-severity rule', async () => {
    const { result } = await invokeFactory(
      'dispatch via cli-opencode',
      'opencode run --model openai/gpt-5.5 --share "task" </dev/null',
    );
    expect(result?.block).not.toBe(true);
    expect(result?.reason).toContain('Dispatch advisory for cli-opencode');
    expect(result?.reason).toContain('[share-requires-confirmation]');
  });

  it.each([
    ['negated mention', 'claude -p "task"', 'do not use cli-claude-code'],
    ['quoted mention', 'claude -p "task"', 'use "cli-claude-code"'],
    ['variable executor', '$CLI -p task', 'dispatch via cli-claude-code'],
    ['alias executor', 'alias d=claude; d -p task', 'dispatch via cli-claude-code'],
    ['bash -c wrapped executor', 'bash -c \'claude -p task\'', 'run the task'],
  ])('denies %s through the registered tool_call boundary', async (_name, command, rawText) => {
    const { result } = await invokeFactory(rawText, command);
    expect(result?.block).toBe(true);
  });

  it('tells the caller what an ambiguous command must look like', async () => {
    const { result } = await invokeFactory('dispatch via cli-claude-code', '$CLI -p task');
    expect(result?.block).toBe(true);
    expect(result?.reason).toContain('Call one executor by its literal name');
    // A path-qualified executor such as `~/bin/pi -p` is direct, so the advice must not forbid paths.
    expect(result?.reason).not.toContain('path');
  });

  // Pi has no in-process delegation of its own, so a named cli-pi dispatch is judged by the
  // same override rule as any sibling executor rather than refused for being Pi.
  it('allows a named cli-pi dispatch and still denies an unnamed one', async () => {
    const { result: named } = await invokeFactory('use cli-pi', 'pi --offline -p "task" </dev/null');
    expect(named).toBeUndefined();

    const { result: unnamed } = await invokeFactory('run the task', 'pi --offline -p "task" </dev/null');
    expect(unnamed?.block).toBe(true);
  });

  it('denies an executor mismatch and a mismatched deep-loop executor', async () => {
    const { result: directMismatch } = await invokeFactory('dispatch via cli-claude-code', 'claude -p "task"');
    const { result: deepMismatch } = await invokeFactory('/deep:review --executor cli-opencode', 'claude -p "task"');
    expect(directMismatch?.block).toBe(true);
    expect(deepMismatch?.block).toBe(true);
  });

  it('denies a missing or mismatched session capture', async () => {
    const { result } = await invokeFactory('dispatch via cli-claude-code', 'claude -p "task"', {
      inputSession: 'session-a',
      toolSession: 'session-b',
    });
    expect(result?.block).toBe(true);
  });

  it('replaces the raw capture for each new turn', async () => {
    resetRawPiUserInputCapture();
    const { api, handlers } = makeExtensionApi();
    dispatchPreflightLint(api);
    const inputHandler = handlers.get('input')?.[0];
    const toolHandler = handlers.get('tool_call')?.[0];
    if (!inputHandler || !toolHandler) throw new Error('factory handlers missing');
    const ctx = context('session-a');
    await inputHandler({ type: 'input', source: 'interactive', text: 'dispatch via cli-claude-code' }, ctx);
    await inputHandler({ type: 'input', source: 'interactive', text: 'run the task' }, ctx);
    const result = await toolHandler({
      type: 'tool_call',
      toolCallId: 'call-2',
      toolName: 'bash',
      input: { command: 'claude -p "task"' },
    }, ctx);
    expect(result?.block).toBe(true);
  });

  it('captures before the real advisor transform when the advisor is registered first', async () => {
    resetRawPiUserInputCapture();
    const { api, handlers } = makeExtensionApi();
    promptAdvisor(api);
    dispatchPreflightLint(api);
    const ctx = context();
    const transformedTexts: string[] = [];
    let inputEvent: any = { type: 'input', source: 'interactive', text: 'run the task' };
    for (const handler of handlers.get('input') ?? []) {
      const output = await handler(inputEvent, ctx);
      const transformed = output as { action?: unknown; text?: unknown };
      if (transformed?.action === 'transform' && typeof transformed.text === 'string') {
        transformedTexts.push(transformed.text);
        inputEvent = { ...inputEvent, text: transformed.text };
      }
    }
    // The visible prompt must no longer carry the removed dispatch directive.
    expect(transformedTexts.at(-1) ?? '').not.toContain('Pi subagent dispatch');
    const toolHandler = handlers.get('tool_call')?.[0];
    if (!toolHandler) throw new Error('factory handler missing');
    const result = await toolHandler({
      type: 'tool_call',
      toolCallId: 'call-advisor',
      toolName: 'bash',
      input: { command: 'claude -p "task"' },
    }, ctx);
    expect(result?.block).toBe(true);
  });

  // A command with no dispatch in it returns before the dispatch rules run, and a process
  // environment dump has to be refused on that path too.
  it('blocks a process-environment dump that carries no dispatch and passes a pid lookup', async () => {
    const blocked = await invokeFactory('check on the run', 'pgrep -fl pi');
    expect(blocked.result?.block).toBe(true);
    expect(blocked.result?.reason).toContain('kill -0 <pid>');
    const allowed = await invokeFactory('check on the run', 'pgrep -f pi');
    expect(allowed.result).toBeUndefined();
  });

  it('blocks a kill by pattern that carries no dispatch and passes a kill by pid', async () => {
    const blocked = await invokeFactory('stop the build', 'pkill -f slot');
    expect(blocked.result?.block).toBe(true);
    expect(blocked.result?.reason).toContain('process-kill-pattern');
    const allowed = await invokeFactory('stop the build', 'kill 123');
    expect(allowed.result).toBeUndefined();
  });

  it('blocks a suite outside the lock that carries no dispatch once the switch is set', async () => {
    vi.stubEnv('SYSTEM_HEAVY_RUN_GUARD_ENABLED', '1');
    try {
      const blocked = await invokeFactory('run the tests', 'npm test');
      expect(blocked.result?.block).toBe(true);
      expect(blocked.result?.reason).toContain('heavy-run-required');
      vi.stubEnv('SYSTEM_HEAVY_RUN_GUARD_ENABLED', '0');
      const allowed = await invokeFactory('run the tests', 'npm test');
      expect(allowed.result).toBeUndefined();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('does not evaluate non-bash tools', async () => {
    resetRawPiUserInputCapture();
    const { api, handlers } = makeExtensionApi();
    dispatchPreflightLint(api);
    const toolHandler = handlers.get('tool_call')?.[0];
    if (!toolHandler) throw new Error('factory handler missing');
    const result = await toolHandler({
      type: 'tool_call',
      toolCallId: 'call-3',
      toolName: 'read',
      input: { command: 'claude -p "task"' },
    }, context());
    expect(result).toBeUndefined();
  });
});
