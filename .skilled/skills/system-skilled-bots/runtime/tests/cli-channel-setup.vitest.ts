// ───────────────────────────────────────────────────────────────────
// MODULE: CLI Channel Setup Tests
// ───────────────────────────────────────────────────────────────────
//
// The channel setup verb at its three boundaries: the bar a bot run meets,
// the plan a run with no tty prints and the typed yes a host change waits for.
// Every case calls the verb body in this process with a fetch that throws,
// because a spawned CLI cannot be handed one and a real setup run would
// install a formula and a launchd job on this machine. One case runs with a
// tty and answers the typed yes with a no, so it stops at the first step. The
// ntfy and Matrix probe cases alone hand in the real fetch, pointed at a fake
// server on a loopback port, and answer every yes with a no.

import { createHash } from 'node:crypto';
import { chmodSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join, relative } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { readChannelConfig } from '../lib/channel.js';
import { channelSteps } from '../lib/channel-setup.js';
import { setSecret } from '../lib/secrets.js';
import { STEP_STATES } from '../lib/setup-steps.js';
import { setupFile } from '../lib/state-root.js';
import { CHANNEL_BOTS_CLI, temporaryStateRoot } from './channel-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { AddressInfo } from 'node:net';
import type { Mock } from 'vitest';
import type { ChannelSetupOptions } from '../lib/channel-setup.js';
import type { TemporaryStateRoot } from './channel-support.js';

// ───────────────────────────────────────────────────────────────────
// 1. THE CLI UNDER TEST
// ───────────────────────────────────────────────────────────────────

/** A stream the verb body prints on, collected into a string by the caller. */
interface Renderer {
  write(text: string): void;
}

/** What one in-process channel run reads and writes. */
interface VerbIo {
  env: NodeJS.ProcessEnv;
  stdout: Renderer;
  stderr: Renderer;
  /** False for every case but the one that answers the typed yes with a no. */
  tty: boolean;
  /** Answers the typed yes from a string, so the one tty case needs no keyboard. */
  readLine?: () => string;
  fetch: typeof globalThis.fetch;
}

/** What the verb body under test asks the terminal around the typed yes. */
interface ConfirmIo {
  stdout: Renderer;
  stderr: Renderer;
  readLine(): string;
}

/** The three entry points this suite drives, loaded from the CLI. */
interface BotsCli {
  setupBarRefusal(argv: string[], env: NodeJS.ProcessEnv): string | null;
  confirmChange(commands: string[], io: ConfirmIo): boolean;
  runChannelVerb(argv: string[], transports: Record<string, unknown>, io: VerbIo): Promise<number>;
  CHANNEL_TRANSPORTS: Record<string, unknown>;
}

/**
 * The CLI's own setup surface, loaded once.
 *
 * A spawned CLI takes its tty and its fetch from the process, so every case
 * calls the verb body here instead and hands it both.
 */
const { setupBarRefusal, confirmChange, runChannelVerb, CHANNEL_TRANSPORTS } = createRequire(import.meta.url)(
  CHANNEL_BOTS_CLI,
) as BotsCli;

/** The line the setup bar writes for every form inside a bot run. */
const SETUP_BAR_LINE = 'bots: child-write-refused: setup runs no write inside a bot run';

/** The line every setup run without a tty ends with. */
const NEEDS_TTY_LINE = 'bots: setup-needs-tty: nothing changed';

/** One line of a text report: the step id, its state and the detail when there is one. */
const STEP_LINE = new RegExp(`^[a-z:-]+ (${STEP_STATES.join('|')})(: .*)?$`);

/** The five forms of the verb a bot run meets, the --check report included. */
const SETUP_SHAPES: readonly (readonly string[])[] = [
  ['channel', 'setup', 'telegram'],
  ['channel', 'setup', 'telegram', '--check'],
  ['channel', 'setup', 'telegram', '--remove'],
  ['channel', 'setup', '--bogus'],
  ['channel', 'setup'],
];

afterEach(cleanupTemp);

// ───────────────────────────────────────────────────────────────────
// 2. RUNNING THE VERB IN PROCESS
// ───────────────────────────────────────────────────────────────────

/** What one in-process channel run exited with and printed. */
interface VerbRun {
  code: number;
  stdout: string;
  stderr: string;
  /** Every call the fake fetch received, so a case proves no provider call was made. */
  fetch: Mock<() => Promise<Response>>;
}

/** What a run is told beyond the world it runs in. */
interface RunOptions {
  /** Added to the world's own environment, for the bot child markers and the fake brew. */
  env?: NodeJS.ProcessEnv;
  /** Puts the repo option before the verb, the shape a hand-typed command has. */
  repoFirst?: boolean;
  /** True only for the case that answers the typed yes, which stops at the first step. */
  tty?: boolean;
  /** The answer the typed yes reads, so no case waits on a keyboard. */
  readLine?: () => string;
  /** The fetch a probe uses, for the one case that probes a fake server on a loopback port. Every other case reaches no network. */
  fetch?: typeof globalThis.fetch;
}

/**
 * A fetch that throws on any call.
 *
 * Setup reaches a provider only through the fetch it is handed, so a run that
 * reached one fails here and a call count of zero proves none did.
 */
function noNetwork(): Mock<() => Promise<Response>> {
  return vi.fn((): Promise<Response> => {
    throw new Error('a setup run reached the network');
  });
}

/**
 * Run one channel argv in this process against a world's state root.
 *
 * The verb prints only to the two strings this collects, so a case reads what
 * an operator would see without spawning a process. The tty and the reader
 * that answers the typed yes are the caller's, so the one case that reaches a
 * prompt hands both in and every other case runs with no terminal.
 */
async function channelRun(world: TemporaryStateRoot, argv: readonly string[], options: RunOptions = {}): Promise<VerbRun> {
  let stdout = '';
  let stderr = '';
  const repo = ['--repo', world.checkoutRoot];
  const argvWithRepo = options.repoFirst === true ? [...repo, ...argv] : [...argv, ...repo];
  const fetch = noNetwork();
  const code = await runChannelVerb(argvWithRepo, CHANNEL_TRANSPORTS, {
    env: { ...world.env, ...(options.env ?? {}) },
    stdout: {
      write: (text: string): void => {
        stdout += text;
      },
    },
    stderr: {
      write: (text: string): void => {
        stderr += text;
      },
    },
    tty: options.tty === true,
    readLine: options.readLine,
    fetch: options.fetch ?? fetch,
  });
  return { code, stdout, stderr, fetch };
}

/**
 * Every file under a root, as its relative path and the sha256 of its bytes.
 *
 * Two snapshots compare a whole state root byte for byte, so a case proves a
 * read-only verb wrote no file and no value changed under one that already
 * existed.
 */
function snapshot(root: string): string[] {
  const rows: string[] = [];
  for (const path of filesBelow(root)) {
    const digest = createHash('sha256').update(readFileSync(path)).digest('hex');
    rows.push(`${relative(root, path)}\t${digest}`);
  }
  return rows.sort();
}

/** Every file under a folder, walked through its subfolders. */
function filesBelow(folder: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) found.push(...filesBelow(path));
    else found.push(path);
  }
  return found;
}

/**
 * The options one channel's step table reads.
 *
 * The table is only built here and never run, so every seam records nothing
 * and every command it could start answers without touching the host.
 */
function stepOptions(world: TemporaryStateRoot): ChannelSetupOptions {
  return {
    stateRoot: world.stateRoot,
    identity: world.identity,
    checkoutRoot: world.checkoutRoot,
    channel: 'telegram',
    actor: 'ada',
    io: {
      out: (): void => {},
      confirm: async (): Promise<boolean> => false,
      promptSecret: async (): Promise<string | null> => null,
      runInteractive: (): number | null => null,
    },
    host: {
      env: world.env,
      run: () => ({ status: 0, stdout: '', stderr: '' }),
      now: (): Date => new Date('2026-12-01T00:00:00.000Z'),
      sleep: async (): Promise<void> => {},
      randomHex: (bytes: number): string => 'ab'.repeat(bytes),
      fetch: async (): Promise<Response> => {
        throw new Error('a step check reached the network');
      },
    },
    jobs: {
      installed: (): boolean => false,
      install: () => ({ ok: true, value: null }),
      enable: () => ({ ok: true, value: null }),
      uninstall: () => ({ ok: true, value: null }),
    },
  };
}

/** The lines one run printed on a stream, with the trailing empty one dropped. */
function lines(printed: string): string[] {
  return printed.replace(/\n$/, '').split('\n');
}

// ───────────────────────────────────────────────────────────────────
// 3. THE BAR INSIDE A BOT RUN
// ───────────────────────────────────────────────────────────────────

describe('CS-01 bar refuses every form inside a bot run', () => {
  it('refuses all five shapes inside a bot run before any argument check', async () => {
    const world = temporaryStateRoot();
    const before = snapshot(world.root);

    for (const marker of [{ SKILLED_BOT_RUN_ID: 'x' }, { AI_SESSION_CHILD: '1' }]) {
      for (const argv of SETUP_SHAPES) {
        const run = await channelRun(world, argv, { env: marker });
        expect(run.code).toBe(2);
        expect(run.stderr).toBe(`${SETUP_BAR_LINE}\n`);
        expect(run.stdout).toBe('');
        // The bar answers before the parser, so even the unknown option costs no usage line.
        expect(run.stderr).not.toContain('usage:');
        expect(run.fetch).not.toHaveBeenCalled();
      }
    }

    expect(snapshot(world.root)).toEqual(before);
  }, 120_000);

  it('reads the leading words leniently', async () => {
    const child: NodeJS.ProcessEnv = { AI_SESSION_CHILD: '1' };

    // An option between the two words is skipped without asking whether it takes a value.
    expect(setupBarRefusal(['channel', '--json', 'setup'], child)).toBe(SETUP_BAR_LINE);
    // The bar names no bot child and no setup request for these two.
    expect(setupBarRefusal(['channel', 'setup', 'telegram'], {})).toBeNull();
    expect(setupBarRefusal(['channel', 'list'], child)).toBeNull();
    // The value of a known option is skipped with it, so the verb is still the leading word pair.
    expect(setupBarRefusal(['--repo', 'x', 'channel', '--json', 'setup'], child)).toBe(SETUP_BAR_LINE);
    // An unknown option is skipped alone, so the words after it are still read.
    expect(setupBarRefusal(['channel', '--bogus', 'setup', 'telegram'], child)).toBe(SETUP_BAR_LINE);
    // A -- ends the options the way the parser ends them, so the words after it are still read.
    expect(setupBarRefusal(['--', 'channel', 'setup', 'telegram'], child)).toBe(SETUP_BAR_LINE);
    expect(setupBarRefusal(['channel', '--', 'setup', 'telegram'], child)).toBe(SETUP_BAR_LINE);
    // A value still pending when the -- arrives is not skipped, so the words after it are still read.
    expect(setupBarRefusal(['--role', '--', 'channel', 'setup', 'telegram'], child)).toBe(SETUP_BAR_LINE);

    const world = temporaryStateRoot();
    const before = snapshot(world.root);
    for (const argv of [['channel', 'setup', 'telegram'], ['channel', 'setup', 'telegram', '--check']]) {
      const run = await channelRun(world, argv, { env: child, repoFirst: true });
      expect(run.code).toBe(2);
      expect(run.stderr).toBe(`${SETUP_BAR_LINE}\n`);
      expect(run.fetch).not.toHaveBeenCalled();
    }
    expect(snapshot(world.root)).toEqual(before);
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 4. NO TTY: THE PLAN AND NOTHING ELSE
// ───────────────────────────────────────────────────────────────────

describe('CS-01 no tty prints the plan and changes nothing', () => {
  it('prints the pending commands, exits 4 and leaves the state root byte-identical', async () => {
    const world = temporaryStateRoot();
    const before = snapshot(world.root);

    const run = await channelRun(world, ['channel', 'setup', 'telegram']);

    expect(run.code).toBe(4);
    const printed = lines(run.stdout);
    expect(printed).toContain('  bots secret set telegram');
    expect(printed.filter((line) => line.startsWith('  bots schedule install listen:telegram'))).toHaveLength(1);
    // Every plan line is one command, printed indented so a yes reads as a list.
    for (const line of printed) expect(line.startsWith('  ')).toBe(true);
    expect(run.stderr.endsWith(`${NEEDS_TTY_LINE}\n`)).toBe(true);
    expect(run.fetch).not.toHaveBeenCalled();

    expect(snapshot(world.root)).toEqual(before);
    // The setup record is the first write a real run makes, so its absence proves the plan stopped first.
    expect(existsSync(setupFile(world.stateRoot, world.identity))).toBe(false);
  }, 120_000);

  it('refuses --remove without a tty and changes nothing', async () => {
    const world = temporaryStateRoot();
    const before = snapshot(world.root);

    const run = await channelRun(world, ['channel', 'setup', 'telegram', '--remove']);

    expect(run.code).toBe(4);
    expect(run.stdout).toBe('');
    expect(run.stderr.endsWith(`${NEEDS_TTY_LINE}\n`)).toBe(true);
    expect(run.fetch).not.toHaveBeenCalled();
    expect(snapshot(world.root)).toEqual(before);
    expect(existsSync(setupFile(world.stateRoot, world.identity))).toBe(false);
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 5. THE CHECK REPORT
// ───────────────────────────────────────────────────────────────────

describe('CS-09 --check reports every step and changes nothing', () => {
  it('prints one line per step and exits 1 while a step is missing', async () => {
    const world = temporaryStateRoot();
    // A stored token is what a probe would spend, so a check that probed fails here instead of passing on an empty root.
    const stored = setSecret({
      stateRoot: world.stateRoot,
      identity: world.identity,
      name: 'telegram',
      value: 'x',
      store: 'file',
      setBy: null,
      env: { PATH: '' },
    });
    expect(stored.ok).toBe(true);
    const before = snapshot(world.root);
    const steps = channelSteps(stepOptions(world));

    const run = await channelRun(world, ['channel', 'setup', 'telegram', '--check']);

    expect(run.code).toBe(1);
    const printed = lines(run.stdout);
    expect(steps.length).toBeGreaterThan(0);
    expect(printed).toHaveLength(steps.length);
    expect(printed.map((line) => line.split(' ')[0])).toEqual(steps.map((step) => step.id));
    for (const line of printed) expect(line).toMatch(STEP_LINE);
    // The stored token is the one step that reads done, and every other step stays open, so the report refuses to call itself done.
    expect(printed.filter((line) => line.includes(' done'))).toEqual(['secret:telegram done']);
    expect(run.fetch).not.toHaveBeenCalled();
    expect(snapshot(world.root)).toEqual(before);
  }, 120_000);

  it('prints the check document with --json', async () => {
    const world = temporaryStateRoot();
    const before = snapshot(world.root);

    const run = await channelRun(world, ['channel', 'setup', 'telegram', '--check', '--json']);

    expect(run.code).toBe(1);
    const document = JSON.parse(run.stdout) as {
      version: number;
      scope: string;
      steps: Array<{ id: string; state: string; by: string | null; detail: string | null }>;
      next: string | null;
    };
    expect(document.version).toBe(1);
    expect(document.scope).toBe('channel:telegram');
    expect(document.steps).toHaveLength(6);
    for (const step of document.steps) {
      expect(Object.keys(step).sort()).toEqual(['by', 'detail', 'id', 'state']);
      expect(step.id).toMatch(/^[a-z:-]+$/);
      expect([...STEP_STATES]).toContain(step.state);
    }
    expect(document.next).toBe('bots channel setup telegram');
    expect(run.fetch).not.toHaveBeenCalled();
    expect(snapshot(world.root)).toEqual(before);
  }, 120_000);

  it('refuses a malformed hostname', async () => {
    const world = temporaryStateRoot();
    const before = snapshot(world.root);

    const run = await channelRun(world, ['channel', 'setup', 'whatsapp', '--check', '--hostname', 'bad host']);

    expect(run.stderr).toContain('hostname-invalid');
    // Refused, which is neither a passing report nor a failing step.
    expect(run.code).toBe(4);
    expect(run.stdout).toBe('');
    expect(run.fetch).not.toHaveBeenCalled();
    expect(snapshot(world.root)).toEqual(before);
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 6. THE ONE TYPED YES
// ───────────────────────────────────────────────────────────────────

describe('CS-01 consent accepts only a typed yes', () => {
  it('accepts only yes', () => {
    const commands = ['brew install cloudflared'];

    const ask = (answer: string): { passed: boolean; stdout: string; stderr: string } => {
      let stdout = '';
      let stderr = '';
      const passed = confirmChange(commands, {
        stdout: {
          write: (text: string): void => {
            stdout += text;
          },
        },
        stderr: {
          write: (text: string): void => {
            stderr += text;
          },
        },
        readLine: (): string => answer,
      });
      return { passed, stdout, stderr };
    };

    for (const answer of ['yes', ' yes ', 'yes\r']) {
      const asked = ask(answer);
      expect(asked.passed).toBe(true);
      // The commands print first, so the yes answers for exactly what a yes would run.
      expect(asked.stdout).toBe('  brew install cloudflared\n');
      expect(asked.stderr).toBe('Type yes to run them: ');
    }

    for (const answer of ['y', 'YES', '', 'no']) {
      expect(ask(answer).passed).toBe(false);
    }
  });

  it('asks the operator through the CLI and runs nothing on a no', async () => {
    const world = temporaryStateRoot();
    // The only brew this run can reach is the fake one below, and the only thing it can do is touch
    // the marker, so a run that answered its own yes leaves a trace instead of installing anything.
    const bin = tempDir('bots-bin-');
    const marker = join(tempDir('bots-marker-'), 'brew-ran');
    const brew = join(bin, 'brew');
    writeFileSync(brew, `#!/bin/sh\ntouch ${marker}\nexit 0\n`);
    chmodSync(brew, 0o755);

    const run = await channelRun(world, ['channel', 'setup', 'signal'], {
      env: { PATH: `${bin}:/usr/bin:/bin` },
      tty: true,
      readLine: () => 'no',
    });

    // The tool step comes first for signal, so a no there stops the run before any other step.
    expect(run.code).toBe(5);
    expect(run.stderr).toContain('Type yes to run them: bots: setup-waiting: tool:signal-cli: setup-waiting');
    expect(lines(run.stdout)).toContain('  brew install signal-cli');
    expect(run.stderr).toContain('Type yes to run them: ');
    expect(existsSync(marker)).toBe(false);
    expect(run.fetch).not.toHaveBeenCalled();
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 7. NTFY: ONLY A DENY-ALL SERVER PASSES
// ───────────────────────────────────────────────────────────────────

/** The access token the ntfy cases store, distinct so a leak into any printed line is found by a plain search. */
const NTFY_TOKEN = 'tk_clisetupntfytoken0123456789';

/**
 * A fake ntfy server on a loopback port. A deny-all one refuses an anonymous
 * read and an anonymous publish with 403 and an open one answers the read,
 * and the account check names a user only for the stored token.
 */
async function ntfyServer(open: boolean): Promise<{ url: string; close(): Promise<void> }> {
  const server = createServer((request, response) => {
    const path = (request.url ?? '').split('?')[0] ?? '';
    const authorised = request.headers.authorization === `Bearer ${NTFY_TOKEN}`;
    const reply = (status: number, value: unknown): void => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(value));
    };
    if (path === '/v1/account') return reply(authorised ? 200 : 401, authorised ? { username: 'ada' } : { code: 40101 });
    if (path.endsWith('/json')) return reply(open || authorised ? 200 : 403, {});
    if (request.method === 'POST') return reply(authorised ? 200 : 403, {});
    return reply(404, {});
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, close: () => new Promise<void>((resolve) => server.close(() => resolve())) };
}

/** Store the three values ntfy setup asks for, so a run goes straight on to the config and the probe. */
function storeNtfy(world: TemporaryStateRoot, server: string): void {
  for (const [name, value] of [['ntfy', NTFY_TOKEN], ['ntfy-server', server], ['ntfy-link', 'https://bots.example.com/open']]) {
    const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name, value, store: 'file', setBy: null, env: { PATH: '' } });
    expect(stored.ok).toBe(true);
  }
}

describe('ntfy setup refuses a server anonymous callers can read', () => {
  it('passes the probe on a deny-all server and stops at the listener job a no declines', async () => {
    const world = temporaryStateRoot();
    const server = await ntfyServer(false);
    try {
      storeNtfy(world, server.url);

      const run = await channelRun(world, ['channel', 'setup', 'ntfy'], { tty: true, readLine: () => 'no', fetch: globalThis.fetch });

      expect(run.code).toBe(5);
      expect(run.stderr).toContain('bots: setup-waiting: job:listen:ntfy: setup-waiting');
      expect(lines(run.stdout)).toContain('  bots schedule install listen:ntfy');
      expect(run.stdout).not.toContain('ntfy-server-open');
      expect(`${run.stdout}${run.stderr}`).not.toContain(NTFY_TOKEN);
    } finally {
      await server.close();
    }
  }, 120_000);

  it('refuses an open server at the probe and asks for no yes', async () => {
    const world = temporaryStateRoot();
    const server = await ntfyServer(true);
    try {
      storeNtfy(world, server.url);

      // A no answers any yes, so a probe that let the server pass could still install nothing here.
      const run = await channelRun(world, ['channel', 'setup', 'ntfy'], { tty: true, readLine: () => 'no', fetch: globalThis.fetch });

      expect(run.code).toBe(1);
      expect(run.stdout).toContain(`bots: ntfy-server-open: the ntfy server at ${server.url} lets anyone read a topic`);
      expect(run.stderr).toContain('bots: setup-step-failed: probe');
      // The probe fails before the job step, so no yes is ever asked and no job is installed.
      expect(run.stderr).not.toContain('Type yes to run them');
      expect(`${run.stdout}${run.stderr}`).not.toContain(NTFY_TOKEN);
      // The probe runs before the config step, so a refused server is never saved as a configured channel.
      const config = readChannelConfig(world.stateRoot, world.identity);
      expect(config.ok && config.value.channels.ntfy).toBeFalsy();
    } finally {
      await server.close();
    }
  }, 120_000);

  it('refuses a link code on ntfy, and a test send that would name that refused link', async () => {
    const world = temporaryStateRoot();
    const before = snapshot(world.root);

    const linked = await channelRun(world, ['channel', 'link', 'ntfy']);
    const sent = await channelRun(world, ['channel', 'send', 'ntfy', 'skilled-alerts', 'hello']);

    expect(linked.code).toBe(4);
    expect(linked.stderr).toBe('bots: channel-send-only: ntfy takes no link, because nothing comes back on it\n');
    expect(linked.stdout).toBe('');
    expect(sent.code).toBe(4);
    expect(sent.stderr).toBe("bots: channel-send-only: ntfy takes no link, so bots channel send cannot reach it; a bot's delivery target does\n");
    expect(sent.stderr).not.toContain('bots channel link');
    expect(snapshot(world.root)).toEqual(before);
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 8. MATRIX: THE TOKEN AND THE HOMESERVER
// ───────────────────────────────────────────────────────────────────

/** The access token the Matrix cases store, distinct so a leak into any printed line is found by a plain search. */
const MATRIX_TOKEN = 'syt_clisetupmatrixtoken0123456789';

/** A fake homeserver on a loopback port whose whoami names the bot only for the stored token. */
async function matrixHomeserver(): Promise<{ url: string; close(): Promise<void> }> {
  const server = createServer((request, response) => {
    const path = (request.url ?? '').split('?')[0] ?? '';
    const authorised = request.headers.authorization === `Bearer ${MATRIX_TOKEN}`;
    response.writeHead(path === '/_matrix/client/v3/account/whoami' && authorised ? 200 : 401, { 'content-type': 'application/json' });
    response.end(JSON.stringify(authorised ? { user_id: '@skilled:fake.test' } : { errcode: 'M_UNKNOWN_TOKEN' }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, close: () => new Promise<void>((resolve) => server.close(() => resolve())) };
}

/** Store the two values Matrix setup asks for, so a run goes straight on to the config and the probe. */
function storeMatrix(world: TemporaryStateRoot, homeserver: string, token = MATRIX_TOKEN): void {
  for (const [name, value] of [['matrix', token], ['matrix-homeserver', homeserver]]) {
    const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name, value, store: 'file', setBy: null, env: { PATH: '' } });
    expect(stored.ok).toBe(true);
  }
}

describe('matrix setup stores two values, probes the homeserver and installs its listener', () => {
  it('plans the token, the homeserver address and the listen:matrix job without a tty, and changes nothing', async () => {
    const world = temporaryStateRoot();
    const before = snapshot(world.root);

    const run = await channelRun(world, ['channel', 'setup', 'matrix']);

    expect(run.code).toBe(4);
    const printed = lines(run.stdout);
    expect(printed).toContain('  bots secret set matrix');
    expect(printed).toContain('  bots secret set matrix-homeserver');
    expect(printed.filter((line) => line.startsWith('  bots schedule install listen:matrix'))).toHaveLength(1);
    expect(run.fetch).not.toHaveBeenCalled();
    expect(snapshot(world.root)).toEqual(before);
  }, 120_000);

  it('passes the probe on the fake homeserver, prints the sheet and stops at the roster yes a no declines', async () => {
    const world = temporaryStateRoot();
    const server = await matrixHomeserver();
    try {
      storeMatrix(world, server.url);
      const run = await channelRun(world, ['channel', 'setup', 'matrix'], { tty: true, readLine: () => 'no', fetch: globalThis.fetch });

      expect(run.code).toBe(5);
      expect(run.stdout).toContain('start a direct chat with the bot with encryption off');
      expect(run.stderr).toContain('bots: setup-waiting: roster: setup-waiting');
      expect(run.stderr).not.toContain('setup-step-failed');
      expect(`${run.stdout}${run.stderr}`).not.toContain(MATRIX_TOKEN);
      // The config step runs before the probe, and the probe passed, so the run reached the roster.
      const config = readChannelConfig(world.stateRoot, world.identity);
      expect(config.ok && config.value.channels.matrix).toEqual({ secret: 'matrix', enabled: true });
    } finally {
      await server.close();
    }
  }, 120_000);

  it('stops at the probe with one line naming the secret when the homeserver refuses the token', async () => {
    const world = temporaryStateRoot();
    const server = await matrixHomeserver();
    try {
      storeMatrix(world, server.url, 'syt_revokedmatrixtoken0000000000');
      const run = await channelRun(world, ['channel', 'setup', 'matrix'], { tty: true, readLine: () => 'no', fetch: globalThis.fetch });

      expect(run.code).toBe(1);
      expect(run.stdout).toContain('bots: matrix rejected the access token in secret matrix: set a new one with bots secret set matrix');
      expect(run.stderr).toContain('bots: setup-step-failed: probe');
      expect(`${run.stdout}${run.stderr}`).not.toContain('syt_revokedmatrixtoken0000000000');
    } finally {
      await server.close();
    }
  }, 120_000);
});
