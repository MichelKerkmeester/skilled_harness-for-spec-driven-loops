// ───────────────────────────────────────────────────────────────────
// MODULE: Sub-Agent Handover Tests
// ───────────────────────────────────────────────────────────────────
'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const subagent = require('../lib/subagent-handover.cjs');

const ADAPTER = path.resolve(__dirname, '../claude/handover-context-nudge.mjs');
const HISTORY = path.resolve(__dirname, '../bin/subagent-history.mjs');
const SESSION_ID = 'parent-session-0001';

function sandbox(t, { task = 'Read the files.', fill = 900 } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'subagent-handover-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, 'claude', 'projects', 'p');
  const agents = path.join(project, SESSION_ID, 'subagents');
  fs.mkdirSync(agents, { recursive: true });
  const transcript = path.join(project, `${SESSION_ID}.jsonl`);
  fs.writeFileSync(transcript, '');
  const lines = [
    { type: 'user', isSidechain: true, message: { content: task } },
    {
      type: 'assistant',
      isSidechain: true,
      message: { model: 'm', usage: { input_tokens: fill }, content: [{ type: 'text', text: 'code KIWI at postgres://u:hunter2secret@db/x' }] },
    },
  ];
  fs.writeFileSync(path.join(agents, 'agent-abc123.jsonl'), lines.map((line) => JSON.stringify(line)).join('\n'));
  const env = {
    PATH: process.env.PATH,
    HOME: root,
    CLAUDE_CONFIG_DIR: path.join(root, 'claude'),
    XDG_RUNTIME_DIR: root,
    HOOK_FLAGS_CONFIG: path.join(root, 'none.env'),
    SYSTEM_SUBAGENT_HANDOVER_ENABLED: '1',
    SUBAGENT_HANDOVER_TOKENS: '800',
  };
  const run = (payload, extra = {}) => spawnSync(process.execPath, [ADAPTER], {
    cwd: root,
    env: { ...env, ...extra },
    input: JSON.stringify({
      hook_event_name: 'PostToolUse', session_id: SESSION_ID, transcript_path: transcript, cwd: root, ...payload,
    }),
    encoding: 'utf8',
  }).stdout;
  return { env, run };
}

test('a full sub-agent is asked once for a note its parent can continue', (t) => {
  const { run } = sandbox(t);
  const child = { agent_id: 'abc123', tool_name: 'Read' };
  assert.equal(run(child, { SYSTEM_SUBAGENT_HANDOVER_ENABLED: '' }), '', 'off by default');
  assert.equal(run(child, { SUBAGENT_HANDOVER_TOKENS: '1000' }), '', 'below the point');
  assert.equal(run(child, { AI_SESSION_CHILD: '1' }), '', 'a dispatched worker');
  const text = JSON.parse(run(child)).hookSpecificOutput.additionalContext;
  assert.ok(text.includes(subagent.MARKER));
  assert.match(text, /--session 'parent-session-0001' --agent 'abc123'/);
  assert.equal(run(child), '', 'asked once');
});

test('a sub-agent with an unknown window logs it once and is still asked at the token point', (t) => {
  const { env, run } = sandbox(t);
  const child = { agent_id: 'abc123' };
  const core = require('../lib/relaunch-core.cjs');
  const log = () => fs.readFileSync(path.join(core.stateDir(env), 'relaunch.log'), 'utf8').trim().split('\n')
    .filter((line) => line.includes('subagent-handover-window-unknown'));
  run(child, { SUBAGENT_HANDOVER_TOKENS: '1000' });
  run(child, { SUBAGENT_HANDOVER_TOKENS: '1000' });
  assert.equal(log().length, 1);
  assert.match(run(child), /context window is nearly full/);
});

test('the sub-agent switch and the main switch do not touch each other', (t) => {
  const { run } = sandbox(t);
  const child = { agent_id: 'abc123' };
  assert.equal(run(child, { SYSTEM_SUBAGENT_HANDOVER_CLAUDE_ENABLED: '0' }), '', 'off for one runtime');
  assert.equal(run(child, { SYSTEM_SUBAGENT_HANDOVER_DISABLED: '1' }), '', 'the kill switch wins');
  assert.match(run(child, { SYSTEM_SESSION_HANDOVER_ENABLED: '0' }), /context window is nearly full/);
});

test('a continuation counts up and stops at the limit', (t) => {
  const second = sandbox(t, { task: 'Task.\n[subagent-handover] continuation 1\n' });
  second.run({ agent_id: 'abc123' });
  const result = { agentId: 'abc123', content: [{ type: 'text', text: subagent.MARKER }] };
  assert.match(second.run({ tool_name: 'Agent', tool_response: result }), /continuation 2/);
  const last = sandbox(t, { task: `[subagent-handover] continuation ${subagent.MAX_CONTINUATIONS}` });
  assert.equal(last.run({ agent_id: 'abc123' }), '');
});

test('the parent is reminded for a foreground and a background result, and only for a note', (t) => {
  const { run } = sandbox(t);
  const note = `${subagent.MARKER}\n## Done`;
  const tool = { tool_name: 'Agent', tool_response: { agentId: 'abc123', content: [{ type: 'text', text: note }] } };
  const prompt = `<task-notification><task-id>abc123</task-id><result>${note}</result></task-notification>`;
  assert.equal(run(tool), '', 'a quoted note from a sub-agent nobody asked');
  assert.equal(run({ hook_event_name: 'UserPromptSubmit', prompt }), '');
  run({ agent_id: 'abc123' });
  assert.match(run(tool), /Start one new sub-agent/);
  assert.match(run({ hook_event_name: 'UserPromptSubmit', prompt }), /Start one new sub-agent/);
  assert.equal(run({ tool_name: 'Agent', tool_response: { agentId: 'abc123', content: 'All done.' } }), '');
  // Claude repeats a sub-agent's prompt beside its result, and a continuation's prompt holds the
  // earlier note, so a finished continuation must not read as unfinished.
  const finished = { agentId: 'abc123', prompt: note, content: [{ type: 'text', text: `All done, unlike "${subagent.MARKER}"` }] };
  assert.equal(run({ tool_name: 'Agent', tool_response: finished }), '');
  assert.equal(run({ tool_name: 'Read', tool_response: note }), '', 'a file that quotes the marker');
});

test('the history search finds a detail and hides a password', (t) => {
  const { env } = sandbox(t);
  const args = [HISTORY, '--runtime', 'claude', '--session', SESSION_ID, '--agent'];
  const found = spawnSync(process.execPath, [...args, 'abc123', '--search', 'kiwi'], { env, encoding: 'utf8' });
  assert.match(found.stdout, /code KIWI/, found.stderr);
  assert.doesNotMatch(found.stdout, /hunter2secret/);
  const escaped = spawnSync(process.execPath, [...args, '../abc123', '--search', 'kiwi'], { env, encoding: 'utf8' });
  assert.equal(escaped.status, 1);
});

test('the history search finds a Codex sub-agent by its id, also beside a mistyped path', (t) => {
  const { env } = sandbox(t);
  const codexHome = path.join(env.HOME, '.codex');
  const day = path.join(codexHome, 'sessions', '2026', '12', '26');
  fs.mkdirSync(day, { recursive: true });
  const row = (type, payload) => `${JSON.stringify({ timestamp: '2026-12-26T11:00:00.000Z', type, payload })}\n`;
  fs.writeFileSync(path.join(day, 'rollout-2026-12-26T12-00-00-child-0001.jsonl'), row('session_meta', { id: 'child-0001' })
    + row('response_item', { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'The code is KIWI.' }] }));
  const search = (...args) => spawnSync(process.execPath, [HISTORY, '--runtime', 'codex', '--session', 'child-0001', ...args], {
    env: { ...env, CODEX_HOME: codexHome }, encoding: 'utf8',
  });
  for (const args of [[], ['--transcript', path.join(day, 'mistyped-child-0001.jsonl')]]) {
    const found = search(...args, '--search', 'kiwi');
    assert.match(found.stdout, /code is KIWI/, found.stderr);
  }
  assert.match(search('--search', 'kiwi and four other fruits').stdout, /0 matching.*\n.*fewer words/);
});

test('the point is 400k, and a smaller window pulls it below its compaction', () => {
  const past = (fillTokens, windowTokens) => subagent.pastHandoverPoint({ fillTokens, windowTokens, env: {} });
  assert.deepEqual([past(399999, 1000000), past(400000, 1000000)], [false, true]);
  assert.deepEqual([past(219639, 258400), past(219640, 258400)], [false, true]);
  const reserved = (fillTokens) => subagent.pastHandoverPoint({
    fillTokens, windowTokens: 200000, reserve: subagent.OUTPUT_RESERVE, env: {},
  });
  assert.deepEqual([reserved(142799), reserved(142800)], [false, true], 'before the output reserve');
});

test('Codex asks a full sub-agent and tells its parent once, with only the sub-agent switch on', (t) => {
  const { env } = sandbox(t);
  const day = path.join(env.HOME, '2026', '12', '26');
  fs.mkdirSync(day, { recursive: true });
  const parentLog = path.join(day, 'rollout-parent-session-0001.jsonl');
  const childLog = path.join(day, 'rollout-x-child-0001.jsonl');
  const line = (payload) => `${JSON.stringify({ type: 'event_msg', payload })}\n`;
  fs.writeFileSync(parentLog, '');
  fs.writeFileSync(childLog, line({
    type: 'token_count',
    info: { last_token_usage: { input_tokens: 900 }, model_context_window: 258400 },
  }));
  const run = (payload) => spawnSync(process.execPath, [path.resolve(__dirname, '../codex/handover-context-nudge.mjs')], {
    env: { ...env, SYSTEM_SESSION_HANDOVER_ENABLED: '0' },
    input: JSON.stringify({ hook_event_name: 'PostToolUse', session_id: SESSION_ID, transcript_path: parentLog, ...payload }),
    encoding: 'utf8',
  }).stdout;
  const asked = run({ agent_id: 'child-0001' });
  assert.match(asked, /context window is nearly full/);
  assert.match(asked, /--runtime codex --session 'child-0001' --search/, 'no long path to copy');
  assert.equal(run({}), '', 'the sub-agent still runs');
  fs.appendFileSync(childLog, line({
    type: 'task_complete',
    last_agent_message: `${subagent.MARKER}\n[subagent-handover] continuation 2\n## Done`,
  }));
  assert.match(run({}), /continuation 3/);
  assert.equal(run({}), '', 'told once');
});

test('Vibe asks a full sub-agent and tells its parent once, with only the sub-agent switch on', async (t) => {
  const { env } = sandbox(t);
  const transcript = path.join(env.HOME, 'child');
  const generation = path.join(transcript, 'generations', 'g1');
  fs.mkdirSync(generation, { recursive: true });
  fs.mkdirSync(path.join(transcript, 'journal'));
  fs.writeFileSync(path.join(transcript, 'CURRENT'), JSON.stringify({ generation: 'g1' }));
  fs.writeFileSync(path.join(generation, 'runtime-state.json'), JSON.stringify({
    core_settings: { context: { model_facts: { compaction_threshold: 400000, context_window: 1048576 } } },
  }));
  fs.writeFileSync(path.join(transcript, 'journal', '0000000000000001.jsonl'), `${JSON.stringify({
    type: 'action_result', payload: { result: { result: { usage: { input_tokens: 900 } } } },
  })}\n`);
  const { buildHandoverContextPart } = await import('../vibe/handover-parts.mjs');
  const vibeEnv = { ...env, SYSTEM_SESSION_HANDOVER_ENABLED: '0' };
  const post = (payload) => buildHandoverContextPart({ hook_event_name: 'post_tool', cwd: env.HOME, ...payload }, { env: vibeEnv });
  assert.match(await post({ session_id: 'child-0002', parent_session_id: SESSION_ID, transcript_path: transcript }), /nearly full/);
  const back = { session_id: SESSION_ID, transcript_path: '' };
  assert.equal(await post({ ...back, tool_input: { task: subagent.MARKER } }), '', 'the note inside a task');
  assert.equal(await post({ ...back, tool_response: { text: subagent.MARKER } }), '', 'a quoted marker without the lookup line');
  // Asked first, so it stands before the returning sub-agent in the state folder.
  assert.ok(subagent.claimRequest('child-0001', { continuation: null, parent: SESSION_ID }, vibeEnv));
  const note = `${subagent.MARKER}\n## Lookup\nnode x --session 'child-0002' --search 'words'`;
  const told = await post({ ...back, tool_response: { text: note } });
  assert.match(told, /Sub-agent child-0002 was asked/, 'the sub-agent that returned is the one named');
  assert.match(told, /continuation 1/);
  assert.equal(await post({ ...back, tool_response: { text: note } }), '', 'told once');
});

test('a parent is told to stop after the last continuation', () => {
  const text = subagent.parentReminder({ agentId: 'a', continuation: subagent.MAX_CONTINUATIONS });
  assert.match(text, /Do not start another sub-agent/);
});
