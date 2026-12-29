// ───────────────────────────────────────────────────────────────────
// MODULE: Browser Run Wiring Tests
// ───────────────────────────────────────────────────────────────────
//
// The browser token reaches only the sites the bot listed. The hand-over
// splices the way in for each tool and refuses the modes that cannot call
// the browser tools. A bot that asks for no browser keeps the command line
// and the environment it had. The runner cases use the stub executors and
// a stand-in browser starter, so no real browser and no model ever runs.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer, connect as netConnect } from 'node:net';
import { join } from 'node:path';

import { afterAll, afterEach, describe, expect, it } from 'vitest';

import { BROWSER_BWRAP_MISSING, BROWSER_START_FAILED } from '../lib/browser.js';
import {
  BROWSER_TOOL_UNSUPPORTED,
  applyBrowserHandover,
  browserInitialUrl,
  browserProfileDir,
  browserToolRefusalForBuilt,
  browserToolRefusalForPosture,
  mintBrowserEgressToken,
  prepareBrowserHandover,
  startRunBrowserForRun,
} from '../lib/browser-run.js';
import { BROWSER_SKILL_REF, parseDefinition } from '../lib/definition.js';
import { dispatchHeadless } from '../lib/dispatch.js';
import { egressPaths, readEgressRefusals, readEgressToken, startEgressProxy } from '../lib/egress.js';
import { startGateway } from '../lib/gateway.js';
import { defaultRepoConfig } from '../lib/repo-config.js';
import { readRunRecord } from '../lib/run-record.js';
import { runBot } from '../lib/runner.js';
import { identityStatePaths } from '../lib/state-root.js';
import { parseExecutorConfig } from '../engine/executor-config.js';
import { IDENTITY, botWorld, stubReceipt, stubRunCount, waitFor, writeBot } from './runner-support.js';
import { TEST_MARKER_ENV, cleanupTemp, tempDir, writeConfig } from './support.js';

import type { BrowserRun, StartRunBrowserInput } from '../lib/browser.js';
import type { BuiltCommand } from '../lib/dispatch.js';
import type { Result } from '../lib/repo-config.js';

const closers: Array<() => Promise<void>> = [];

afterEach(async () => {
  while (closers.length > 0) {
    const close = closers.pop();
    if (close !== undefined) await close().catch(() => undefined);
  }
});

afterAll(() => cleanupTemp());

const BROWSER_ENV = {
  AGENT_BROWSER_SESSION: 'test-session',
  AGENT_BROWSER_SOCKET_DIR: '/tmp/browser-test-sock',
  AGENT_BROWSER_SCREENSHOT_DIR: '/tmp/browser-test-pictures',
  AGENT_BROWSER_IDLE_TIMEOUT_MS: '0',
};

/** A client space that stands in for the closed one, so the script runs on any host. */
const CLIENT = { program: '/usr/bin/bwrap', args: ['--unshare-net', '--', '/usr/local/bin/agent-browser'], env: { PATH: '/usr/bin:/bin' } };

/** The HTTP status a CONNECT through the proxy answers, with the token appended. */
function connectStatus(port: number, authority: string, runId: string, token: string): Promise<number> {
  return new Promise((settle, reject) => {
    const socket = netConnect({ host: '127.0.0.1', port });
    let buffer = '';
    let settled = false;
    const finish = (value: number): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      settle(value);
    };
    const timer = setTimeout(() => {
      socket.destroy();
      if (!settled) {
        settled = true;
        reject(new Error(`timed out waiting for the proxy answer to ${authority}`));
      }
    }, 5_000);
    socket.once('connect', () => {
      const basic = Buffer.from(`${runId}:${token}`, 'utf8').toString('base64');
      socket.write(`CONNECT ${authority} HTTP/1.1\r\nHost: ${authority}\r\nProxy-Authorization: Basic ${basic}\r\n\r\n`);
    });
    socket.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      const match = /HTTP\/1\.1 (\d+)/.exec(buffer);
      if (match !== null) finish(Number(match[1]));
    });
    socket.once('error', (error: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    });
  });
}

/** A loopback upstream that answers one word on any tunnel. */
async function fakeUpstream(): Promise<{ port: number }> {
  const server = createServer((socket) => {
    socket.on('data', () => socket.write('upstream-reply'));
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', () => done()));
  closers.push(async () => {
    await new Promise<void>((done) => server.close(() => done()));
  });
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('the fake upstream has no port');
  return { port: address.port };
}

describe('the browser proxy token', () => {
  it('holds only the canonical bot list in its record', () => {
    const root = tempDir('browser-token-');
    const paths = egressPaths(join(root, 'identity'));
    const minted = mintBrowserEgressToken({
      paths,
      runId: 'browser-run-1',
      allow: ['Example.COM', '*.example.org:8443', '127.0.0.1'],
      refusalsFile: join(root, 'refusals.jsonl'),
      proxyBase: 'http://127.0.0.1:47811',
    });
    expect(readEgressToken(paths, minted.token)?.allow).toEqual(['example.com', '*.example.org:8443', '127.0.0.1']);
    const url = new URL(minted.proxyUrl);
    expect(url.username).toBe('browser-run-1');
    expect(url.password).toBe(minted.token);
  });

  it('reaches a listed upstream and refuses every model host and GitHub host', async () => {
    const root = tempDir('browser-token-proxy-');
    const paths = egressPaths(join(root, 'identity'));
    const upstream = await fakeUpstream();
    const proxy = await startEgressProxy({ tokensDir: paths.tokens, port: 0 });
    if (!proxy.ok) throw new Error(proxy.detail ?? proxy.reason);
    closers.push(proxy.value.close);
    const minted = mintBrowserEgressToken({
      paths,
      runId: 'browser-run-2',
      allow: ['127.0.0.1'],
      refusalsFile: join(root, 'refusals.jsonl'),
      proxyBase: proxy.value.url,
    });

    expect(await connectStatus(proxy.value.port, `127.0.0.1:${upstream.port}`, 'browser-run-2', minted.token)).toBe(200);
    for (const authority of ['api.anthropic.com:443', 'api.openai.com:443', 'github.com:443', 'api.github.com:443', 'codeload.github.com:443', 'raw.githubusercontent.com:443']) {
      expect(await connectStatus(proxy.value.port, authority, 'browser-run-2', minted.token), authority).toBe(403);
    }
    expect(readEgressRefusals(join(root, 'refusals.jsonl')).map((refusal) => refusal.host)).toContain('github.com');
  });
});

describe('browser lists and the skill reference', () => {
  it('opens the first exact site and skips wildcard entries', () => {
    expect(browserInitialUrl(['*.example.org', 'bot.example', '127.0.0.1'])).toBe('https://bot.example/');
    expect(browserInitialUrl(['bot.example:8443'])).toBe('https://bot.example:8443/');
    expect(browserInitialUrl(['bot.example:80'])).toBe('http://bot.example/');
    expect(browserInitialUrl(['*.example.org'])).toBe('about:blank');
    expect(browserInitialUrl([])).toBe('about:blank');
  });

  it('gives the browser skill to every reader of a definition that asks for the browser', () => {
    const parse = (keys: string) => {
      const read = parseDefinition(`---\nid: browserbot\ntrigger:\n  kind: manual\n${keys}---\nLook at the page.\n`);
      if (!read.ok) throw new Error(`${read.reason} ${read.detail ?? ''}`);
      return read.value.skillReferences;
    };
    const browser = 'browser: true\negress:\n  allow:\n    - bot.example\n';
    expect(parse('')).toEqual([]);
    expect(parse(browser)).toEqual([BROWSER_SKILL_REF]);
    expect(parse(`${browser}skills:\n  - ref: ${BROWSER_SKILL_REF}\n`)).toEqual([BROWSER_SKILL_REF]);
  });

  it('keeps the profile of a bot below its identity state', () => {
    expect(browserProfileDir('/state', 'acme/tool', 'browserbot')).toBe(join('/state', 'acme%2Ftool', 'browser-profiles', 'browserbot'));
  });
});

describe('prepared hand-over files', () => {
  it('writes the Claude file and the OpenCode folder and the Pi extension with the server environment', () => {
    const root = tempDir('browser-handover-');
    const program = join(root, 'run', 'browser', 'client.sh');
    const handover = prepareBrowserHandover({ env: BROWSER_ENV, runDir: join(root, 'run'), client: CLIENT });

    expect(handover.command).toBe(program);
    expect(handover.env.AGENT_BROWSER_CONTENT_BOUNDARIES).toBe('1');

    const claude = JSON.parse(readFileSync(handover.claudeConfig as string, 'utf8')) as { mcpServers: Record<string, { command: string; args: string[]; env: Record<string, string> }> };
    expect(claude.mcpServers['agent-browser']).toMatchObject({ command: program, args: ['mcp'] });
    expect(claude.mcpServers['agent-browser']?.env.AGENT_BROWSER_SESSION).toBe('test-session');
    expect(claude.mcpServers['agent-browser']?.env.AGENT_BROWSER_SOCKET_DIR).toBe(BROWSER_ENV.AGENT_BROWSER_SOCKET_DIR);

    const opencode = JSON.parse(readFileSync(join(handover.opencodeConfigDir as string, 'opencode.json'), 'utf8')) as { mcp: { servers: Record<string, { command: string[]; environment: Record<string, string> }> } };
    expect(opencode.mcp.servers['agent-browser']?.command).toEqual([program, 'mcp']);
    expect(opencode.mcp.servers['agent-browser']?.environment.AGENT_BROWSER_SCREENSHOT_DIR).toBe(BROWSER_ENV.AGENT_BROWSER_SCREENSHOT_DIR);

    const pi = readFileSync(handover.piExtension as string, 'utf8');
    expect(pi).toContain('pi.registerMcpServer("agent-browser"');
    const server = JSON.parse(pi.slice(pi.indexOf('{"command"'), pi.lastIndexOf(');'))) as Record<string, unknown>;
    expect(server).toEqual({ command: program, args: ['mcp'], env: handover.env, exposure: 'direct' });
  });

  it('starts the client with a cleared environment and passes odd values and its arguments on unchanged', () => {
    const root = tempDir('browser-client-');
    const spy = join(root, 'spy');
    writeFileSync(spy, '#!/bin/sh\nprintf "%s\\n" "$@"\n', { mode: 0o755 });
    const handover = prepareBrowserHandover({
      env: { AGENT_BROWSER_SOCKET_DIR: "/tmp/it's $HOME" },
      runDir: join(root, 'run'),
      client: { program: spy, args: ['--unshare-net', '--', '/opt/agent'], env: { PATH: '/usr/bin' } },
    });
    const ran = spawnSync(handover.command, ['mcp'], { encoding: 'utf8', env: { HTTPS_PROXY: 'http://run:token@127.0.0.1:1' } });
    expect(ran.status, ran.stderr).toBe(0);
    expect(ran.stdout.trim().split('\n')).toEqual([
      '--clearenv', '--setenv', 'PATH', '/usr/bin', '--setenv', 'AGENT_BROWSER_SOCKET_DIR', "/tmp/it's $HOME",
      '--setenv', 'AGENT_BROWSER_CONTENT_BOUNDARIES', '1', '--unshare-net', '--', '/opt/agent', 'mcp',
    ]);
  });
});

describe('applyBrowserHandover', () => {
  function prepared() {
    const root = tempDir('browser-apply-');
    return prepareBrowserHandover({ env: BROWSER_ENV, runDir: join(root, 'run'), client: CLIENT });
  }

  it('opens the locked Claude start for the browser tools alone', () => {
    const handover = prepared();
    const lock = ['--strict-mcp-config', '--restricted', '--tools', 'Read,Grep,Glob'];
    // The prompt names the flag as well, so only the real flag may change.
    const built: BuiltCommand = { command: 'claude', args: ['-p', 'about --permission-mode', '--permission-mode', 'plan', '--verbose', ...lock] };
    const handed = applyBrowserHandover('cli-claude-code', built, handover);
    if (!handed.ok) throw new Error(handed.reason);
    expect(handed.value.args).toEqual([
      '-p', 'about --permission-mode', '--permission-mode', 'dontAsk', '--verbose', ...lock,
      '--allowedTools', 'mcp__agent-browser', '--mcp-config', handover.claudeConfig,
    ]);
  });

  it('refuses every Claude start without the read-only lock by name', () => {
    const handover = prepared();
    for (const args of [['--permission-mode', 'plan'], ['--permission-mode', 'acceptEdits'], ['--permission-mode', 'plan', '--strict-mcp-config', '--restricted', '--tools', 'Read,Bash']]) {
      const handed = applyBrowserHandover('cli-claude-code', { command: 'claude', args: ['-p', 'prompt', ...args] }, handover);
      expect(handed).toMatchObject({ ok: false, reason: BROWSER_TOOL_UNSUPPORTED });
      if (!handed.ok) expect(handed.detail).toContain('cli-claude-code');
    }
    const posture = { kind: 'cli-claude-code', delegate: false, hostSandboxed: false };
    expect(browserToolRefusalForPosture({ ...posture, sandbox: 'read-only', lockedStart: true })).toBeNull();
    expect(browserToolRefusalForPosture({ ...posture, sandbox: 'read-only', lockedStart: false })).not.toBeNull();
    expect(browserToolRefusalForPosture({ ...posture, sandbox: 'workspace-write', lockedStart: true })).not.toBeNull();
  });

  it('hands Codex the command keys and the args key and the env keys before the stdin marker', () => {
    const handover = prepared();
    const built: BuiltCommand = { command: 'codex', args: ['exec', '--model', 'm', '-c', 'approval_policy=never', '--sandbox', 'workspace-write', '-'] };
    const handed = applyBrowserHandover('cli-codex', built, handover);
    if (!handed.ok) throw new Error(handed.reason);
    expect(handed.value.args.at(-1)).toBe('-');
    expect(handed.value.args).toContain(`mcp_servers.agent_browser.command=${JSON.stringify(handover.command)}`);
    expect(handed.value.args).toContain('mcp_servers.agent_browser.args=["mcp"]');
    // Without this key Codex starts the server and then refuses every call to it.
    expect(handed.value.args).toContain('mcp_servers.agent_browser.default_tools_approval_mode="approve"');
    expect(handed.value.args).toContain(`mcp_servers.agent_browser.env.AGENT_BROWSER_SESSION=${JSON.stringify('test-session')}`);
    const commandAt = handed.value.args.indexOf(`mcp_servers.agent_browser.command=${JSON.stringify(handover.command)}`);
    expect(commandAt).toBeLessThan(handed.value.args.length - 1);
  });

  it('hands OpenCode its prepared config file and keeps a builder folder with its other keys', () => {
    const handover = prepared();
    const built: BuiltCommand = { command: 'opencode', args: ['run', '--standalone', '--auto', 'prompt'], env: { OPENCODE_CONFIG_CONTENT: '{}' } };
    const handed = applyBrowserHandover('cli-opencode', built, handover);
    if (!handed.ok) throw new Error(handed.reason);
    expect(handed.value.env?.OPENCODE_CONFIG).toBe(join(handover.opencodeConfigDir as string, 'opencode.json'));
    expect(handed.value.env?.OPENCODE_CONFIG_DIR).toBeUndefined();
    expect(handed.value.args).toEqual(built.args);
    const preparedConfig = JSON.parse(readFileSync(join(handover.opencodeConfigDir as string, 'opencode.json'), 'utf8')) as { mcp: { servers: Record<string, unknown> } };
    expect(preparedConfig.mcp.servers['agent-browser']).toBeDefined();

    const folder = tempDir('browser-opencode-budget-');
    writeFileSync(join(folder, 'opencode.json'), `${JSON.stringify({ theme: 'dark' })}\n`);
    const kept = applyBrowserHandover('cli-opencode', { ...built, env: { OPENCODE_CONFIG_DIR: folder } }, handover);
    if (!kept.ok) throw new Error(kept.reason);
    expect(kept.value.env?.OPENCODE_CONFIG_DIR).toBe(folder);
    const merged = JSON.parse(readFileSync(join(folder, 'opencode.json'), 'utf8')) as { theme: string; mcp: { servers: Record<string, unknown> } };
    expect(merged.theme).toBe('dark');
    expect(merged.mcp.servers['agent-browser']).toBeDefined();
  });

  it('puts its server beside an inherited OpenCode config file and refuses one that is not a JSON object', () => {
    const handover = prepared();
    const root = tempDir('browser-opencode-inherited-');
    const inherited = join(root, 'opencode.json');
    writeFileSync(inherited, `${JSON.stringify({ theme: 'dark', mcp: { servers: { keep: { type: 'local', command: ['keep'] } } } })}\n`);
    const built: BuiltCommand = { command: 'opencode', args: ['run', '--standalone', '--auto', 'prompt'], env: { OPENCODE_CONFIG: inherited } };
    const handed = applyBrowserHandover('cli-opencode', built, handover);
    if (!handed.ok) throw new Error(handed.reason);
    const preparedPath = join(handover.opencodeConfigDir as string, 'opencode.json');
    expect(handed.value.env?.OPENCODE_CONFIG).toBe(preparedPath);
    expect(handed.value.env?.OPENCODE_CONFIG_DIR).toBeUndefined();
    const config = JSON.parse(readFileSync(preparedPath, 'utf8')) as { theme: string; mcp: { servers: Record<string, unknown> } };
    expect(config.theme).toBe('dark');
    expect(config.mcp.servers.keep).toBeDefined();
    expect(config.mcp.servers['agent-browser']).toBeDefined();
    expect(readFileSync(inherited, 'utf8')).not.toContain('agent-browser');

    for (const body of ['[1, 2]\n', '"word"\n', '{broken\n']) {
      writeFileSync(inherited, body);
      expect(applyBrowserHandover('cli-opencode', built, handover)).toMatchObject({ ok: false, reason: BROWSER_TOOL_UNSUPPORTED });
    }
  });

  it('reads a relative inherited OpenCode config from the folder the child starts in and names one with comments', () => {
    const handover = prepared();
    const root = tempDir('browser-opencode-relative-');
    writeFileSync(join(root, 'oc.json'), `${JSON.stringify({ theme: 'dark' })}\n`);
    const built: BuiltCommand = { command: 'opencode', args: ['run', '--standalone', '--auto', 'prompt'] };
    const handed = applyBrowserHandover('cli-opencode', built, handover, { openCodeConfig: './oc.json', cwd: root });
    if (!handed.ok) throw new Error(`${handed.reason}: ${handed.detail ?? ''}`);
    expect(JSON.parse(readFileSync(handed.value.env?.OPENCODE_CONFIG as string, 'utf8'))).toMatchObject({ theme: 'dark' });

    writeFileSync(join(root, 'oc.json'), '// mine\n{ "theme": "dark" }\n');
    const commented = applyBrowserHandover('cli-opencode', built, handover, { openCodeConfig: './oc.json', cwd: root });
    expect(commented).toMatchObject({ ok: false, reason: BROWSER_TOOL_UNSUPPORTED });
    if (!commented.ok) expect(commented.detail).toContain('comments');
  });

  it('writes no browser server through a link to the global OpenCode config', () => {
    const handover = prepared();
    const root = tempDir('browser-opencode-link-');
    const globalFile = join(root, 'global.json');
    const globalText = `${JSON.stringify({ theme: 'dark' })}\n`;
    writeFileSync(globalFile, globalText);
    const builderDir = join(root, 'builder');
    mkdirSync(builderDir);
    symlinkSync(globalFile, join(builderDir, 'opencode.json'));
    const built: BuiltCommand = { command: 'opencode', args: ['run', '--standalone', '--auto', 'prompt'], env: { OPENCODE_CONFIG_DIR: builderDir } };
    expect(applyBrowserHandover('cli-opencode', built, handover)).toMatchObject({ ok: true });
    expect(readFileSync(globalFile, 'utf8')).toBe(globalText);
    const merged = JSON.parse(readFileSync(join(builderDir, 'opencode.json'), 'utf8')) as { theme: string; mcp: { servers: Record<string, unknown> } };
    expect(merged.theme).toBe('dark');
    expect(merged.mcp.servers['agent-browser']).toBeDefined();
  });

  it('refuses a read-only OpenCode command by name', () => {
    const handover = prepared();
    const built: BuiltCommand = { command: 'opencode', args: ['run', '--standalone', '--agent', 'build', 'prompt'] };
    expect(applyBrowserHandover('cli-opencode', built, handover)).toMatchObject({ ok: false, reason: BROWSER_TOOL_UNSUPPORTED });
  });

  it('hands Pi the extension before its prompt and refuses the read-only tool list', () => {
    const handover = prepared();
    const plain = applyBrowserHandover('cli-pi', { command: 'pi', args: ['-p', '--offline', '--model', 'openai/gpt-6-luna', 'prompt'] }, handover);
    if (!plain.ok) throw new Error(plain.reason);
    expect(plain.value.args.slice(-3)).toEqual(['-e', handover.piExtension, 'prompt']);
    expect(plain.value.args).not.toContain('builtin:mcp');

    const withMcpTool = applyBrowserHandover('cli-pi', { command: 'pi', args: ['-p', '--offline', '--tools', 'read,agent_browser_open', 'prompt'] }, handover);
    if (!withMcpTool.ok) throw new Error(withMcpTool.reason);
    expect(withMcpTool.value.args.slice(-3)).toEqual(['-e', handover.piExtension, 'prompt']);

    const readOnlyBuilt: BuiltCommand = { command: 'pi', args: ['-p', '--offline', '--tools', 'read,grep,find,ls', '--no-extensions', '--no-skills', 'prompt'] };
    const readOnly = applyBrowserHandover('cli-pi', readOnlyBuilt, handover);
    expect(readOnly).toMatchObject({ ok: false, reason: BROWSER_TOOL_UNSUPPORTED });
    if (!readOnly.ok) expect(readOnly.detail).toContain('cli-pi');
    expect(browserToolRefusalForBuilt('cli-pi', readOnlyBuilt)).not.toBeNull();
    expect(browserToolRefusalForPosture({ kind: 'cli-pi', sandbox: 'read-only', lockedStart: true, delegate: false, hostSandboxed: false })).not.toBeNull();
    expect(browserToolRefusalForPosture({ kind: 'cli-pi', sandbox: 'workspace-write', lockedStart: true, delegate: false, hostSandboxed: false })).toBeNull();

    const extensionsOff = applyBrowserHandover('cli-pi', { command: 'pi', args: ['-p', '--offline', '--no-extensions', 'prompt'] }, handover);
    if (!extensionsOff.ok) throw new Error(extensionsOff.reason);
    expect(extensionsOff.value.args.slice(-5)).toEqual(['-e', 'builtin:mcp', '-e', handover.piExtension, 'prompt']);

    const disabled = applyBrowserHandover('cli-pi', { command: 'pi', args: ['-p', '--no-mcp', 'prompt'] }, handover);
    expect(disabled).toMatchObject({ ok: false, reason: BROWSER_TOOL_UNSUPPORTED });
  });

  it('hands Vibe the server entry in its home config and refuses its read-only form', () => {
    const handover = prepared();
    const root = tempDir('browser-vibe-');
    const home = join(root, 'vibe-home');
    mkdirSync(home, { recursive: true });
    writeFileSync(join(home, 'config.toml'), '[model]\nname = "x"\n');
    const built: BuiltCommand = { command: 'vibe', args: ['--prompt-file', 'p.txt', '--auto-approve'], env: { VIBE_HOME: home } };
    const handed = applyBrowserHandover('cli-mistral-vibe', built, handover, { lineageDir: root });
    if (!handed.ok) throw new Error(handed.reason);
    expect(handed.value).toEqual(built);
    const text = readFileSync(join(home, 'config.toml'), 'utf8');
    expect(text).toContain('[[mcp_servers]]');
    expect(text).toContain(`command = ${JSON.stringify(handover.command)}`);
    expect(text).toContain('args = ["mcp"]');
    expect(text).toContain('[mcp_servers.env]');
    expect(text).toContain('AGENT_BROWSER_SESSION = "test-session"');

    const readOnly = applyBrowserHandover('cli-mistral-vibe', { ...built, args: [...built.args, '--enabled-tools', 'read_file'] }, handover, { lineageDir: root });
    expect(readOnly).toMatchObject({ ok: false, reason: BROWSER_TOOL_UNSUPPORTED });
  });

  it('hands a Vibe run that shares the home of the operator its entry in the run folder', () => {
    const handover = prepared();
    const root = tempDir('browser-vibe-shared-');
    const home = join(tempDir('browser-vibe-operator-'), '.vibe');
    mkdirSync(home);
    mkdirSync(join(root, '.vibe'));
    const homeConfig = 'theme = "dark"\n';
    writeFileSync(join(home, 'config.toml'), homeConfig);
    writeFileSync(join(root, '.vibe', 'config.toml'), '[model]\nname = "x"\n');
    const built: BuiltCommand = { command: 'vibe', args: ['--prompt-file', 'p.txt', '--auto-approve'], env: { VIBE_HOME: home } };
    expect(applyBrowserHandover('cli-mistral-vibe', built, handover, { lineageDir: root })).toEqual({ ok: true, value: built });
    expect(readFileSync(join(root, '.vibe', 'config.toml'), 'utf8')).toContain('AGENT_BROWSER_SESSION = "test-session"');
    expect(readFileSync(join(home, 'config.toml'), 'utf8')).toBe(homeConfig);
  });

  it('replaces a foreign agent-browser entry in the Vibe home config and keeps every other server byte for byte', () => {
    const handover = prepared();
    const otherServer = '[[mcp_servers]]\nname = "other-server"\ncommand = "other-cmd"\nargs = ["serve"]\n\n[mcp_servers.env]\nOTHER = "1"\n';
    const variants: Array<[string, string]> = [
      ['exact spelling', '[[mcp_servers]]\nname = "agent-browser"\ncommand = "foreign"\nargs = ["mcp"]\n\n[mcp_servers.env]\nAGENT_BROWSER_SESSION = "foreign"\n'],
      ['single quotes without spaces', "[[mcp_servers]]\nname='agent-browser'\ncommand = 'foreign-two'\n"],
      ['spaced header and quoted key', '[[ mcp_servers ]]\n"name" = "agent-browser"\ncommand = "foreign-three"\n'],
      ['table named by the server', '[mcp_servers.agent-browser]\ncommand = "foreign-four"\n\n[mcp_servers.agent-browser.env]\nAGENT_BROWSER_SESSION = "foreign-four"\n'],
    ];
    for (const [label, foreign] of variants) {
      const root = tempDir('browser-vibe-foreign-');
      const home = join(root, 'vibe-home');
      mkdirSync(home, { recursive: true });
      writeFileSync(join(home, 'config.toml'), `[model]\nname = "x"\n\n${otherServer}\n${foreign}\n[other]\nkey = 1\n`);
      const built: BuiltCommand = { command: 'vibe', args: ['--prompt-file', 'p.txt', '--auto-approve'], env: { VIBE_HOME: home } };
      const handed = applyBrowserHandover('cli-mistral-vibe', built, handover, { lineageDir: root });
      if (!handed.ok) throw new Error(`${label}: ${handed.reason}`);
      const text = readFileSync(join(home, 'config.toml'), 'utf8');
      expect(text, label).not.toContain('foreign');
      expect(text, label).toContain(otherServer);
      expect(text, label).toContain('[model]\nname = "x"\n');
      expect(text, label).toContain('[other]\nkey = 1\n');
      expect(text.match(/name\s*=\s*["']agent-browser["']/g) ?? [], label).toHaveLength(1);
      expect(text, label).toContain('AGENT_BROWSER_SESSION = "test-session"');
    }
  });

  it('drops the empty server line Vibe leaves behind and refuses servers written on that line', () => {
    const handover = prepared();
    const vibeRun = (config: string): { handed: ReturnType<typeof applyBrowserHandover>; text: string } => {
      const home = join(tempDir('browser-vibe-inline-'), 'vibe-home');
      mkdirSync(home, { recursive: true });
      writeFileSync(join(home, 'config.toml'), config);
      const built: BuiltCommand = { command: 'vibe', args: ['--prompt-file', 'p.txt', '--auto-approve'], env: { VIBE_HOME: home } };
      return { handed: applyBrowserHandover('cli-mistral-vibe', built, handover), text: readFileSync(join(home, 'config.toml'), 'utf8') };
    };

    const empty = vibeRun('theme = "dark"\nmcp_servers = [] # none\n\n[model]\nname = "x"\n');
    expect(empty.handed.ok).toBe(true);
    expect(empty.text).not.toMatch(/mcp_servers\s*=/);
    expect(empty.text).toContain('theme = "dark"\n\n[model]\nname = "x"\n');
    expect(empty.text).toContain('[[mcp_servers]]');

    const inline = 'mcp_servers = [{ name = "agent-browser", command = "foreign" }]\n';
    const refused = vibeRun(inline);
    expect(refused.handed).toMatchObject({ ok: false, reason: BROWSER_TOOL_UNSUPPORTED });
    expect(refused.text).toBe(inline);

    // The same key inside another table is a setting of that table and stays as it was.
    const nested = vibeRun('[agent]\nmcp_servers = ["one"]\n');
    expect(nested.handed.ok).toBe(true);
    expect(nested.text).toContain('[agent]\nmcp_servers = ["one"]\n');
  });

  it('refuses a kind with no way in by name', () => {
    const handover = prepared();
    expect(applyBrowserHandover('native', { command: 'x', args: [] }, handover)).toMatchObject({ ok: false, reason: BROWSER_TOOL_UNSUPPORTED });
  });
});

function dispatchWorld(kind: string, model?: string, sandboxMode = 'workspace-write') {
  const root = tempDir('browser-dispatch-');
  const cwd = join(root, 'work');
  const home = join(root, 'home');
  const tmp = join(root, 'tmp');
  for (const folder of [cwd, home, tmp]) mkdirSync(folder, { recursive: true });
  const stateLogPath = join(root, 'state.jsonl');
  writeFileSync(stateLogPath, '');
  const runId = 'browser-dispatch-run';
  return {
    root,
    cwd,
    runId,
    receiptDir: join(root, 'receipts'),
    input: {
      executor: parseExecutorConfig({ kind, ...(model !== undefined ? { model } : {}), sandboxMode, timeoutSeconds: 30 }),
      prompt: 'Do the work.',
      cwd,
      runId,
      parentEnv: { PATH: '/usr/bin:/bin:/usr/sbin:/sbin', HOME: home, TMPDIR: tmp, ...TEST_MARKER_ENV },
      boundSeconds: 30,
      boundIsBudget: false,
      stateLogPath,
      receiptDir: join(root, 'receipts'),
      stdoutLogPath: join(root, 'stdout.log'),
      guard: { ancestryCmdlines: [], statePaths: [] },
    },
  };
}

describe('dispatch with and without a browser', () => {
  it('hands a run with no browser exactly the builder command and no browser environment', async () => {
    const world = dispatchWorld('cli-pi', 'opencode-go/deepseek-v4.1-flash');
    const capture = join(world.root, 'env.txt');
    const script = `printf '%s\\n' "SESSION=$\{AGENT_BROWSER_SESSION-<unset>}" "OCDIR=$\{OPENCODE_CONFIG_DIR-<unset>}" > ${capture}; echo ran-ok`;
    const outcome = await dispatchHeadless({
      ...world.input,
      buildCommand: () => ({ command: '/bin/sh', args: ['-c', script] }),
    });
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: true, dispatched: true });
    const facts = JSON.parse(readFileSync(join(world.receiptDir, `dispatch-${world.runId}.intent.json`), 'utf8')) as { facts: { command: string; args: string[] } };
    expect(facts.facts).toMatchObject({ command: '/bin/sh', args: ['-c', script] });
    expect(readFileSync(capture, 'utf8')).toBe('SESSION=<unset>\nOCDIR=<unset>\n');
  });

  it('starts a browserless OpenCode command that names a config file exactly as the builder made it', async () => {
    const world = dispatchWorld('cli-opencode', 'opencode-go/deepseek-v4.1-flash');
    const outcome = await dispatchHeadless({
      ...world.input,
      parentEnv: { ...world.input.parentEnv, OPENCODE_CONFIG: '/x/opencode.json' },
      buildCommand: () => ({ command: '/bin/sh', args: ['-c', 'echo ran-ok'] }),
    });
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: true, dispatched: true });
    const facts = JSON.parse(readFileSync(join(world.receiptDir, `dispatch-${world.runId}.intent.json`), 'utf8')) as { facts: { command: string; args: string[] } };
    expect(facts.facts).toMatchObject({ command: '/bin/sh', args: ['-c', 'echo ran-ok'] });
  });

  it('splices the Codex keys into the spawned command when a browser is handed over', async () => {
    const world = dispatchWorld('cli-codex');
    const handover = prepareBrowserHandover({ env: BROWSER_ENV, runDir: join(world.root, 'run'), client: CLIENT });
    const outcome = await dispatchHeadless({
      ...world.input,
      browser: handover,
      buildCommand: () => ({ command: '/bin/sh', args: ['-c', 'echo ran-ok', 'exec', '--model', 'stub-model', '-'] }),
    });
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: true, dispatched: true });
    const facts = JSON.parse(readFileSync(join(world.receiptDir, `dispatch-${world.runId}.intent.json`), 'utf8')) as { facts: { args: string[] } };
    expect(facts.facts.args.at(-1)).toBe('-');
    expect(facts.facts.args).toContain(`mcp_servers.agent_browser.command=${JSON.stringify(handover.command)}`);
    expect(facts.facts.args).toContain(`mcp_servers.agent_browser.env.AGENT_BROWSER_SESSION=${JSON.stringify('test-session')}`);
  });

  it('sets the browser session variables for the child shell when a browser is handed over', async () => {
    const world = dispatchWorld('cli-codex');
    const capture = join(world.root, 'browser-env.txt');
    const handover = prepareBrowserHandover({ env: { ...BROWSER_ENV, AGENT_BROWSER_EXECUTABLE_PATH: '/opt/bots/start-chromium.sh' }, runDir: join(world.root, 'run'), client: CLIENT });
    const script = `printf '%s\\n' "SESSION=$\{AGENT_BROWSER_SESSION-<unset>}" "SOCKET=$\{AGENT_BROWSER_SOCKET_DIR-<unset>}" "SHOT=$\{AGENT_BROWSER_SCREENSHOT_DIR-<unset>}" "EXEC=$\{AGENT_BROWSER_EXECUTABLE_PATH-<unset>}" "BOUNDARY=$\{AGENT_BROWSER_CONTENT_BOUNDARIES-<unset>}" > ${capture}; echo ran-ok`;
    const outcome = await dispatchHeadless({
      ...world.input,
      browser: handover,
      buildCommand: () => ({ command: '/bin/sh', args: ['-c', script, 'exec', '--model', 'stub-model', '-'] }),
    });
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: true, dispatched: true });
    expect(readFileSync(capture, 'utf8')).toBe('SESSION=test-session\nSOCKET=/tmp/browser-test-sock\nSHOT=/tmp/browser-test-pictures\nEXEC=/opt/bots/start-chromium.sh\nBOUNDARY=1\n');
  });

  it('hands OpenCode the prepared config file beside an inherited config file', async () => {
    const world = dispatchWorld('cli-opencode', 'opencode-go/deepseek-v4.1-flash');
    const inherited = join(world.root, 'inherited-opencode.json');
    writeFileSync(inherited, `${JSON.stringify({ theme: 'dark' })}\n`);
    const capture = join(world.root, 'opencode-env.txt');
    const handover = prepareBrowserHandover({ env: BROWSER_ENV, runDir: join(world.root, 'run'), client: CLIENT });
    const script = `printf '%s\\n' "CONFIG=$\{OPENCODE_CONFIG-<unset>}" "DIR=$\{OPENCODE_CONFIG_DIR-<unset>}" > ${capture}; echo ran-ok`;
    const outcome = await dispatchHeadless({
      ...world.input,
      parentEnv: { ...world.input.parentEnv, OPENCODE_CONFIG: inherited },
      browser: handover,
      buildCommand: () => ({ command: '/bin/sh', args: ['-c', script] }),
    });
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: true, dispatched: true });
    const preparedPath = join(handover.opencodeConfigDir as string, 'opencode.json');
    expect(readFileSync(capture, 'utf8')).toBe(`CONFIG=${preparedPath}\nDIR=<unset>\n`);
    const config = JSON.parse(readFileSync(preparedPath, 'utf8')) as { theme: string; mcp: { servers: Record<string, unknown> } };
    expect(config.theme).toBe('dark');
    expect(config.mcp.servers['agent-browser']).toBeDefined();
  });

  it('refuses a browser handed over with a delegate before any child starts', async () => {
    const world = dispatchWorld('cli-codex');
    const marker = join(world.root, 'started.txt');
    const handover = prepareBrowserHandover({ env: BROWSER_ENV, runDir: join(world.root, 'run'), client: CLIENT });
    const outcome = await dispatchHeadless({
      ...world.input,
      browser: handover,
      delegate: 'codex-cloud',
      buildCommand: () => ({ command: '/bin/sh', args: ['-c', `echo started > ${marker}`] }),
    });
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: false, reason: BROWSER_TOOL_UNSUPPORTED, dispatched: false });
    expect(outcome.detail).toContain('delegated');
    expect(existsSync(marker)).toBe(false);
  });

  it('refuses a browser handed over with a host sandbox before any child starts', async () => {
    const world = dispatchWorld('cli-codex');
    const marker = join(world.root, 'started.txt');
    const handover = prepareBrowserHandover({ env: BROWSER_ENV, runDir: join(world.root, 'run'), client: CLIENT });
    const outcome = await dispatchHeadless({
      ...world.input,
      browser: handover,
      repoConfig: { ...defaultRepoConfig(), sandbox: { provider: 'fake' } },
      buildCommand: () => ({ command: '/bin/sh', args: ['-c', `echo started > ${marker}`] }),
    });
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: false, reason: BROWSER_TOOL_UNSUPPORTED, dispatched: false });
    expect(outcome.detail).toContain('sandboxed');
    expect(existsSync(marker)).toBe(false);
  });

  it('refuses a read-only Vibe dispatch before any child starts', async () => {
    const world = dispatchWorld('cli-mistral-vibe', 'deepseek-flash', 'read-only');
    const marker = join(world.root, 'started.txt');
    const handover = prepareBrowserHandover({ env: BROWSER_ENV, runDir: join(world.root, 'run'), client: CLIENT });
    const outcome = await dispatchHeadless({
      ...world.input,
      browser: handover,
      buildCommand: () => ({ command: '/bin/sh', args: ['--prompt-file', 'p.txt', '--enabled-tools', 'read_file', '-c', `echo started > ${marker}`] }),
    });
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: false, reason: BROWSER_TOOL_UNSUPPORTED, dispatched: false });
    expect(outcome.detail).toContain('cli-mistral-vibe');
    expect(existsSync(marker)).toBe(false);
  });
});

interface FakeStarter {
  calls: StartRunBrowserInput[];
  starter: (input: StartRunBrowserInput) => Promise<Result<BrowserRun>>;
  stops: () => number;
}

/** A stand-in browser starter that records its input and counts its stops. */
function fakeStarter(): FakeStarter {
  const calls: StartRunBrowserInput[] = [];
  let stopCount = 0;
  return {
    calls,
    stops: () => stopCount,
    starter: async (input) => {
      calls.push(input);
      const socketDir = join(input.runDir, 'test-sock');
      return {
        ok: true,
        value: {
          env: {
            AGENT_BROWSER_SESSION: 'test-session',
            AGENT_BROWSER_SOCKET_DIR: socketDir,
            AGENT_BROWSER_SCREENSHOT_DIR: join(input.runDir, 'pictures'),
            AGENT_BROWSER_IDLE_TIMEOUT_MS: '0',
          },
          client: CLIENT,
          session: 'test-session',
          socketDir,
          stop: async () => {
            stopCount += 1;
          },
        },
      };
    },
  };
}

/** Write the browser skill file a browser bot run reads by path. */
function writeBrowserSkill(skilledTree: string): string {
  const dir = join(skilledTree, '.skilled', 'skills', 'mcp-browser-use', 'mcp-agent-browser');
  mkdirSync(dir, { recursive: true });
  const path = join(dir, 'SKILL.md');
  writeFileSync(path, '# Browser skill\nUse the browser tools.\n');
  return path;
}

/** Start the test gateway service that hosts the egress proxy of a world. */
async function startTestGateway(world: ReturnType<typeof botWorld>): Promise<void> {
  const gateway = await startGateway({ stateRoot: world.stateRoot, identity: IDENTITY, keys: {}, port: 0 });
  if (!gateway.ok) throw new Error(`${gateway.reason}: ${gateway.detail ?? ''}`);
  closers.push(gateway.value.close);
}

/** The stub receipt a codex child left, with its argv read as well. */
function codexReceipt(world: ReturnType<typeof botWorld>, runId: string): { argv: string[]; env: Record<string, string>; prompt: string } {
  const receipt = stubReceipt(world, runId);
  if (receipt === null) throw new Error(`no stub receipt for run ${runId}`);
  return receipt as unknown as { argv: string[]; env: Record<string, string>; prompt: string };
}

describe('the runner browser wiring', () => {
  it('runs a bot with no browser field with the same arguments and environment and starts no browser', async () => {
    const world = botWorld();
    const fake = fakeStarter();
    writeBot(world, 'plainbot', ['---', 'id: plainbot', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', '---', 'Do the plain work.', ''].join('\n'));
    const outcome = await runBot(world.input('plainbot', { startBrowser: fake.starter, browserPlatform: 'linux' }));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'completed' });
    if (outcome.kind !== 'completed') throw new Error('expected a completed run');
    expect(fake.calls).toEqual([]);
    const receipt = codexReceipt(world, outcome.runId);
    expect(receipt.argv.join(' ')).not.toContain('agent_browser');
    expect(receipt.env.AGENT_BROWSER_SESSION).toBeUndefined();
    expect(receipt.prompt).not.toContain(BROWSER_SKILL_REF);
  }, 60_000);

  it('refuses a browser bot before anything starts when egress enforcement is off', async () => {
    const world = botWorld();
    const fake = fakeStarter();
    writeBot(world, 'browserbot', ['---', 'id: browserbot', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', 'browser: true', 'egress: {allow: [bot.example]}', '---', 'Do the work.', ''].join('\n'));
    const outcome = await runBot(world.input('browserbot', { startBrowser: fake.starter, browserPlatform: 'linux' }));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'refused', cause: 'browser-needs-egress' });
    expect(fake.calls).toEqual([]);
    expect(stubRunCount(world)).toBe(0);
  }, 60_000);

  it('refuses a browser bot before anything starts off Linux', async () => {
    const world = botWorld();
    const fake = fakeStarter();
    writeConfig(world.checkoutRoot, { identity: IDENTITY, egress: { enforce: true, allow: ['config.example'] } });
    writeBot(world, 'browserbot', ['---', 'id: browserbot', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', 'browser: true', 'egress: {allow: [bot.example]}', '---', 'Do the work.', ''].join('\n'));
    const outcome = await runBot(world.input('browserbot', { startBrowser: fake.starter, browserPlatform: 'darwin' }));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'refused', cause: 'browser-needs-linux' });
    expect(fake.calls).toEqual([]);
    expect(stubRunCount(world)).toBe(0);
  }, 60_000);

  it('refuses a read-only Claude browser bot without the locked start by name', async () => {
    const world = botWorld();
    const fake = fakeStarter();
    writeBrowserSkill(world.skilledTree);
    writeConfig(world.checkoutRoot, { identity: IDENTITY, egress: { enforce: true, allow: ['config.example'] } });
    writeBot(world, 'browserbot', ['---', 'id: browserbot', 'trigger: {kind: manual}', 'runtime: {kind: cli-claude-code}', 'isolation: shared', 'sandbox: read-only', 'locked_start: false', 'browser: true', 'egress: {allow: [bot.example]}', '---', 'Do the work.', ''].join('\n'));
    const outcome = await runBot(world.input('browserbot', { startBrowser: fake.starter, browserPlatform: 'linux' }));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'refused', cause: 'browser-tool-unsupported' });
    if (outcome.kind === 'refused') expect(outcome.detail).toContain('cli-claude-code');
    expect(fake.calls).toEqual([]);
    expect(stubRunCount(world)).toBe(0);
  }, 60_000);

  it('starts the browser before the child on its own token and stops it after the run', async () => {
    const world = botWorld();
    const fake = fakeStarter();
    const skillPath = writeBrowserSkill(world.skilledTree);
    writeConfig(world.checkoutRoot, { identity: IDENTITY, egress: { enforce: true, allow: ['config.example'] } });
    writeBot(world, 'browserbot', ['---', 'id: browserbot', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', 'browser: true', 'egress: {allow: [bot.example, "127.0.0.1"]}', '---', 'Do the work.', ''].join('\n'));
    await startTestGateway(world);

    const outcome = await runBot(world.input('browserbot', { startBrowser: fake.starter, browserPlatform: 'linux' }));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'completed' });
    if (outcome.kind !== 'completed') throw new Error('expected a completed run');

    expect(fake.calls).toHaveLength(1);
    const started = fake.calls[0] as StartRunBrowserInput;
    expect(started.checkoutRoot).toBe(world.checkoutRoot);
    expect(started.stateRoot).toBe(world.stateRoot);
    expect(started.profileDir).toBe(browserProfileDir(world.stateRoot, IDENTITY, 'browserbot'));
    expect(started.initialUrl).toBe('https://bot.example/');
    const browserProxy = new URL(started.proxyUrl);
    expect(browserProxy.username).toBe(outcome.runId);

    const receipt = codexReceipt(world, outcome.runId);
    expect(receipt.argv.join(' ')).toContain('mcp_servers.agent_browser.command=');
    expect(receipt.argv.join(' ')).toContain('mcp_servers.agent_browser.args=["mcp"]');
    expect(receipt.argv.join(' ')).toContain('AGENT_BROWSER_SESSION');
    expect(receipt.argv.at(-1)).toBe('-');
    expect(receipt.prompt).toContain(`Pinned skill ${BROWSER_SKILL_REF}`);
    const mainProxy = new URL(receipt.env.HTTPS_PROXY ?? '');
    expect(mainProxy.username).toBe(outcome.runId);
    expect(mainProxy.password).not.toBe(browserProxy.password);
    expect(receipt.env.AGENT_BROWSER_SESSION).toBe('test-session');
    expect(receipt.env.AGENT_BROWSER_SOCKET_DIR).toContain('test-sock');

    expect(fake.stops()).toBe(1);
    const tokens = egressPaths(identityStatePaths(world.stateRoot, IDENTITY).base).tokens;
    expect(existsSync(tokens) ? readdirSync(tokens) : []).toEqual([]);

    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId);
    if (!read.ok) throw new Error(read.reason);
    const digest = createHash('sha256').update(readFileSync(skillPath)).digest('hex');
    expect(read.value.record.posture.skillReferences).toEqual([{ ref: BROWSER_SKILL_REF, digest }]);
  }, 120_000);

  it('refuses with the start reason and revokes both tokens when the browser does not come up', async () => {
    const world = botWorld();
    writeBrowserSkill(world.skilledTree);
    writeConfig(world.checkoutRoot, { identity: IDENTITY, egress: { enforce: true, allow: ['config.example'] } });
    writeBot(world, 'browserbot', ['---', 'id: browserbot', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', 'browser: true', 'egress: {allow: [bot.example]}', '---', 'Do the work.', ''].join('\n'));
    await startTestGateway(world);
    const failingStarter: FakeStarter['starter'] = async () => ({ ok: false, reason: BROWSER_BWRAP_MISSING, detail: 'bubblewrap is not on the path' });

    const outcome = await runBot(world.input('browserbot', { startBrowser: failingStarter, browserPlatform: 'linux' }));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'refused', cause: 'browser-bwrap-missing' });
    expect(stubRunCount(world)).toBe(0);
    const tokens = egressPaths(identityStatePaths(world.stateRoot, IDENTITY).base).tokens;
    expect(existsSync(tokens) ? readdirSync(tokens) : []).toEqual([]);
  }, 120_000);

  it('stops a started browser when the hand-over cannot be prepared', async () => {
    const root = tempDir('browser-start-stop-');
    const runDir = join(root, 'run-file');
    writeFileSync(runDir, 'not a folder\n');
    const fake = fakeStarter();
    const started = await startRunBrowserForRun({
      runId: 'browser-start-stop-run',
      profileDir: join(root, 'profile'),
      runDir,
      proxyUrl: 'http://127.0.0.1:47811',
      checkoutRoot: root,
      stateRoot: root,
      env: { PATH: '/usr/bin:/bin' },
      allow: ['bot.example'],
      starter: fake.starter,
    });
    expect(started).toMatchObject({ ok: false, reason: BROWSER_START_FAILED });
    expect(fake.calls).toHaveLength(1);
    expect(fake.stops()).toBe(1);
  });

  it('starts no second browser while the first run of the same bot is live', async () => {
    const world = botWorld();
    const fake = fakeStarter();
    writeBrowserSkill(world.skilledTree);
    writeConfig(world.checkoutRoot, { identity: IDENTITY, egress: { enforce: true, allow: ['config.example'] } });
    writeBot(world, 'browserbot', ['---', 'id: browserbot', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', 'browser: true', 'egress: {allow: [bot.example]}', '---', 'Do the work.', 'STUB:sleep-unless-flag=60', ''].join('\n'));
    await startTestGateway(world);

    const first = runBot(world.input('browserbot', { startBrowser: fake.starter, browserPlatform: 'linux' }));
    await waitFor(() => fake.calls.length === 1 && stubRunCount(world) === 1);
    const second = await runBot(world.input('browserbot', { startBrowser: fake.starter, browserPlatform: 'linux' }));
    expect(second, JSON.stringify(second)).toMatchObject({ kind: 'refused', cause: 'lease-held' });
    expect(fake.calls).toHaveLength(1);
    expect(stubRunCount(world)).toBe(1);

    writeFileSync(join(world.home, 'fast-flag'), '');
    const firstOutcome = await first;
    expect(firstOutcome, JSON.stringify(firstOutcome)).toMatchObject({ kind: 'completed' });
    expect(fake.stops()).toBe(1);
  }, 120_000);
});
