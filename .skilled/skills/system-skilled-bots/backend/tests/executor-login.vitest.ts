// ───────────────────────────────────────────────────────────────────
// MODULE: Executor Login Tests
// ───────────────────────────────────────────────────────────────────
//
// A login on a host with no keychain is proved only by one model round trip,
// so every case here runs the real bot dispatch against a fake executor put
// first on PATH, with HOME an empty folder. No case reaches a real executor,
// a real account or the network, and no fake is ever handed a real token.

import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { parseExecutorConfig } from '../engine/executor-config.js';
import { parseDefinition } from '../lib/definition.js';
import {
  dispatchHeadless,
  probeExecutorLogin,
  METERED_KEY_IN_RUN,
  METERED_KEYS,
  meteredKeyRefusal,
  VIBE_METERED_KEY,
  withLoginToken,
} from '../lib/dispatch.js';
import { firstRunSteps, scheduledProbeEnv } from '../lib/first-run-setup.js';
import { setSecret } from '../lib/secrets.js';
import { EXECUTOR_LOGIN_STEP, executorLoginStep, NO_EXECUTORS, probeLogins, runSteps } from '../lib/setup-steps.js';
import { CHANNEL_BOTS_CLI, runBots, temporaryStateRoot } from './channel-support.js';
import { filesUnder } from './runner-support.js';
import { cleanupTemp, tempDir, tempRepo, writeConfig } from './support.js';

import type { BuiltCommand } from '../lib/dispatch.js';
import type { FirstRunOptions } from '../lib/first-run-setup.js';
import type { LoginProbeOutcome } from '../lib/setup-steps.js';

afterEach(cleanupTemp);

const IDENTITY = 'acme/tool';
const STUB_VIBE = resolve(import.meta.dirname, 'fixtures', 'stub-executor');
// The guard's ancestry read would see the session running this suite, so a probe is told it has no ancestors.
const NO_ANCESTRY = { ancestryCmdlines: [], statePaths: [] };
const MARKER = 'marker-credential-7f3c9a1e5b2d4c6a';

/** A host-side provider value the scheduler holds, which the probe environment keeps. */
const GATEWAY_VALUE = 'host-gateway-value';

// ───────────────────────────────────────────────────────────────────
// FAKE EXECUTORS
// ───────────────────────────────────────────────────────────────────

/** The sum the fixed prompt asks for, as a fake works it out from the prompt. */
const ANSWER_LINE = "const sum = prompt.match(/What is (\\d+) plus (\\d+)/); const word = sum ? String(Number(sum[1]) + Number(sum[2])) : '';";

/**
 * A fake claude. `auth status` always passes, the way a status command can on a host whose
 * login a prompt then refuses. A prompt is answered only when the variable it checks is set.
 */
function claudeScript(opts: { answers: 'token' | 'never' | 'token-or-key' | 'echo' | 'keychain' }): string {
  const loggedIn = {
    token: 'Boolean(process.env.CLAUDE_CODE_OAUTH_TOKEN)',
    // A macOS Keychain login is found only when the account's USER and LOGNAME are set.
    keychain: 'Boolean(process.env.USER && process.env.LOGNAME)',
    never: 'false',
    'token-or-key': 'Boolean(process.env.CLAUDE_CODE_OAUTH_TOKEN || process.env.ANTHROPIC_API_KEY)',
    echo: 'true',
  }[opts.answers];
  return [
    "'use strict';",
    'const args = process.argv.slice(2);',
    "if (args.includes('--version')) { process.stdout.write('2.0.0 (fake)\\n'); process.exit(0); }",
    "if (args[0] === 'auth' && args[1] === 'status') { process.stdout.write('Logged in\\n'); process.exit(0); }",
    "const prompt = String(args[args.indexOf('-p') + 1] || '');",
    ANSWER_LINE,
    `const loggedIn = ${loggedIn};`,
    "if (!loggedIn) { process.stdout.write(JSON.stringify({ type: 'result', session_id: 'fake-session', subtype: 'error', is_error: true, result: 'Not logged in · Please run /login' }) + '\\n'); process.exit(1); }",
    // An echo fake exits clean with the prompt as its answer, the way a quoted refusal would.
    `const answer = ${opts.answers === 'echo' ? 'prompt' : 'word'};`,
    "process.stdout.write(JSON.stringify({ type: 'result', session_id: 'fake-session', subtype: 'success', is_error: false, result: answer }) + '\\n');",
  ].join('\n');
}

/**
 * A fake codex that answers when its home holds a copied auth.json or an OpenAI key is set, and
 * echoes the credential on stderr to prove the probe never keeps output. It writes its arguments to `argvFile`
 * and its TMPDIR beside it.
 */
function codexScript(argvFile: string): string {
  return [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "if (process.argv.includes('--version')) { process.stdout.write('codex-cli 0.0.0-fake\\n'); process.exit(0); }",
    `fs.writeFileSync(${JSON.stringify(argvFile)}, JSON.stringify(process.argv.slice(2)));`,
    `fs.writeFileSync(${JSON.stringify(`${argvFile}.tmpdir`)}, String(process.env.TMPDIR));`,
    "const prompt = fs.readFileSync(0, 'utf8');",
    ANSWER_LINE,
    "const auth = path.join(process.env.CODEX_HOME || '/nonexistent', 'auth.json');",
    "if (!fs.existsSync(auth) && !process.env.OPENAI_API_KEY) { process.stderr.write('Error: not logged in. Run codex login.\\n'); process.exit(1); }",
    "const secret = fs.existsSync(auth) ? fs.readFileSync(auth, 'utf8') : String(process.env.OPENAI_API_KEY);",
    "process.stderr.write('using ' + secret + '\\n');",
    "process.stdout.write(word + '\\n');",
  ].join('\n');
}

/** A fake claude that never answers, so only the bound ends it. */
const HUNG_SCRIPT = [
  "'use strict';",
  "if (process.argv.includes('--version')) { process.stdout.write('2.0.0 (fake)\\n'); process.exit(0); }",
  'setInterval(() => {}, 1000);',
].join('\n');

/** A bin folder holding one fake executor under its binary name, launched by this Node. */
function fakeBin(name: string, script: string): string {
  const bin = tempDir('bots-login-bin-');
  writeFileSync(join(bin, `${name}.cjs`), script);
  writeFileSync(join(bin, name), `#!/bin/sh\nexec "${process.execPath}" "$(dirname "$0")/${name}.cjs" "$@"\n`);
  chmodSync(join(bin, name), 0o755);
  return bin;
}

/** The environment a probe starts from: the fake first on PATH and HOME an empty folder. */
function probeEnv(bin: string, extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  return { PATH: `${bin}:/usr/bin:/bin`, HOME: tempDir('bots-login-home-'), TMPDIR: tempDir('bots-login-tmp-'), ...extra };
}

function claudeExecutor() {
  return parseExecutorConfig({ kind: 'cli-claude-code', sandboxMode: 'read-only', timeoutSeconds: 60 });
}

/** A checkout with one codex bot, a fake codex and the setup options a probe reads. */
function codexSetupWorld(input: {
  scheduler: (codexHome: string) => Record<string, string> | null;
  authFile: boolean;
  shell?: Record<string, string>;
}) {
  const checkoutRoot = tempRepo();
  writeConfig(checkoutRoot, { identity: IDENTITY });
  mkdirSync(join(checkoutRoot, 'bots', 'probe'), { recursive: true });
  writeFileSync(
    join(checkoutRoot, 'bots', 'probe', 'BOT.md'),
    ['---', 'id: probe', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', 'sandbox: workspace-write', '---', 'Count the notes.', ''].join('\n'),
  );
  const codexHome = tempDir('bots-login-codex-');
  if (input.authFile) writeFileSync(join(codexHome, 'auth.json'), JSON.stringify({ tokens: { access_token: MARKER } }));
  const argvFile = join(tempDir('bots-login-argv-'), 'argv.json');
  const stateRoot = tempDir('bots-login-state-');
  const lines: string[] = [];
  const confirms: string[][] = [];
  const env = { ...probeEnv(fakeBin('codex', codexScript(argvFile))), ...(input.shell ?? {}) };
  const options = {
    stateRoot,
    identity: IDENTITY,
    writeIdentity: false,
    checkoutRoot,
    skilledTree: tempDir('bots-login-tree-'),
    configTree: null,
    actor: 'tester',
    io: {
      out: (line: string) => lines.push(line),
      confirm: async (commands: string[]) => {
        confirms.push(commands);
        return true;
      },
      ask: async () => '',
      promptSecret: async () => null,
      runInteractive: () => 0,
    },
    host: {
      env,
      run: () => ({ status: 0, stdout: '', stderr: '' }),
      now: () => new Date('2026-12-12T10:00:00Z'),
      sleep: async () => {},
      randomHex: (bytes: number) => '0'.repeat(bytes * 2),
      fetch: async () => {
        throw new Error('no network in tests');
      },
    },
    jobs: { installed: () => false, install: () => ({ ok: true, value: null }), enable: () => ({ ok: true, value: null }), uninstall: () => ({ ok: true, value: null }) },
    checker: () => ({ exitCode: 0, lines: [] }),
    fonts: { platform: 'linux', folders: [] },
    // The scheduler hands every job this world's TMPDIR, so the probe's private folder lands where the test can see it.
    schedulerEnv: () => {
      const scheduler = input.scheduler(codexHome);
      return scheduler === null ? null : { TMPDIR: String(env.TMPDIR), ...scheduler };
    },
  } as unknown as FirstRunOptions;
  return { checkoutRoot, stateRoot, lines, confirms, argvFile, options, env };
}

/** The setup table's login step for a world. */
function loginStep(options: FirstRunOptions) {
  const step = firstRunSteps(options).find((candidate) => candidate.id === EXECUTOR_LOGIN_STEP);
  if (step === undefined) throw new Error('no executor-login step');
  return step;
}

// ───────────────────────────────────────────────────────────────────
// THE ROUND TRIP
// ───────────────────────────────────────────────────────────────────

describe('a login is proved by one round trip with HOME an empty folder', () => {
  it('passes for claude with the setup token and fails with not logged in without it', async () => {
    const bin = fakeBin('claude', claudeScript({ answers: 'token' }));
    const cwd = tempDir('bots-login-cwd-');

    const withToken = await probeExecutorLogin({
      executor: claudeExecutor(),
      cwd,
      parentEnv: probeEnv(bin, { CLAUDE_CODE_OAUTH_TOKEN: MARKER }),
      metered: false,
      guard: NO_ANCESTRY,
    });
    expect(withToken).toMatchObject({ kind: 'cli-claude-code', ok: true, detail: 'ok' });

    const without = await probeExecutorLogin({ executor: claudeExecutor(), cwd, parentEnv: probeEnv(bin), metered: false, guard: NO_ANCESTRY });
    expect(without).toMatchObject({ kind: 'cli-claude-code', ok: false, detail: 'not logged in' });
  }, 60_000);

  it('fails a clean exit that only echoes the prompt back', async () => {
    const bin = fakeBin('claude', claudeScript({ answers: 'echo' }));
    const echoed = await probeExecutorLogin({ executor: claudeExecutor(), cwd: tempDir('bots-login-cwd-'), parentEnv: probeEnv(bin), metered: false, guard: NO_ANCESTRY });
    expect(echoed).toMatchObject({ kind: 'cli-claude-code', ok: false, detail: 'no answer word' });
  }, 60_000);

  it('fails a fake whose status command passes while its prompt is refused', async () => {
    const bin = fakeBin('claude', claudeScript({ answers: 'never' }));
    const env = probeEnv(bin, { CLAUDE_CODE_OAUTH_TOKEN: MARKER });
    // The status command says logged in, which is exactly what the probe must not trust.
    const status = spawnSync(join(bin, 'claude'), ['auth', 'status'], { env, encoding: 'utf8' });
    expect(status.status).toBe(0);
    expect(status.stdout).toContain('Logged in');

    const probed = await probeExecutorLogin({ executor: claudeExecutor(), cwd: tempDir('bots-login-cwd-'), parentEnv: env, metered: false, guard: NO_ANCESTRY });
    expect(probed.ok).toBe(false);
    expect(probed.detail).toBe('not logged in');
  }, 60_000);

  it('reports timeout for an executor that never answers, inside the bound', async () => {
    const bin = fakeBin('claude', HUNG_SCRIPT);
    const started = Date.now();
    const probed = await probeExecutorLogin({
      executor: claudeExecutor(),
      cwd: tempDir('bots-login-cwd-'),
      parentEnv: probeEnv(bin, { CLAUDE_CODE_OAUTH_TOKEN: MARKER }),
      metered: false,
      boundSeconds: 1,
      guard: NO_ANCESTRY,
    });
    expect(probed).toMatchObject({ ok: false, detail: 'timeout' });
    // One second of bound plus the kill grace, never the minutes a hung child would hold.
    expect(Date.now() - started).toBeLessThan(20_000);
  }, 60_000);

  it('fills the claude token from the vault, and an exported token wins', () => {
    const stateRoot = tempDir('bots-login-state-');
    const set = setSecret({ stateRoot, identity: IDENTITY, name: 'claude-code-oauth-token', value: MARKER, store: 'file', setBy: 'tester' });
    expect(set.ok).toBe(true);
    const vault = { stateRoot, identity: IDENTITY, options: { env: {} } };

    expect(withLoginToken('cli-claude-code', { HOME: '/empty' }, vault).CLAUDE_CODE_OAUTH_TOKEN).toBe(MARKER);
    const exported = `${MARKER}-exported`;
    expect(withLoginToken('cli-claude-code', { CLAUDE_CODE_OAUTH_TOKEN: exported }, vault).CLAUDE_CODE_OAUTH_TOKEN).toBe(exported);
    // Another kind's login is a file in its own home or a host key, so the vault adds nothing to it.
    expect(withLoginToken('cli-codex', { HOME: '/empty' }, vault)).toEqual({ HOME: '/empty' });
    // A vault with no token leaves the environment as it was.
    expect(withLoginToken('cli-claude-code', { HOME: '/empty' }, { stateRoot: tempDir('bots-login-state-'), identity: IDENTITY })).toEqual({ HOME: '/empty' });
  });
});

// ───────────────────────────────────────────────────────────────────
// THE VIBE GUARD
// ───────────────────────────────────────────────────────────────────

describe('a Vibe run never uses a plain Mistral key unless the bot chose it', () => {
  const vibe = parseExecutorConfig({ kind: 'cli-mistral-vibe', model: 'deepseek-flash', sandboxMode: 'read-only', timeoutSeconds: 60 });

  function dispatchInput(platform: NodeJS.Platform, metered: boolean) {
    const folder = tempDir('bots-vibe-run-');
    writeFileSync(join(folder, 'state.jsonl'), '');
    return {
      executor: vibe,
      prompt: 'Count the notes.',
      cwd: tempDir('bots-vibe-cwd-'),
      runId: 'vibe-guard-run',
      parentEnv: { PATH: `${STUB_VIBE}:${dirname(process.execPath)}:/usr/bin:/bin`, HOME: tempDir('bots-vibe-home-'), TMPDIR: tempDir('bots-vibe-tmp-'), MISTRAL_API_KEY: MARKER },
      boundSeconds: 30,
      boundIsBudget: false,
      stateLogPath: join(folder, 'state.jsonl'),
      receiptDir: join(folder, 'receipts'),
      stdoutLogPath: join(folder, 'stdout.log'),
      guard: NO_ANCESTRY,
      platform,
      metered,
    };
  }

  it('refuses vibe-metered-key on linux before any child starts', async () => {
    const outcome = await dispatchHeadless(dispatchInput('linux', false));
    expect(outcome).toMatchObject({ clean: false, reason: VIBE_METERED_KEY, dispatched: false });
  });

  it('dispatches on linux once the bot opts in', async () => {
    const outcome = await dispatchHeadless(dispatchInput('linux', true));
    expect(outcome.reason, JSON.stringify(outcome)).not.toBe(VIBE_METERED_KEY);
    expect(outcome.dispatched, JSON.stringify(outcome)).toBe(true);
  }, 60_000);

  it('starts on a host without the macOS keychain program on the key alone, and never without a key', async () => {
    const seen = join(tempDir('bots-vibe-seen-'), 'key');
    const stub = JSON.stringify(join(STUB_VIBE, 'vibe-stub.cjs'));
    const bin = fakeBin('vibe', `require('node:fs').writeFileSync(${JSON.stringify(seen)}, process.env.MISTRAL_API_KEY ? 'set' : 'absent');\nrequire(${stub});`);
    // The keychain probe answers as it does with no sign-in, on macOS and on Linux alike.
    writeFileSync(join(bin, 'security'), '#!/bin/sh\nexit 44\n', { mode: 0o755 });
    const run = (key: string) => {
      const input = dispatchInput('linux', true);
      input.parentEnv.PATH = `${bin}:${input.parentEnv.PATH}`;
      input.parentEnv.MISTRAL_API_KEY = key;
      return dispatchHeadless(input);
    };
    const blank = await run(' ');
    expect(blank).toMatchObject({ clean: false, reason: 'executor-unavailable', dispatched: false });
    const outcome = await run(MARKER);
    expect(outcome.dispatched, JSON.stringify(outcome)).toBe(true);
    expect(readFileSync(seen, 'utf8')).toBe('set');
  }, 60_000);

  it('runs on the plan sign-in in the home of a Linux host, with no key and no copy of the sign-in', async () => {
    const bin = tempDir('bots-vibe-plan-bin-');
    writeFileSync(join(bin, 'security'), '#!/bin/sh\nexit 44\n', { mode: 0o755 });
    const input = dispatchInput('linux', false);
    const { MISTRAL_API_KEY: _key, ...keyless } = input.parentEnv;
    const home = join(keyless.HOME, '.vibe');
    mkdirSync(home);
    writeFileSync(join(home, 'oidc_tokens.json'), MARKER);
    writeFileSync(join(home, 'auth_mechanism.json'), '{"mechanism":"oidc"}');
    const fanout = createRequire(import.meta.url)('../engine/fanout-run.cjs') as { buildLineageCommand: (...args: unknown[]) => BuiltCommand };
    const outcome = await dispatchHeadless({
      ...input,
      // An inherited choice for an API key must not reach the child.
      parentEnv: { ...keyless, PATH: `${bin}:${keyless.PATH}`, VIBE_AUTH_MECHANISM: 'api_key' },
      // The real builder, told the platform, so the Linux path runs on a Mac too.
      buildCommand: ({ prompt, env, lineageDir }) => fanout.buildLineageCommand(
        { kind: 'cli-mistral-vibe', model: 'deepseek-flash' }, prompt, 'read-only', 'default',
        { env, lineageDir, platform: 'linux', allowProviderKey: true },
      ),
    });
    expect(outcome.dispatched, JSON.stringify(outcome)).toBe(true);
    const receipt = JSON.parse(readFileSync(join(keyless.HOME, 'stub-receipts', 'vibe-guard-run.json'), 'utf8')) as { env: Record<string, string> };
    expect(receipt.env).toMatchObject({ VIBE_HOME: home, VIBE_AUTH_MECHANISM: '' });
    expect(receipt.env).not.toHaveProperty('MISTRAL_API_KEY');
    expect(readFileSync(join(home, 'oidc_tokens.json'), 'utf8')).toBe(MARKER);
    for (const file of [...filesUnder(input.receiptDir), input.stdoutLogPath, input.stateLogPath]) {
      expect(readFileSync(file, 'utf8'), file).not.toContain(MARKER);
    }
  }, 60_000);

  it('starts the macOS child without the key, so the sign-in answers, and keeps it once the bot opts in', async () => {
    const seen = join(tempDir('bots-vibe-seen-'), 'key');
    const stub = JSON.stringify(join(STUB_VIBE, 'vibe-stub.cjs'));
    const bin = fakeBin('vibe', `require('node:fs').writeFileSync(${JSON.stringify(seen)}, process.env.MISTRAL_API_KEY ? 'set' : 'absent');\nrequire(${stub});`);
    const keySeen = async (metered: boolean) => {
      const input = dispatchInput('darwin', metered);
      input.parentEnv.PATH = `${bin}:${input.parentEnv.PATH}`;
      const outcome = await dispatchHeadless(input);
      expect(outcome.dispatched, JSON.stringify(outcome)).toBe(true);
      // The caller's own environment is never changed.
      expect(input.parentEnv.MISTRAL_API_KEY).toBe(MARKER);
      return readFileSync(seen, 'utf8');
    };
    expect(await keySeen(false)).toBe('absent');
    expect(await keySeen(true)).toBe('set');
  }, 60_000);

  it("refuses each metered key only where the kind's child would see it, and never once the bot opts in", () => {
    const vibeKey = { MISTRAL_API_KEY: MARKER };
    expect(meteredKeyRefusal({ kind: 'cli-mistral-vibe', env: vibeKey, platform: 'darwin', metered: false })).toBeNull();
    expect(meteredKeyRefusal({ kind: 'cli-mistral-vibe', env: {}, platform: 'linux', metered: false })).toBeNull();
    expect(meteredKeyRefusal({ kind: 'cli-mistral-vibe', env: vibeKey, platform: 'linux', metered: false })?.reason).toBe(VIBE_METERED_KEY);
    // Each metered name with the kind whose child the allowlist hands it to.
    const reaching: Array<[string, string]> = [
      ['ANTHROPIC_API_KEY', 'cli-claude-code'],
      ['ANTHROPIC_AUTH_TOKEN', 'cli-claude-code'],
      ['AZURE_OPENAI_API_KEY', 'cli-codex'],
      ['CODEX_API_KEY', 'cli-codex'],
      ['OPENAI_API_KEY', 'cli-codex'],
      ['MISTRAL_API_KEY', 'cli-mistral-vibe'],
    ];
    expect(reaching.map(([name]) => name).sort()).toEqual([...METERED_KEYS].sort());
    for (const [name, kind] of reaching) {
      const env = { [name]: MARKER };
      const refused = meteredKeyRefusal({ kind, env, platform: 'linux', metered: false });
      expect(refused?.reason, name).toBe(kind === 'cli-mistral-vibe' ? VIBE_METERED_KEY : METERED_KEY_IN_RUN);
      expect(refused?.detail, name).toContain(name);
      expect(refused?.detail, name).not.toContain(MARKER);
      expect(meteredKeyRefusal({ kind, env, platform: 'linux', metered: true }), name).toBeNull();
      // A kind whose child the allowlist never hands this key bills nothing through it.
      expect(meteredKeyRefusal({ kind: 'cli-pi', env, platform: 'linux', metered: false }), name).toBeNull();
    }
  });

  it('reads metered: true from a definition and refuses any other value', () => {
    const bot = (line: string) => ['---', 'id: talker', 'trigger: {kind: manual}', 'runtime: {kind: cli-mistral-vibe}', line, '---', 'Talk.', ''].join('\n');
    const on = parseDefinition(bot('metered: true'));
    expect(on.ok && on.value.metered).toBe(true);
    const off = parseDefinition(bot('memory: true'));
    expect(off.ok && off.value.metered).toBe(false);
    expect(parseDefinition(bot('metered: yes-please'))).toMatchObject({ ok: false, reason: 'metered-invalid' });
  });
});

// ───────────────────────────────────────────────────────────────────
// THE SETUP STEP
// ───────────────────────────────────────────────────────────────────

describe('the executor-login step', () => {
  it('passes with no executors in use and probes nothing', async () => {
    const lines: string[] = [];
    let probed = 0;
    const step = executorLoginStep({
      kinds: () => [],
      probe: async (kind) => {
        probed += 1;
        return { kind, ok: true, detail: 'ok' };
      },
      confirm: async () => true,
      out: (line) => lines.push(line),
      recorded: () => undefined,
    });
    expect(await step.check()).toEqual({ state: 'skipped', detail: NO_EXECUTORS });
    expect(await step.apply()).toMatchObject({ state: 'skipped', detail: NO_EXECUTORS });
    expect(lines).toEqual([`bots: ${NO_EXECUTORS}`]);
    expect(probed).toBe(0);
  });

  it('probes every kind after one fails and names each result on its own line', async () => {
    const lines: string[] = [];
    const answers: Record<string, LoginProbeOutcome> = {
      'cli-claude-code': { kind: 'cli-claude-code', ok: false, detail: 'not logged in' },
      'cli-codex': { kind: 'cli-codex', ok: true, detail: 'ok' },
      'cli-pi': { kind: 'cli-pi', ok: false, detail: 'timeout' },
    };
    const results = await probeLogins(Object.keys(answers), async (kind) => answers[kind] as LoginProbeOutcome, (line) => lines.push(line));
    expect(results.map((result) => result.ok)).toEqual([false, true, false]);
    expect(lines).toEqual([
      'bots: login cli-claude-code: failed (not logged in)',
      'bots: login cli-codex: ok',
      'bots: login cli-pi: failed (timeout)',
    ]);

    const step = executorLoginStep({
      kinds: () => Object.keys(answers),
      probe: async (kind) => answers[kind] as LoginProbeOutcome,
      confirm: async () => true,
      out: () => {},
      recorded: () => undefined,
    });
    expect(await step.apply()).toEqual({ state: 'failed', detail: 'cli-claude-code: not logged in; cli-pi: timeout' });
  });

  it('runs the real probe read-only from the setup table, records the proof and writes no credential anywhere', async () => {
    const world = codexSetupWorld({ scheduler: (codexHome) => ({ CODEX_HOME: codexHome }), authFile: true });
    const step = loginStep(world.options);
    expect(firstRunSteps(world.options).at(-1)?.id).toBe(EXECUTOR_LOGIN_STEP);
    expect(await step.check()).toEqual({ state: 'missing', detail: 'not proven: cli-codex' });
    // The world's own TMPDIR, which no other process shares.
    const probeFolders = () => readdirSync(String(world.env.TMPDIR)).filter((name) => name.startsWith('skilled-bot-login-'));
    expect(probeFolders()).toEqual([]);

    const outcome = await runSteps({ stateRoot: world.stateRoot, identity: IDENTITY, scope: 'first-run', steps: [step], now: () => new Date('2026-12-12T10:00:00Z') });
    expect(outcome).toEqual({ kind: 'done' });
    expect(world.confirms).toEqual([['send one test prompt to cli-codex']]);
    expect(world.lines).toEqual(['bots: login cli-codex: ok']);
    expect(await step.check()).toEqual({ state: 'done', detail: 'proven for cli-codex@codex-cli%200.0.0-fake' });
    // The bot asks for workspace-write, and the probe still runs read-only.
    const argv = JSON.parse(readFileSync(world.argvFile, 'utf8')) as string[];
    expect(argv[argv.indexOf('--sandbox') + 1]).toBe('read-only');
    // The child ran with the world's TMPDIR, so the folder checked below is the one the probe used.
    expect(readFileSync(`${world.argvFile}.tmpdir`, 'utf8')).toBe(String(world.env.TMPDIR));

    // The fake printed the credential on stderr; nothing the walk wrote may hold it.
    for (const file of [...filesUnder(world.stateRoot), ...filesUnder(join(world.checkoutRoot, 'bots'))]) {
      expect(readFileSync(file, 'utf8'), file).not.toContain(MARKER);
    }
    expect(world.lines.join('\n')).not.toContain(MARKER);
    // The probe's private folder, where the child's output landed, is gone once the probe returns.
    expect(probeFolders()).toEqual([]);
  }, 60_000);

  it('returns to missing after a changed tool version until the login is proven again', async () => {
    let version: string | null = '1.2.3';
    const holder: { entry: { state: 'done'; by: 'setup'; at: string; detail: string; undo: null } | undefined } = { entry: undefined };
    const step = executorLoginStep({
      kinds: () => ['cli-codex'],
      versions: () => ({ 'cli-codex': version }),
      probe: async (kind) => ({ kind, ok: true, detail: 'ok' }),
      confirm: async () => true,
      out: () => {},
      recorded: () => holder.entry,
    });

    const proven = await step.apply();
    expect(proven).toEqual({ state: 'done', detail: 'proven for cli-codex@1.2.3', undo: null });
    if (proven.detail === null) throw new Error('no proven detail');
    holder.entry = { state: 'done', by: 'setup', at: '2026-12-12T10:00:00.000Z', detail: proven.detail, undo: null };
    expect(await step.check()).toEqual({ state: 'done', detail: 'proven for cli-codex@1.2.3' });

    version = '1.2.4';
    expect(await step.check()).toEqual({ state: 'missing', detail: 'not proven: cli-codex' });

    const reproven = await step.apply();
    expect(reproven).toEqual({ state: 'done', detail: 'proven for cli-codex@1.2.4', undo: null });
    if (reproven.detail === null) throw new Error('no reproven detail');
    holder.entry = { state: 'done', by: 'setup', at: '2026-12-12T10:00:00.000Z', detail: reproven.detail, undo: null };
    expect(await step.check()).toEqual({ state: 'done', detail: 'proven for cli-codex@1.2.4' });

    // A tool whose version stops reading counts as a change too, so an earlier proof never carries over.
    version = null;
    expect(await step.check()).toEqual({ state: 'missing', detail: 'not proven: cli-codex' });
  });

  it('binds the proof to the starting version after a changed tool version lands during the probe', async () => {
    let version: string | null = '1.0';
    const holder: { entry: { state: 'done'; by: 'setup'; at: string; detail: string; undo: null } | undefined } = { entry: undefined };
    const step = executorLoginStep({
      kinds: () => ['cli-codex'],
      versions: () => ({ 'cli-codex': version }),
      probe: async (kind) => {
        version = '2.0';
        return { kind, ok: true, detail: 'ok' };
      },
      confirm: async () => true,
      out: () => {},
      recorded: () => holder.entry,
    });

    const proven = await step.apply();
    expect(proven).toEqual({ state: 'done', detail: 'proven for cli-codex@1.0', undo: null });
    if (proven.detail === null) throw new Error('no proven detail');
    holder.entry = { state: 'done', by: 'setup', at: '2026-12-12T10:00:00.000Z', detail: proven.detail, undo: null };
    expect(await step.check()).toEqual({ state: 'missing', detail: 'not proven: cli-codex' });
  });

  it('treats a throwing tool version reader as an unread version', async () => {
    const holder: { entry: { state: 'done'; by: 'setup'; at: string; detail: string; undo: null } | undefined } = {
      entry: { state: 'done', by: 'setup', at: '2026-12-12T10:00:00.000Z', detail: 'proven for cli-codex@1.2.3', undo: null },
    };
    const step = executorLoginStep({
      kinds: () => ['cli-codex'],
      versions: () => {
        throw new Error('reader broke');
      },
      probe: async (kind) => ({ kind, ok: true, detail: 'ok' }),
      confirm: async () => true,
      out: () => {},
      recorded: () => holder.entry,
    });

    expect(await step.check()).toEqual({ state: 'missing', detail: 'not proven: cli-codex' });
    expect(await step.apply()).toEqual({ state: 'done', detail: 'proven for cli-codex@unknown', undo: null });
  });

  it('never proves a login with a key only the setup shell exports', async () => {
    // The shell holds a key the fake would answer on, and the scheduler holds none, so a job could not log in.
    const world = codexSetupWorld({ scheduler: () => ({}), authFile: false, shell: { OPENAI_API_KEY: MARKER } });
    expect(await loginStep(world.options).apply()).toEqual({ state: 'failed', detail: 'cli-codex: not logged in' });
  }, 60_000);

  it('refuses the probe when a job would start with a metered key the bot did not choose', async () => {
    const world = codexSetupWorld({ scheduler: () => ({ OPENAI_API_KEY: MARKER }), authFile: false });
    expect(await loginStep(world.options).apply()).toEqual({ state: 'failed', detail: 'cli-codex: metered-key-in-run' });
  }, 60_000);

  it('builds the probe environment a scheduled claude run gets: no shell token or key, the vault token in', () => {
    const world = codexSetupWorld({ scheduler: () => ({ PROVIDER_API_KEY: GATEWAY_VALUE }), authFile: false, shell: { CLAUDE_CODE_OAUTH_TOKEN: `${MARKER}-shell`, ANTHROPIC_API_KEY: MARKER } });
    const without = scheduledProbeEnv(world.options, 'cli-claude-code', 'linux');
    expect(without?.CLAUDE_CODE_OAUTH_TOKEN).toBeUndefined();
    expect(without?.ANTHROPIC_API_KEY).toBeUndefined();
    expect(without?.PROVIDER_API_KEY).toBe(GATEWAY_VALUE);
    expect(without?.HOME).toBe(world.options.host.env.HOME);

    expect(setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'claude-code-oauth-token', value: MARKER, store: 'file', setBy: 'tester' }).ok).toBe(true);
    expect(scheduledProbeEnv(world.options, 'cli-claude-code')?.CLAUDE_CODE_OAUTH_TOKEN).toBe(MARKER);
    expect(scheduledProbeEnv({ ...world.options, schedulerEnv: () => null }, 'cli-claude-code')).toBeNull();
  });

  it('keeps the account variables launchd hands a macOS job, so a Keychain login answers, and drops every other shell export', async () => {
    const bin = fakeBin('claude', claudeScript({ answers: 'keychain' }));
    const account = { USER: 'tester', LOGNAME: 'tester', SHELL: '/bin/zsh', TMPDIR: tempDir('bots-login-tmp-'), __CF_USER_TEXT_ENCODING: '0x1F5:0x0:0x0' };
    // launchd has no environment of its own here, as on a laptop with nothing set through launchctl setenv.
    const world = codexSetupWorld({ scheduler: () => ({}), authFile: false, shell: { PATH: `${bin}:/usr/bin:/bin`, ...account, EDITOR: 'vim', ANTHROPIC_API_KEY: MARKER } });
    const parentEnv = scheduledProbeEnv(world.options, 'cli-claude-code', 'darwin');
    if (parentEnv === null) throw new Error('no probe environment');
    expect(parentEnv).toMatchObject(account);
    expect(parentEnv.EDITOR).toBeUndefined();
    expect(parentEnv.ANTHROPIC_API_KEY).toBeUndefined();
    const probed = await probeExecutorLogin({ executor: claudeExecutor(), cwd: tempDir('bots-login-cwd-'), parentEnv, metered: false, guard: NO_ANCESTRY });
    expect(probed).toMatchObject({ ok: true, detail: 'ok' });
    // A Linux user unit gets none of them from the shell.
    expect(scheduledProbeEnv(world.options, 'cli-claude-code', 'linux')?.USER).toBeUndefined();
  }, 60_000);

  it('fails a claude probe whose only login is a token the setup shell exports', async () => {
    const bin = fakeBin('claude', claudeScript({ answers: 'token-or-key' }));
    const world = codexSetupWorld({ scheduler: () => ({}), authFile: false, shell: { PATH: `${bin}:/usr/bin:/bin`, CLAUDE_CODE_OAUTH_TOKEN: MARKER, ANTHROPIC_API_KEY: MARKER } });
    const parentEnv = scheduledProbeEnv(world.options, 'cli-claude-code');
    if (parentEnv === null) throw new Error('no probe environment');
    const probed = await probeExecutorLogin({ executor: claudeExecutor(), cwd: tempDir('bots-login-cwd-'), parentEnv, metered: false, guard: NO_ANCESTRY });
    expect(probed).toMatchObject({ ok: false, detail: 'not logged in' });
  }, 60_000);
});

// ───────────────────────────────────────────────────────────────────
// THE --metered FLAG
// ───────────────────────────────────────────────────────────────────

/** The schedule verb body and the parser, loaded once from the CLI. */
const cli = createRequire(import.meta.url)(CHANNEL_BOTS_CLI) as {
  parseArgs: (argv: string[]) => Record<string, unknown>;
  scheduleVerb: (rt: unknown, parsed: Record<string, unknown>, checkoutRoot: string, skilledTree: string) => number;
};

describe('bots schedule install --metered', () => {
  it('hands --metered to the installer, and leaves it false without the flag', () => {
    const asked: Array<Record<string, unknown>> = [];
    const rt = {
      installer: {
        INSTALL_STEP_FAILED: 'install-step-failed',
        installSchedule: (input: Record<string, unknown>) => {
          asked.push(input);
          return { ok: false, reason: 'metered-key-in-unit', detail: 'stub' };
        },
      },
      runner: { EXIT_CODES: { refused: 4, runFailure: 1 } },
    };
    const write = process.stderr.write;
    process.stderr.write = (() => true) as typeof process.stderr.write;
    try {
      expect(cli.scheduleVerb(rt, cli.parseArgs(['schedule', 'install', 'digest', '--metered']), '/checkout', '/tree')).toBe(4);
      expect(cli.scheduleVerb(rt, cli.parseArgs(['schedule', 'install', 'digest']), '/checkout', '/tree')).toBe(4);
    } finally {
      process.stderr.write = write;
    }
    expect(asked.map((input) => input.metered)).toEqual([true, false]);
  });

  it('refuses --metered on preview and uninstall before the runtime loads', () => {
    const world = temporaryStateRoot();
    for (const action of ['preview', 'uninstall']) {
      const run = runBots(world, ['schedule', action, 'digest', '--metered']);
      expect(run.status, action).toBe(2);
      expect(run.stderr, action).toContain(`bots: schedule ${action} takes no --metered`);
    }
  }, 60_000);
});

