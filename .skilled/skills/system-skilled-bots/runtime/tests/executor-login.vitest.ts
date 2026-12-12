// ───────────────────────────────────────────────────────────────────
// MODULE: Executor Login Tests
// ───────────────────────────────────────────────────────────────────
//
// A login on a host with no keychain is proved only by one model round trip,
// so every case here runs the real bot dispatch against a fake executor put
// first on PATH, with HOME an empty folder. No case reaches a real executor,
// a real account or the network, and no fake is ever handed a real token.

import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { parseExecutorConfig } from '../../../system-deep-loop/runtime/lib/deep-loop/executor-config.js';
import { parseDefinition } from '../lib/definition.js';
import {
  dispatchHeadless,
  probeExecutorLogin,
  VIBE_METERED_KEY,
  vibeMeteredKeyRefusal,
  withLoginToken,
} from '../lib/dispatch.js';
import { firstRunSteps } from '../lib/first-run-setup.js';
import { setSecret } from '../lib/secrets.js';
import { EXECUTOR_LOGIN_STEP, executorLoginStep, NO_EXECUTORS, probeLogins, runSteps } from '../lib/setup-steps.js';
import { filesUnder } from './runner-support.js';
import { cleanupTemp, tempDir, tempRepo, writeConfig } from './support.js';

import type { FirstRunOptions } from '../lib/first-run-setup.js';
import type { LoginProbeOutcome } from '../lib/setup-steps.js';

afterEach(cleanupTemp);

const IDENTITY = 'acme/tool';
const STUB_VIBE = resolve(import.meta.dirname, 'fixtures', 'stub-executor');
// The guard's ancestry read would see the session running this suite, so a probe is told it has no ancestors.
const NO_ANCESTRY = { ancestryCmdlines: [], statePaths: [] };
const MARKER = 'marker-credential-7f3c9a1e5b2d4c6a';

// ───────────────────────────────────────────────────────────────────
// FAKE EXECUTORS
// ───────────────────────────────────────────────────────────────────

/** The word the fixed prompt asks for, as a fake reads it back out of the prompt. */
const ANSWER_LINE = "const word = (prompt.match(/exactly one word: ([^.\\s]+)/) || [])[1] || '';";

/**
 * A fake claude. `auth status` always passes, the way a status command can on a host whose
 * login a prompt then refuses. A prompt is answered only when the variable it checks is set.
 */
function claudeScript(opts: { answers: 'token' | 'never' }): string {
  return [
    "'use strict';",
    'const args = process.argv.slice(2);',
    "if (args.includes('--version')) { process.stdout.write('2.0.0 (fake)\\n'); process.exit(0); }",
    "if (args[0] === 'auth' && args[1] === 'status') { process.stdout.write('Logged in\\n'); process.exit(0); }",
    "const prompt = String(args[args.indexOf('-p') + 1] || '');",
    ANSWER_LINE,
    `const loggedIn = ${opts.answers === 'token' ? "Boolean(process.env.CLAUDE_CODE_OAUTH_TOKEN)" : 'false'};`,
    "if (!loggedIn) { process.stdout.write(JSON.stringify({ type: 'result', subtype: 'error', is_error: true, result: 'Not logged in · Please run /login' }) + '\\n'); process.exit(1); }",
    "process.stdout.write(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: word }) + '\\n');",
  ].join('\n');
}

/** A fake codex that answers only when its home holds a copied auth.json, and echoes that file's text to prove the probe never keeps output. */
function codexScript(): string {
  return [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "if (process.argv.includes('--version')) { process.stdout.write('codex-cli 0.0.0-fake\\n'); process.exit(0); }",
    "const prompt = fs.readFileSync(0, 'utf8');",
    ANSWER_LINE,
    "const auth = path.join(process.env.CODEX_HOME || '/nonexistent', 'auth.json');",
    "if (!fs.existsSync(auth)) { process.stderr.write('Error: not logged in. Run codex login.\\n'); process.exit(1); }",
    "const secret = fs.readFileSync(auth, 'utf8');",
    "process.stderr.write('using ' + secret + '\\n');",
    "process.stdout.write(word + '\\n' + secret + '\\n');",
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

describe('a Vibe run off macOS never bills a plain Mistral key unless the bot chose it', () => {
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

  it('reads the platform, the key and the opt-in, and no other kind', () => {
    const env = { MISTRAL_API_KEY: MARKER };
    expect(vibeMeteredKeyRefusal({ kind: 'cli-mistral-vibe', env, platform: 'darwin', metered: false })).toBeNull();
    expect(vibeMeteredKeyRefusal({ kind: 'cli-mistral-vibe', env: {}, platform: 'linux', metered: false })).toBeNull();
    expect(vibeMeteredKeyRefusal({ kind: 'cli-codex', env, platform: 'linux', metered: false })).toBeNull();
    expect(vibeMeteredKeyRefusal({ kind: 'cli-mistral-vibe', env, platform: 'linux', metered: false })).not.toBeNull();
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

  it('runs the real probe from the setup table, records the proof and writes no credential anywhere', async () => {
    const checkoutRoot = tempRepo();
    writeConfig(checkoutRoot, { identity: IDENTITY });
    mkdirSync(join(checkoutRoot, 'bots', 'probe'), { recursive: true });
    writeFileSync(
      join(checkoutRoot, 'bots', 'probe', 'BOT.md'),
      ['---', 'id: probe', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', 'sandbox: read-only', '---', 'Count the notes.', ''].join('\n'),
    );
    const codexHome = tempDir('bots-login-codex-');
    writeFileSync(join(codexHome, 'auth.json'), JSON.stringify({ tokens: { access_token: MARKER } }));
    const stateRoot = tempDir('bots-login-state-');
    const lines: string[] = [];
    const confirms: string[][] = [];
    const env = probeEnv(fakeBin('codex', codexScript()), { CODEX_HOME: codexHome });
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
    } as unknown as FirstRunOptions;

    const step = firstRunSteps(options).find((candidate) => candidate.id === EXECUTOR_LOGIN_STEP);
    if (step === undefined) throw new Error('no executor-login step');
    expect(firstRunSteps(options).at(-1)?.id).toBe(EXECUTOR_LOGIN_STEP);
    expect(await step.check()).toEqual({ state: 'missing', detail: 'not proven: cli-codex' });

    const outcome = await runSteps({ stateRoot, identity: IDENTITY, scope: 'first-run', steps: [step], now: () => new Date('2026-12-12T10:00:00Z') });
    expect(outcome).toEqual({ kind: 'done' });
    expect(confirms).toEqual([['send one test prompt to cli-codex']]);
    expect(lines).toEqual(['bots: login cli-codex: ok']);
    expect(await step.check()).toEqual({ state: 'done', detail: 'proven for cli-codex' });

    // The fake printed the credential on stdout and stderr; nothing the walk wrote may hold it.
    for (const file of [...filesUnder(stateRoot), ...filesUnder(join(checkoutRoot, 'bots'))]) {
      expect(readFileSync(file, 'utf8'), file).not.toContain(MARKER);
    }
    expect(lines.join('\n')).not.toContain(MARKER);
    // The probe's private folder, where the child's output landed, is gone once the probe returns.
    expect(filesUnder(env.TMPDIR as string)).toEqual([]);
  }, 60_000);
});
