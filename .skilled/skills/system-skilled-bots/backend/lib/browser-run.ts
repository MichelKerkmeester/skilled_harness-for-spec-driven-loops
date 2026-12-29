// ───────────────────────────────────────────────────────────────────
// MODULE: Browser Run Wiring
// ───────────────────────────────────────────────────────────────────
//
// The runner side of one bot run that asked for the closed browser. This
// module mints the second proxy token whose list is only the sites the bot
// itself listed, prepares the hand-over files each AI tool reads and
// splices the way into a built command before starting the browser. A bot
// that asks for no browser never reaches this module, so its command line
// and its environment stay exactly as they were.
//
// The browser token is narrower than the run token on purpose. The shared
// allowlist builder adds the model hosts and the GitHub hosts a run needs,
// and the browser must reach none of them, so its token record holds only
// the bot list and the proxy serves a token record as written.
//
// Each tool reads its way in from a different place. Claude takes a config
// file named on its command line, Codex takes dotted config keys, OpenCode
// takes a config file or the folder the builder chose, Pi takes an extension
// file and Vibe takes an entry in the config file of its per-run home. Where
// a mode of a tool cannot call the browser tools at all, the hand-over refuses
// by name instead of handing over a server the model could never call.

import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { BROWSER_START_FAILED, startRunBrowser } from './browser.js';
import { buildExactEgressAllowlist, mintEgressToken, parseEgressEntry, withEgressCredentials } from './egress.js';
import { identityStatePaths } from './state-root.js';

import type { BrowserClientSpace, BrowserRun, StartRunBrowserInput } from './browser.js';
import type { BuiltCommand } from './dispatch.js';
import type { EgressPaths } from './egress.js';
import type { Result } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The refusal of a tool and mode pair that cannot call the browser tools. */
export const BROWSER_TOOL_UNSUPPORTED = 'browser-tool-unsupported';

/** The name the browser MCP server carries in every tool config. */
export const BROWSER_MCP_SERVER_NAME = 'agent-browser';

/** The name the browser MCP server carries in a Codex config key. */
export const BROWSER_CODEX_SERVER_NAME = 'agent_browser';

/**
 * What the runner hands to dispatch for one run browser: the environment a
 * client of the browser carries and the script that starts the MCP server in
 * its closed space along with the hand-over files that were prepared in the run folder.
 */
export interface BrowserHandover {
  /** The environment the MCP server process carries. It holds no proxy credential. */
  env: Record<string, string>;
  /** The script that starts agent-browser in the closed client space. */
  command: string;
  /** The Claude config file path, when one was prepared. */
  claudeConfig?: string;
  /** The OpenCode config folder path, when one was prepared. */
  opencodeConfigDir?: string;
  /** The Pi extension file that registers the browser server, when one was prepared. */
  piExtension?: string;
}

/** One minted browser proxy token beside the paths that hold its record. */
export interface BrowserEgressToken {
  paths: EgressPaths;
  token: string;
  /** The loopback proxy URL with the browser token as credentials. */
  proxyUrl: string;
}

/** Why a tool and mode pair cannot take the browser, or null when it can. */
export interface BrowserToolRefusal {
  detail: string;
}

// ───────────────────────────────────────────────────────────────────
// 2. PROFILE, TOKEN AND FIRST PAGE
// ───────────────────────────────────────────────────────────────────

/** The durable Chromium profile folder of one bot, below its identity state. */
export function browserProfileDir(stateRoot: string, identity: string, botId: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'browser-profiles', botId);
}

/**
 * Mint the browser proxy token for one run. Its record holds only the bot
 * allowlist in canonical form, so the shared builder hosts stay out of it.
 *
 * @param input.proxyBase - The loopback proxy origin of the running gateway service.
 * @returns The token, its paths and its credentialed proxy URL.
 */
export function mintBrowserEgressToken(input: {
  paths: EgressPaths;
  runId: string;
  allow: readonly string[];
  refusalsFile?: string | null;
  expiresAt?: string | null;
  proxyBase: string;
}): BrowserEgressToken {
  const token = mintEgressToken(input.paths, {
    runId: input.runId,
    allow: buildExactEgressAllowlist(input.allow).entries,
    ...(input.refusalsFile === undefined ? {} : { refusalsFile: input.refusalsFile }),
    ...(input.expiresAt === undefined ? {} : { expiresAt: input.expiresAt }),
  });
  return { paths: input.paths, token, proxyUrl: withEgressCredentials(input.proxyBase, input.runId, token) };
}

/**
 * The first page the browser supervisor opens: the first exact site of the
 * bot list as a web address. A wildcard entry names no page of its own so
 * it is skipped and a list with no exact site opens a blank page.
 */
export function browserInitialUrl(allow: readonly string[]): string {
  for (const entry of allow) {
    const parsed = parseEgressEntry(entry);
    if (parsed === null || parsed.wildcard) continue;
    const port = parsed.port ?? 443;
    const host = parsed.host.includes(':') ? `[${parsed.host}]` : parsed.host;
    const portPart = port === 443 || port === 80 ? '' : `:${port}`;
    return `${port === 80 ? 'http' : 'https'}://${host}${portPart}/`;
  }
  return 'about:blank';
}

// ───────────────────────────────────────────────────────────────────
// 3. HAND-OVER FILES
// ───────────────────────────────────────────────────────────────────

/** The environment an MCP server of this browser carries. */
export function browserServerEnv(env: Record<string, string>): Record<string, string> {
  return { ...env, AGENT_BROWSER_CONTENT_BOUNDARIES: '1' };
}

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

/**
 * The script that starts a browser client in its closed space. Each tool
 * passes on another part of its own environment, a proxy with a token among
 * it, so the script clears all of it and sets only the values named here.
 */
export function browserClientScript(client: BrowserClientSpace, env: Record<string, string>): string {
  const values = Object.entries({ ...client.env, ...env }).flatMap(([key, value]) => ['--setenv', key, value]);
  const words = [client.program, '--clearenv', ...values, ...client.args].map(shellQuote);
  return `#!/bin/sh\nexec ${words.join(' ')} "$@"\n`;
}

function writeJson(path: string, value: unknown): string {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  return path;
}

/**
 * Prepare the hand-over files of one run under its browser folder (one per
 * tool that reads a file) and return the hand-over dispatch splices in. The
 * files hold the session environment of the browser and no credential, so
 * they may sit in the run folder as evidence.
 *
 * @param input.env - The environment a client of the started browser carries.
 * @param input.runDir - The folder of this run.
 * @param input.client - The closed space the client starts in.
 */
export function prepareBrowserHandover(input: {
  env: Record<string, string>;
  runDir: string;
  client: BrowserClientSpace;
}): BrowserHandover {
  const env = browserServerEnv(input.env);
  const folder = join(input.runDir, 'browser');
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const command = join(folder, 'client.sh');
  writeFileSync(command, browserClientScript(input.client, env), { mode: 0o700 });
  const claudeConfig = writeJson(join(folder, 'claude-mcp.json'), {
    mcpServers: {
      [BROWSER_MCP_SERVER_NAME]: { command, args: ['mcp'], env },
    },
  });
  const opencodeDir = join(folder, 'opencode-config');
  mkdirSync(opencodeDir, { recursive: true, mode: 0o700 });
  const opencodeConfigDir = opencodeDir;
  writeJson(join(opencodeDir, 'opencode.json'), openCodeServerConfig(command, env));
  const piExtension = join(folder, 'pi-browser.mjs');
  writeFileSync(piExtension, piBrowserExtension(command, env), { mode: 0o600 });
  return { env, command, claudeConfig, opencodeConfigDir, piExtension };
}

/**
 * The Pi extension that registers the browser MCP server for one session. A
 * swapped agent folder would hand it over too, but the login, the models and
 * the sessions of Pi live in that folder, so the run would start without them.
 * Direct exposure makes Pi wait for the server before its first prompt.
 */
export function piBrowserExtension(command: string, env: Record<string, string>): string {
  const server = { command, args: ['mcp'], env, exposure: 'direct' };
  return `export default (pi) => {\n  pi.registerMcpServer(${JSON.stringify(BROWSER_MCP_SERVER_NAME)}, ${JSON.stringify(server)});\n};\n`;
}

/** The OpenCode config value that registers the browser MCP server. */
export function openCodeServerConfig(command: string, env: Record<string, string>): Record<string, unknown> {
  return {
    mcp: {
      servers: {
        [BROWSER_MCP_SERVER_NAME]: {
          type: 'local',
          command: [command, 'mcp'],
          enabled: true,
          environment: env,
        },
      },
    },
  };
}

// ───────────────────────────────────────────────────────────────────
// 4. TOOL SUPPORT AND SPLICING
// ───────────────────────────────────────────────────────────────────

/** Whether a Pi tool list names an MCP tool, in any spelling a builder uses for one. */
function piToolsNameMcpTool(tools: string): boolean {
  return tools.split(/[,\s]+/).some((tool) => /mcp/i.test(tool) || tool.startsWith('agent_browser') || tool.includes('agent-browser'));
}

/** The tool list a Pi command carries, given as a separate argument or with an equals sign. */
function piToolsList(args: readonly string[]): string | null {
  for (let at = 0; at < args.length; at += 1) {
    const arg = args[at] as string;
    if (arg.startsWith('--tools=')) return arg.slice('--tools='.length);
    if (arg === '--tools') return args[at + 1] ?? null;
  }
  return null;
}

const CLAUDE_NEEDS_LOCK = 'cli-claude-code takes the browser only with sandbox read-only and its locked start, because any other start refuses the browser MCP tools';

/** Whether a Claude command starts without a shell, foreign servers or settings files. */
function isLockedClaudeStart(args: readonly string[]): boolean {
  return args.includes('--strict-mcp-config') && args.includes('--restricted') && args[args.indexOf('--tools') + 1] === 'Read,Grep,Glob';
}

/**
 * Why a built command cannot call the browser tools, read from the shape
 * the lineage builder gave it. Claude takes the browser only on its locked
 * read-only start, because the hand-over can open that one for the browser
 * tools alone. A read-only OpenCode run denies
 * every action but the read actions. A read-only Vibe run enables the one
 * read tool only. A read-only Pi run names only the read tools in its tool
 * list, so a browser tool registered there is never offered to the model.
 */
export function browserToolRefusalForBuilt(kind: string, built: { args: readonly string[] }): BrowserToolRefusal | null {
  if (kind === 'cli-claude-code') {
    return isLockedClaudeStart(built.args) ? null : { detail: CLAUDE_NEEDS_LOCK };
  }
  if (kind === 'cli-opencode') {
    const at = built.args.indexOf('--agent');
    if (at !== -1 && built.args[at + 1] === 'build') {
      return { detail: 'cli-opencode read-only permission config denies every tool but the read actions, so the browser MCP tools cannot be called' };
    }
    return null;
  }
  if (kind === 'cli-mistral-vibe') {
    if (built.args.includes('--enabled-tools')) {
      return { detail: 'cli-mistral-vibe read-only enables the read tool only, so the browser MCP tools cannot be called' };
    }
    return null;
  }
  if (kind === 'cli-pi') {
    if (built.args.includes('--no-mcp')) {
      return { detail: 'cli-pi starts with MCP disabled, so the browser MCP server cannot be handed over' };
    }
    const tools = piToolsList(built.args);
    if (tools !== null && !piToolsNameMcpTool(tools)) {
      return { detail: 'cli-pi read-only tool list names no MCP tool, so the browser MCP tools cannot be called' };
    }
    return null;
  }
  if (kind === 'cli-codex') return null;
  return { detail: `${kind} has no way in for the browser MCP server` };
}

/**
 * Why the posture a runner resolved cannot take the browser, or null when
 * it can. This is the same judgement as the built-command check, made
 * before anything starts from the posture values alone.
 */
export function browserToolRefusalForPosture(input: {
  kind: string;
  sandbox: string | null;
  lockedStart: boolean;
  delegate: boolean;
  hostSandboxed: boolean;
}): BrowserToolRefusal | null {
  if (input.delegate) {
    return { detail: 'a delegated run starts in the vendor sandbox, so it cannot reach the local browser socket' };
  }
  if (input.hostSandboxed) {
    return { detail: 'a sandboxed run starts away from this host, so it cannot reach the local browser socket' };
  }
  if (input.kind === 'cli-claude-code' && (input.sandbox !== 'read-only' || !input.lockedStart)) {
    return { detail: CLAUDE_NEEDS_LOCK };
  }
  if (input.kind === 'cli-opencode' && input.sandbox === 'read-only') {
    return { detail: 'cli-opencode read-only permission config denies every tool but the read actions, so the browser MCP tools cannot be called' };
  }
  if (input.kind === 'cli-mistral-vibe' && input.sandbox === 'read-only') {
    return { detail: 'cli-mistral-vibe read-only enables the read tool only, so the browser MCP tools cannot be called' };
  }
  if (input.kind === 'cli-pi' && input.sandbox === 'read-only') {
    return { detail: 'cli-pi read-only tool list names no MCP tool, so the browser MCP tools cannot be called' };
  }
  if (input.kind === 'cli-claude-code' || input.kind === 'cli-codex' || input.kind === 'cli-opencode' || input.kind === 'cli-pi' || input.kind === 'cli-mistral-vibe') {
    return null;
  }
  return { detail: `${input.kind} has no way in for the browser MCP server` };
}

function refuse(detail: string): Result<BuiltCommand> {
  return { ok: false, reason: BROWSER_TOOL_UNSUPPORTED, detail };
}

/** One TOML table header as its key segments, with quotes taken off each segment. */
function tomlHeader(line: string): { segments: string[]; isArray: boolean } | null {
  const trimmed = line.trim();
  const isArray = trimmed.startsWith('[[');
  if (!isArray && !trimmed.startsWith('[')) return null;
  let at = isArray ? 2 : 1;
  const segments: string[] = [];
  for (;;) {
    while (trimmed[at] === ' ' || trimmed[at] === '\t') at += 1;
    const quote = trimmed[at];
    if (quote === '"' || quote === "'") {
      let end = at + 1;
      while (end < trimmed.length && trimmed[end] !== quote) {
        if (quote === '"' && trimmed[end] === '\\') end += 1;
        end += 1;
      }
      if (end >= trimmed.length) return null;
      segments.push(trimmed.slice(at + 1, end));
      at = end + 1;
    } else {
      const bare = /^[A-Za-z0-9_-]+/.exec(trimmed.slice(at));
      if (bare === null) return null;
      segments.push(bare[0]);
      at += bare[0].length;
    }
    while (trimmed[at] === ' ' || trimmed[at] === '\t') at += 1;
    if (trimmed[at] === '.') {
      at += 1;
      continue;
    }
    break;
  }
  if (trimmed[at] !== ']') return null;
  at += 1;
  if (isArray) {
    if (trimmed[at] !== ']') return null;
    at += 1;
  }
  const rest = trimmed.slice(at).trim();
  return rest === '' || rest.startsWith('#') ? { segments, isArray } : null;
}

/** Whether a line is the name key of the browser server, in any quote spelling TOML allows. */
function isAgentBrowserNameLine(line: string): boolean {
  return /^(?:"name"|'name'|name)\s*=\s*(?:"""agent-browser"""|'''agent-browser'''|"agent-browser"|'agent-browser')\s*(?:#.*)?$/.test(line.trim());
}

/** Whether a header opens an MCP server block rather than a sub table of one. */
function isVibeServerHeader(header: { segments: string[]; isArray: boolean }): boolean {
  return header.segments[0] === 'mcp_servers' && (header.segments.length === 1 || (header.segments.length === 2 && header.segments[1] !== 'env'));
}

/**
 * The config text with every browser server block taken out, sub tables
 * included. Every other line stays exactly as it was, so a server of the
 * operator and every other setting survive beside the run entry appended
 * after this runs.
 */
function removeAgentBrowserVibeServers(text: string): string {
  if (!text.includes('mcp_servers')) return text;
  const kept: string[] = [];
  let block: string[] | null = null;
  let blockStart: string[] = [];
  let blockNamed = false;
  let blockInSubtable = false;
  const flush = (): void => {
    if (block === null) return;
    if (!blockNamed) kept.push(...block);
    block = null;
    blockStart = [];
    blockNamed = false;
    blockInSubtable = false;
  };
  for (const line of text.split(/(?<=\n)/)) {
    const header = tomlHeader(line);
    if (header === null) {
      if (block !== null) {
        block.push(line);
        if (!blockInSubtable && isAgentBrowserNameLine(line)) blockNamed = true;
      } else {
        kept.push(line);
      }
      continue;
    }
    const isSubtable = block !== null && header.segments.length > blockStart.length && blockStart.every((segment, index) => header.segments[index] === segment);
    if (isSubtable && !isVibeServerHeader(header)) {
      (block as string[]).push(line);
      blockInSubtable = true;
      continue;
    }
    if (isVibeServerHeader(header)) {
      flush();
      block = [line];
      blockStart = header.segments;
      blockNamed = header.segments.length === 2 && header.segments[1] === BROWSER_MCP_SERVER_NAME;
      continue;
    }
    flush();
    kept.push(line);
  }
  flush();
  return kept.join('');
}

/**
 * The config text without an empty server list written as one line, or a
 * refusal when that line holds servers. TOML forbids a server block after
 * such a line, so the entry of the run could not stand beside it. Vibe leaves
 * the empty line behind when its last server is removed. Only the lines before
 * the first header count, because a later one belongs to another table.
 */
function withoutInlineVibeServers(text: string): Result<string> {
  const lines = text.split(/(?<=\n)/);
  const firstHeader = lines.findIndex((line) => tomlHeader(line) !== null);
  const end = firstHeader === -1 ? lines.length : firstHeader;
  const at = lines.findIndex((line, index) => index < end && /^\s*(?:"mcp_servers"|'mcp_servers'|mcp_servers)\s*=/.test(line));
  if (at === -1) return { ok: true, value: text };
  if (!/=\s*\[\s*\]\s*(?:#.*)?$/.test((lines[at] as string).trim())) {
    return { ok: false, reason: BROWSER_TOOL_UNSUPPORTED, detail: 'the Vibe config lists its MCP servers on one mcp_servers line: write each one as a [[mcp_servers]] block' };
  }
  return { ok: true, value: [...lines.slice(0, at), ...lines.slice(at + 1)].join('') };
}

/** The Vibe config entry that registers the browser MCP server. */
function vibeServerEntry(command: string, env: Record<string, string>): string {
  const lines = [
    '[[mcp_servers]]',
    `name = ${JSON.stringify(BROWSER_MCP_SERVER_NAME)}`,
    'transport = "stdio"',
    `command = ${JSON.stringify(command)}`,
    `args = ${JSON.stringify(['mcp'])}`,
    '',
    '[mcp_servers.env]',
    ...Object.entries(env).map(([key, value]) => `${key} = ${JSON.stringify(value)}`),
    '',
  ];
  return lines.join('\n');
}

/** The config value with the browser server set beside the keys it already holds. */
function withBrowserServer(config: Record<string, unknown>, command: string, env: Record<string, string>): Record<string, unknown> {
  const mcp = (typeof config.mcp === 'object' && config.mcp !== null && !Array.isArray(config.mcp) ? (config.mcp as Record<string, unknown>) : {});
  const servers = (typeof mcp.servers === 'object' && mcp.servers !== null && !Array.isArray(mcp.servers) ? (mcp.servers as Record<string, unknown>) : {});
  const entry = (openCodeServerConfig(command, env).mcp as { servers: Record<string, unknown> }).servers[BROWSER_MCP_SERVER_NAME];
  return { ...config, mcp: { ...mcp, servers: { ...servers, [BROWSER_MCP_SERVER_NAME]: entry } } };
}

/**
 * Append the browser server to the OpenCode folder the child will read. A
 * folder the builder already chose keeps its other keys, so a plugin config
 * written there survives beside the browser entry.
 */
function mergeOpenCodeConfig(dir: string, command: string, env: Record<string, string>): Result<null> {
  const path = join(dir, 'opencode.json');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  let config: Record<string, unknown> = {};
  if (existsSync(path)) {
    try {
      const parsed = JSON.parse(readFileSync(path, 'utf8')) as unknown;
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return { ok: false, reason: BROWSER_TOOL_UNSUPPORTED, detail: `the OpenCode config folder ${dir} holds an opencode.json that is not a JSON object` };
      }
      config = parsed as Record<string, unknown>;
    } catch {
      return { ok: false, reason: BROWSER_TOOL_UNSUPPORTED, detail: `the OpenCode config folder ${dir} holds an opencode.json that does not parse` };
    }
  }
  const merged = withBrowserServer(config, command, env);
  // The builder may have linked this name to the global file of the operator, and a write would go through the link.
  rmSync(path, { force: true });
  writeJson(path, merged);
  return { ok: true, value: null };
}

/**
 * Write the prepared OpenCode config file for a run with no builder folder.
 * A file the child environment already names keeps its content beside the
 * browser server in the prepared file, and a file that is not a JSON object
 * refuses by name rather than being replaced in silence.
 */
function prepareOpenCodeConfigFile(dir: string, inherited: string | null | undefined, command: string, env: Record<string, string>): Result<string> {
  const path = join(dir, 'opencode.json');
  if (inherited === undefined || inherited === null || inherited === '') {
    const merged = mergeOpenCodeConfig(dir, command, env);
    if (!merged.ok) return merged;
    return { ok: true, value: path };
  }
  let text: string;
  try {
    text = readFileSync(inherited, 'utf8');
  } catch {
    return { ok: false, reason: BROWSER_TOOL_UNSUPPORTED, detail: `the OpenCode config file ${inherited} could not be read` };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { ok: false, reason: BROWSER_TOOL_UNSUPPORTED, detail: `the OpenCode config file ${inherited} does not parse as JSON, and comments are not read here` };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, reason: BROWSER_TOOL_UNSUPPORTED, detail: `the OpenCode config file ${inherited} is not a JSON object` };
  }
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  writeJson(path, withBrowserServer(parsed as Record<string, unknown>, command, env));
  return { ok: true, value: path };
}

/**
 * Splice the way into the browser into one built command. The command is
 * returned with the hand-over its kind reads and with nothing else changed,
 * so a refusal leaves the built command exactly as the builder made it.
 *
 * @param kind - The executor kind of the built command.
 * @param built - The builder finished command.
 * @param handover - The prepared hand-over of this run.
 * @param options.lineageDir - The lineage folder of a kind that keeps its home there.
 * @param options.openCodeConfig - The OpenCode config file the child environment already names.
 * @param options.cwd - The folder the child starts in, which a relative config path counts from.
 */
export function applyBrowserHandover(
  kind: string,
  built: BuiltCommand,
  handover: BrowserHandover,
  options: { lineageDir?: string | null; openCodeConfig?: string | null; cwd?: string } = {},
): Result<BuiltCommand> {
  const refusal = browserToolRefusalForBuilt(kind, built);
  if (refusal !== null) return refuse(refusal.detail);

  if (kind === 'cli-claude-code') {
    if (handover.claudeConfig === undefined) return refuse('the browser hand-over carries no Claude config file');
    const mode = built.args.indexOf('--permission-mode');
    if (mode === -1) return refuse('the Claude command names no permission mode to open for the browser tools');
    // Plan mode refuses the browser tools even when they are allowed by name. This mode refuses every
    // call that is not allowed, and the lock leaves the read tools as the only others.
    const args = built.args.map((arg, at) => (at === mode + 1 ? 'dontAsk' : arg));
    return { ok: true, value: { ...built, args: [...args, '--allowedTools', `mcp__${BROWSER_MCP_SERVER_NAME}`, '--mcp-config', handover.claudeConfig] } };
  }

  if (kind === 'cli-codex') {
    const pairs = [
      '-c', `mcp_servers.${BROWSER_CODEX_SERVER_NAME}.command=${JSON.stringify(handover.command)}`,
      '-c', `mcp_servers.${BROWSER_CODEX_SERVER_NAME}.args=${JSON.stringify(['mcp'])}`,
      // A run asks nobody, and Codex then refuses each tool of a server that is not approved up front.
      // The owner approved this one server with the browser key, and the proxy still holds the site list.
      '-c', `mcp_servers.${BROWSER_CODEX_SERVER_NAME}.default_tools_approval_mode="approve"`,
      ...Object.entries(handover.env).flatMap(([key, value]) => [
        '-c', `mcp_servers.${BROWSER_CODEX_SERVER_NAME}.env.${key}=${JSON.stringify(value)}`,
      ]),
    ];
    const args = built.args.at(-1) === '-' ? [...built.args.slice(0, -1), ...pairs, '-'] : [...built.args, ...pairs];
    return { ok: true, value: { ...built, args } };
  }

  if (kind === 'cli-opencode') {
    const builderDir = built.env?.OPENCODE_CONFIG_DIR;
    if (builderDir !== undefined && builderDir !== '') {
      const merged = mergeOpenCodeConfig(builderDir, handover.command, handover.env);
      if (!merged.ok) return merged;
      return { ok: true, value: { ...built, env: { ...(built.env ?? {}), OPENCODE_CONFIG_DIR: builderDir } } };
    }
    // With no builder folder the browser rides in a named config file.
    // A folder would replace the global settings of the operator while a
    // file only adds to them.
    if (handover.opencodeConfigDir === undefined || handover.opencodeConfigDir === '') return refuse('the browser hand-over carries no OpenCode config folder');
    const named = built.env?.OPENCODE_CONFIG ?? options.openCodeConfig ?? '';
    const inherited = named === '' ? null : resolve(built.cwd ?? options.cwd ?? '.', named);
    const prepared = prepareOpenCodeConfigFile(handover.opencodeConfigDir, inherited, handover.command, handover.env);
    if (!prepared.ok) return prepared;
    const env = { ...(built.env ?? {}) };
    delete env.OPENCODE_CONFIG_DIR;
    env.OPENCODE_CONFIG = prepared.value;
    return { ok: true, value: { ...built, env } };
  }

  if (kind === 'cli-pi') {
    if (handover.piExtension === undefined) return refuse('the browser hand-over carries no Pi extension file');
    // A run without extensions also has no built-in MCP support, so that one is named again beside ours.
    const builtin = built.args.includes('--no-extensions') || built.args.includes('-ne') ? ['-e', 'builtin:mcp'] : [];
    const extra = [...builtin, '-e', handover.piExtension];
    // Print mode has the prompt last, so the way in stands before it.
    return { ok: true, value: { ...built, args: [...built.args.slice(0, -1), ...extra, ...built.args.slice(-1)] } };
  }

  if (kind === 'cli-mistral-vibe') {
    const home = built.env?.VIBE_HOME ?? (options.lineageDir ? join(options.lineageDir, 'vibe-home') : undefined);
    if (home === undefined || home === '') return refuse('cli-mistral-vibe carries no VIBE_HOME for the browser server entry');
    // A run that shares the operator's home for its sign-in has its own settings in the lineage
    // folder. The entry belongs there, because the shared home serves every other run too. Vibe
    // merges servers by name with the run's settings on top, so it replaces one left in the home.
    const ownSettings = options.lineageDir ? join(options.lineageDir, '.vibe') : null;
    const sharesHome = ownSettings !== null && existsSync(join(ownSettings, 'config.toml'));
    const folder = sharesHome ? ownSettings : home;
    const path = join(folder, 'config.toml');
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    const existing = existsSync(path) ? readFileSync(path, 'utf8') : '';
    // The file changed here is a copy made for this run. A browser
    // server entry the operator left in it would start a daemon outside the
    // closed browser, so that block goes and every other line stays as it was.
    const listed = withoutInlineVibeServers(existing);
    if (!listed.ok) return listed;
    const cleaned = removeAgentBrowserVibeServers(listed.value);
    if (cleaned !== existing) writeFileSync(path, cleaned, { mode: 0o600 });
    const prefix = cleaned === '' || cleaned.endsWith('\n') ? '' : '\n';
    appendFileSync(path, `${prefix}${vibeServerEntry(handover.command, handover.env)}`, { mode: 0o600 });
    return { ok: true, value: built };
  }

  return refuse(`${kind} has no way in for the browser MCP server`);
}

// ───────────────────────────────────────────────────────────────────
// 5. START
// ───────────────────────────────────────────────────────────────────

/** What starting the browser of a run returns beside the running browser. */
export interface StartedRunBrowser {
  browser: BrowserRun;
  handover: BrowserHandover;
}

/**
 * Start the browser of one run and prepare its hand-over. Both roots are
 * passed on explicitly, so the closed space folds the checkout and the
 * state root even when the environment names neither. A hand-over that
 * cannot be prepared ends the browser it just started.
 *
 * @returns The running browser with its hand-over, or the start refusal.
 */
export async function startRunBrowserForRun(input: {
  runId: string;
  profileDir: string;
  runDir: string;
  proxyUrl: string;
  checkoutRoot: string;
  stateRoot: string;
  env: NodeJS.ProcessEnv;
  allow?: readonly string[];
  starter?: (starterInput: StartRunBrowserInput) => Promise<Result<BrowserRun>>;
}): Promise<Result<StartedRunBrowser>> {
  const starterInput: StartRunBrowserInput = {
    runId: input.runId,
    profileDir: input.profileDir,
    runDir: input.runDir,
    proxyUrl: input.proxyUrl,
    checkoutRoot: input.checkoutRoot,
    stateRoot: input.stateRoot,
    env: input.env,
    initialUrl: browserInitialUrl(input.allow ?? []),
  };
  const started = await (input.starter ?? startRunBrowser)(starterInput);
  if (!started.ok) return started;
  try {
    const handover = prepareBrowserHandover({ env: started.value.env, runDir: input.runDir, client: started.value.client });
    return { ok: true, value: { browser: started.value, handover } };
  } catch (error: unknown) {
    await started.value.stop().catch(() => undefined);
    return { ok: false, reason: BROWSER_START_FAILED, detail: error instanceof Error ? error.message : 'the browser hand-over could not be prepared' };
  }
}
