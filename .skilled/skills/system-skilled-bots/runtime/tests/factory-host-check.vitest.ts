// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Host Check Tests
// ───────────────────────────────────────────────────────────────────
//
// Every refusal of the host check, each from a host that is safe in all other
// points. The start commands are the ones a run gets, built against the stub
// executors and never started. No case reads the real agents folder, the
// keychain or a file in the home folder of the person.

import { existsSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { checkHost, factoryRunEnv } from '../factory/host-check.js';
import { lineageCommandBuilder, READ_DIR_ENV } from '../lib/dispatch.js';
import { PINNED_IDENTITY_ENV } from '../lib/identity.js';
import { defaultSeams, DRAIN_ID } from '../lib/installer.js';
import { LABEL_PREFIX } from '../lib/label.js';
import { identityStatePaths, installFile, PINNED_STATE_ROOT_ENV, writeStateFile } from '../lib/state-root.js';
import { commitToBase, makeFactoryWorld, WORLD_APP, WORLD_IDENTITY, worldVault, writeFiles } from './support/factory-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { HostCheckInput } from '../factory/host-check.js';
import type { CommandBuilder } from '../lib/dispatch.js';
import type { FactoryWorld } from './support/factory-support.js';

afterEach(cleanupTemp);

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const CODEX_CONFIG = '.codex/config.toml';
const TICKET = 'bots/factory-ticket/BOT.md';
const REVIEW = 'bots/factory-review/BOT.md';

interface Host {
  world: FactoryWorld;
  input: HostCheckInput;
  /** Stands in for the agents folder of the person. */
  agents: string;
}

function safeHost(profile: Record<string, unknown> = {}): Host {
  const world = makeFactoryWorld(profile, { bots: true });
  mkdirSync(world.loaded.paths.job);
  const agents = tempDir('factory-agents-');
  const input: HostCheckInput = {
    loaded: world.loaded,
    env: world.env,
    skilledTree: world.skilledTree as string,
    vault: worldVault(world),
    installer: { agentsDir: agents, plutil: defaultSeams().plutil },
  };
  return { world, input, agents };
}

/** A definition in the form of the recipes, with lines added to its frontmatter. */
function definition(id: string, runtime: string, sandbox: string, extra = '', seconds = 1800): string {
  return `---
id: ${id}
trigger: {kind: queue, name: factory}
runtime: {kind: ${runtime}}
sandbox: ${sandbox}
isolation: ${extra.startsWith('deliver') ? 'worktree' : 'shared'}
budget: {timeoutSeconds: ${seconds}}
${extra}
---
Do the work.
`;
}

/** The real builder with something changed in the arguments of one CLI. */
function changed(command: string, change: (args: string[]) => string[]): CommandBuilder {
  return (input) => {
    const built = lineageCommandBuilder(input);
    return built.command === command ? { ...built, args: change(built.args) } : built;
  };
}

/** Take the first run of these arguments out, and fail when the real command does not hold it. */
const without = (...part: string[]) => (args: string[]): string[] => {
  const at = args.findIndex((_, start) => part.every((entry, offset) => args[start + offset] === entry));
  if (at < 0) throw new Error(`the real command does not hold ${part.join(' ')}`);
  return [...args.slice(0, at), ...args.slice(at + part.length)];
};

const refusedWith = (reason: string, detail = ''): object => ({ ok: false, reason, detail: expect.stringContaining(detail) as string });
const PASSED = { ok: true, value: null };

// ───────────────────────────────────────────────────────────────────
// 2. THE HOST
// ───────────────────────────────────────────────────────────────────

describe('host', () => {
  it('passes a clean host, also under a stray identity, and starts nothing', () => {
    const { world, input } = safeHost();
    expect(checkHost(input)).toEqual(PASSED);
    expect(checkHost({ ...input, env: { ...world.env, [PINNED_IDENTITY_ENV]: 'other/place' } })).toEqual(PASSED);
    expect(existsSync(join(world.env.HOME as string, 'stub-receipts'))).toBe(false);
  });

  it('gives a run the state root and the job folder of the factory and no stray identity', () => {
    const { world } = safeHost();
    const env = factoryRunEnv(world.loaded, { ...world.env, [PINNED_IDENTITY_ENV]: 'other/place' });
    expect(env[PINNED_STATE_ROOT_ENV]).toBe(world.loaded.paths.botsState);
    expect(env[READ_DIR_ENV]).toBe(world.loaded.paths.job);
    expect(PINNED_IDENTITY_ENV in env).toBe(false);
  });

  // Plumbing only: the words come from the seam above, so this case proves the refusal reaches the result.
  it('refuses a host when the capture tools seam reports the lock tools are absent and names the package', () => {
    const { input } = safeHost();
    const result = checkHost({ ...input, captureTools: () => 'bubblewrap is missing: install the bubblewrap package' });
    expect(result).toEqual(refusedWith('capture-unavailable', 'bubblewrap'));
  });

  it('missing bubblewrap names the exact bubblewrap package', async () => {
    const linux = await import('../factory/capture-lock-linux.js');
    expect(typeof linux.linuxUnavailable).toBe('function');
    expect(linux.linuxUnavailable({}, { bubblewrap: () => null, chrome: () => '/usr/bin/chromium' }))
      .toBe('bubblewrap is missing: install the bubblewrap package (apt install bubblewrap)');
  });

  it('refuses a snap browser for the capture lock and names a browser outside snap', async () => {
    const linux = await import('../factory/capture-lock-linux.js');
    expect(typeof linux.linuxUnavailable).toBe('function');
    expect(linux.linuxUnavailable({}, { bubblewrap: () => '/usr/bin/bwrap', chrome: () => '/snap/bin/chromium' })).toContain('snap wrapper that cannot run inside the lock');
  });

  it('refuses a clone that is not there', () => {
    const { world, input } = safeHost();
    rmSync(world.loaded.profile.clone, { recursive: true });
    expect(checkHost(input)).toEqual(refusedWith('clone-missing', world.loaded.profile.clone));
  });

  it('refuses a secret whose value lies in a file', () => {
    const { world, input } = safeHost();
    const time = '2026-12-22T10:00:00.000Z';
    writeStateFile(join(identityStatePaths(world.loaded.paths.botsState, world.loaded.identity).secrets, 'index.json'), {
      schemaVersion: 1,
      entries: { [WORLD_APP.keySecret]: { backend: 'file', createdAt: time, updatedAt: time, setBy: 'test' } },
    });
    expect(checkHost(input)).toEqual(refusedWith('secret-in-file', WORLD_APP.keySecret));
  });

  it('refuses a runtime tree that a bot can write, also through a link', () => {
    const { world, input } = safeHost();
    const { clone } = world.loaded.profile;
    const link = join(tempDir('factory-link-'), 'tree');
    symlinkSync(clone, link);
    const linkedPrograms = tempDir('factory-programs-');
    mkdirSync(join(clone, '.skilled'));
    symlinkSync(join(clone, '.skilled'), join(linkedPrograms, '.skilled'));
    const tree = join(world.loaded.paths.trees, 'one');
    mkdirSync(tree, { recursive: true });
    const temp = join(world.env.TMPDIR as string, 'tree');
    mkdirSync(temp);

    for (const skilledTree of [clone, link, linkedPrograms, tree, temp, '/tmp']) {
      expect(checkHost({ ...input, skilledTree }), skilledTree).toEqual(refusedWith('runtime-tree-writable', skilledTree));
    }
    expect(checkHost({ ...input, skilledTree: join(link, 'absent') })).toEqual(refusedWith('runtime-tree-missing'));
  });

  it('refuses an installed drain job, also when its record does not read', () => {
    const { world, input } = safeHost();
    const record = installFile(world.loaded.paths.botsState, world.loaded.identity, DRAIN_ID);
    writeStateFile(record, {});
    writeFileSync(record, '{');
    expect(checkHost(input)).toEqual(refusedWith('drain-job-installed', record));
  });

  it('refuses a hub job on the clone and not one on another checkout', () => {
    const { world, input, agents } = safeHost();
    const job = (name: string, checkout: string): void => writeFileSync(join(agents, `${LABEL_PREFIX}${name}.plist`), `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict><key>ProgramArguments</key><array><string>node</string><string>--repo</string><string>${checkout}</string></array></dict></plist>
`);
    job('other', tempDir('factory-other-'));
    expect(checkHost(input)).toEqual(PASSED);
    const link = join(tempDir('factory-link-'), 'clone');
    symlinkSync(world.loaded.profile.clone, link);
    job('mine', link);
    expect(checkHost(input)).toEqual(refusedWith('clone-job-installed', `${LABEL_PREFIX}mine`));
  });

  it('refuses a hub job file that does not read and takes a readable one without a checkout', () => {
    const { input, agents } = safeHost();
    writeFileSync(join(agents, `${LABEL_PREFIX}tunnel.plist`), `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict><key>ProgramArguments</key><array><string>tunnel</string></array></dict></plist>
`);
    expect(checkHost(input)).toEqual(PASSED);
    writeFileSync(join(agents, `${LABEL_PREFIX}broken.plist`), '<plist');
    expect(checkHost(input)).toEqual(refusedWith('clone-job-installed', `${LABEL_PREFIX}broken does not read`));
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. THE CONFIG OF THE CLONE
// ───────────────────────────────────────────────────────────────────

describe('bots config of the clone', () => {
  it.each([
    ['clone-state-root-set', { stateRoot: '/elsewhere' }, 'stateRoot'],
    ['question-days-mismatch', { needsYou: { expiryDays: 3 } }, 'questionDays is 7'],
    ['identity-mismatch', { identity: 'other/place' }, 'other/place'],
    ['launch-unlocked', { sandbox: { provider: 'fake' } }, 'sandbox.provider is fake'],
    ['launch-unlocked', { nonsense: true }, 'nonsense'],
  ])('refuses %s for %j', (reason, config, detail) => {
    const { world, input } = safeHost();
    commitToBase(world, { 'bots/config.json': JSON.stringify(config) });
    expect(checkHost(input)).toEqual(refusedWith(reason, detail));
  });

  it('reads the working file too when the next run starts on it', () => {
    const { world, input } = safeHost();
    writeFiles(world.loaded.profile.clone, { 'bots/config.json': '{"sandbox": {"provider": "fake"}}' });
    expect(checkHost(input)).toEqual(PASSED);
    expect(checkHost({ ...input, isCloneReady: true })).toEqual(refusedWith('launch-unlocked', 'sandbox.provider is fake'));
  });

  it('takes its own identity in another case and a provider that is off', () => {
    const { world, input } = safeHost();
    commitToBase(world, { 'bots/config.json': JSON.stringify({ identity: WORLD_IDENTITY.toUpperCase(), sandbox: { provider: 'off' } }) });
    expect(checkHost(input)).toEqual(PASSED);
  });
});

describe('Codex config of the clone', () => {
  const SERVER = `[mcp_servers.code_mode]
command = "node"
args = [".skilled/bin/mcp-code-mode-launcher.cjs"]
default_tools_approval_mode = "approve"

[mcp_servers.code_mode.env]
UTCP_CONFIG_FILE = ".utcp_config.json"
`;

  it.each([
    ['server in the clone config', SERVER],
    ['an inline table', 'mcp_servers = { code_mode = { command = "node" } }\n'],
    ['a dotted key', 'mcp_servers.code_mode.command = "node"\n'],
    ['quoted names', "[ \"mcp\\u005fservers\" . 'code_mode' ]\n"],
    ['a profile', '[profiles.work.mcp_servers.code_mode]\ncommand = "node"\n'],
  ])('names the server of %s', (_name, text) => {
    const { world, input } = safeHost();
    commitToBase(world, { [CODEX_CONFIG]: text });
    expect(checkHost(input)).toEqual(refusedWith('connector-configured', `code_mode in ${CODEX_CONFIG}`));
  });

  it.each([
    ['a table', '[sandbox_workspace_write]\nnetwork_access = true # for installs\n', 'sandbox_workspace_write.network_access'],
    ['an inline table', 'sandbox_workspace_write = { writable_roots = ["/a", "/b"], network_access = true }\n', 'network_access'],
    ['a permission profile', '[permissions.work.network]\nenabled = true\n', 'permissions.work.network.enabled'],
    ['full access', "sandbox_mode = 'danger-full-access'\n", 'sandbox_mode'],
    ['full access in a text of more lines', 'sandbox_mode = """\ndanger-full-access"""\n', 'sandbox_mode'],
    ['full access of a profile written with an escape', 'default_permissions = """:\\u0064anger-full-access"""\n', 'default_permissions'],
    ['a text that does not read', 'network_access = "tr\n', 'does not read'],
  ])('refuses the network opened by %s', (_name, text, detail) => {
    const { world, input } = safeHost();
    commitToBase(world, { [CODEX_CONFIG]: text });
    expect(checkHost(input)).toEqual(refusedWith('codex-network-open', detail));
  });

  it('passes comments, texts and settings that open nothing', () => {
    const { world, input } = safeHost();
    commitToBase(world, {
      [CODEX_CONFIG]: `# [mcp_servers.code_mode]
model_context_window = 1.5
since = 2026-12-22 10:00:00.5
note = "network_access = true # \\"[mcp_servers.x]\\""
more = """
[mcp_servers.x]
network_access = true
"""
[[hooks]]
list = [
  "a", # [mcp_servers.y]
  { name = 'b' },
]
[sandbox_workspace_write]
# network_access = true
network_access = false
`,
    });
    expect(checkHost(input)).toEqual(PASSED);
  });

  it('leaves the config in the home folder to the locked start', () => {
    const { world, input } = safeHost();
    writeFiles(world.env.HOME as string, { [CODEX_CONFIG]: SERVER });
    expect(checkHost(input)).toEqual(PASSED);
  });

  it('reads the working files only when the next run starts on them', () => {
    const { world, input } = safeHost();
    writeFiles(world.loaded.profile.clone, { [CODEX_CONFIG]: '[sandbox_workspace_write]\nnetwork_access = true\n' });
    expect(checkHost(input)).toEqual(PASSED);
    expect(checkHost({ ...input, isCloneReady: true })).toEqual(refusedWith('codex-network-open', 'network_access'));
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. THE BOTS
// ───────────────────────────────────────────────────────────────────

describe('bot definitions', () => {
  it.each([
    ['delegate', 'delegate: codex-cloud'],
    ['apps', 'apps: [code_mode]'],
    ['secrets', 'secrets: some-key'],
    ['egress', 'egress: {allow: [example.com]}'],
    ['precheck', 'precheck: "true"'],
    ['postcheck', 'postcheck: "true"'],
    ['deliver', 'deliver: pull-request\nbase: main'],
    ['locked_start: false', 'locked_start: false'],
  ])('refuses the key %s', (key, line) => {
    const { world, input } = safeHost();
    commitToBase(world, { [TICKET]: definition('factory-ticket', 'cli-codex', 'workspace-write', line) });
    expect(checkHost(input)).toEqual(refusedWith('launch-unlocked', `factory-ticket: its definition sets ${key}`));
  });

  it.each([
    ['cli-opencode', 'read-only'],
    ['cli-claude-code', 'workspace-write'],
  ])('refuses %s with the sandbox %s, which has no locked start', (runtime, sandbox) => {
    const { world, input } = safeHost();
    commitToBase(world, { [REVIEW]: definition('factory-review', runtime, sandbox) });
    expect(checkHost(input)).toEqual(refusedWith('launch-unlocked', 'factory-review'));
  });

  it('refuses a definition that asks for the whole host', () => {
    const { world, input } = safeHost();
    commitToBase(world, { [TICKET]: definition('factory-ticket', 'cli-codex', 'danger-full-access') });
    expect(checkHost(input)).toEqual(refusedWith('codex-network-open', 'factory-ticket'));
  });

  it('refuses a time limit over the one of the profile and takes an equal one', () => {
    const { world, input } = safeHost({ limits: { runSeconds: 3600 } });
    expect(checkHost(input)).toEqual(PASSED);
    commitToBase(world, { [TICKET]: definition('factory-ticket', 'cli-codex', 'workspace-write', '', 3601) });
    const result = checkHost(input);
    expect(result).toEqual(refusedWith('run-limit-too-high', 'factory-ticket is 3601'));
    expect(result).toEqual(refusedWith('run-limit-too-high', 'runSeconds is 3600'));
  });

  it('refuses a profile bot without a definition', () => {
    const { input } = safeHost({ bots: { 'factory-fix': { rule: 'fix' } } });
    expect(checkHost(input)).toEqual(refusedWith('launch-unlocked', 'factory-fix'));
  });

  it('judges the committed definition and not what a failed run left', () => {
    const { world, input } = safeHost();
    writeFiles(world.loaded.profile.clone, {
      [TICKET]: definition('factory-ticket', 'cli-codex', 'workspace-write', 'locked_start: false'),
      'bots/config.json': '{"stateRoot": "/elsewhere"}',
    });
    expect(checkHost(input)).toEqual(PASSED);
  });
});

describe('start commands', () => {
  it.each([
    ['--ignore-rules', 'launch-unlocked', ['--ignore-rules']],
    ['--ignore-user-config', 'connector-configured', ['--ignore-user-config']],
    ['web_search="disabled"', 'codex-web-search-live', ['-c', 'web_search="disabled"']],
    ['features.apps=false', 'launch-unlocked', ['-c', 'features.apps=false']],
    ['features.plugins=false', 'launch-unlocked', ['-c', 'features.plugins=false']],
    ['features.memories=false', 'launch-unlocked', ['-c', 'features.memories=false']],
  ])('refuses a Codex command without %s', (part, reason, args) => {
    const { input } = safeHost();
    expect(checkHost({ ...input, buildCommand: changed('codex', without(...args)) })).toEqual(refusedWith(reason, part));
  });

  it.each([
    ['codex-web-search-live', ['--search']],
    ['codex-web-search-live', ['-c', 'web_search="live"']],
    ['codex-network-open', ['-c', 'sandbox_workspace_write.network_access=true']],
    ['codex-network-open', ['--dangerously-bypass-approvals-and-sandbox']],
    ['codex-network-open', ['-c', 'sandbox_workspace_write={network_access=true}']],
    ['codex-network-open', ['-c', 'sandbox_workspace_write.network_access = true']],
    ['codex-network-open', ['--sandbox=danger-full-access']],
    ['codex-web-search-live', ['--config=web_search="live"']],
    ['connector-configured', ['-c', 'mcp_servers.code_mode.command="node"']],
    ['launch-unlocked', ['-c', 'features.apps=true']],
    ['launch-unlocked', ['--enable', 'apps']],
  ])('refuses as %s a Codex command with %j added', (reason, added) => {
    const { input } = safeHost();
    expect(checkHost({ ...input, buildCommand: changed('codex', (args) => [...args, ...added]) })).toEqual(refusedWith(reason, 'factory-ticket'));
  });

  it.each([
    ['--strict-mcp-config', 'connector-configured', ['--strict-mcp-config']],
    ['--restricted', 'launch-unlocked', ['--restricted']],
    ['--tools', 'launch-unlocked', ['--tools', 'Read,Grep,Glob']],
  ])('refuses a Claude command without %s', (part, reason, args) => {
    const { input } = safeHost();
    expect(checkHost({ ...input, buildCommand: changed('claude', without(...args)) })).toEqual(refusedWith(reason, part));
  });

  it.each([
    ['connector-configured', ['--mcp-config', 'servers.json']],
    ['launch-unlocked', ['--tools=Bash']],
  ])('refuses as %s a Claude command with %j added', (reason, added) => {
    const { input } = safeHost();
    expect(checkHost({ ...input, buildCommand: changed('claude', (args) => [...args, ...added]) })).toEqual(refusedWith(reason, 'factory-review'));
  });

  it('refuses a Claude command without --add-dir for the job folder', () => {
    const { world, input } = safeHost();
    const { job } = world.loaded.paths;
    expect(checkHost({ ...input, buildCommand: changed('claude', without('--add-dir', job)) })).toEqual(refusedWith('launch-unlocked', `--add-dir ${job}`));
  });

  it('refuses a command that cannot be built, without the CLI or without the job folder', () => {
    const { world, input } = safeHost();
    expect(checkHost({ ...input, env: { ...world.env, PATH: '/usr/bin:/bin' } })).toEqual(refusedWith('launch-unlocked', 'cannot be built'));
    rmSync(world.loaded.paths.job, { recursive: true });
    expect(checkHost(input)).toEqual(refusedWith('launch-unlocked', 'cannot be built'));
  });
});
