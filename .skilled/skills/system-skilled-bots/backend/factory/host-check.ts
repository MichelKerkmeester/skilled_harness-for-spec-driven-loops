// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Host Check
// ───────────────────────────────────────────────────────────────────
//
// Whether this host may start the bots of a profile. It builds the start
// command of each bot with the builder a run uses and judges that command,
// because no config file shows the connectors of an account. It starts no bot
// and writes nothing. It shows that each lock is in the command and not that
// the CLI honors it.

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';

import { definitionPath, parseDefinition } from '../lib/definition.js';
import { lineageCommandBuilder, READ_DIR_ENV } from '../lib/dispatch.js';
import { identityKey, PINNED_IDENTITY_ENV, resolveIdentity } from '../lib/identity.js';
import { defaultSeams, DRAIN_ID, jobCheckout } from '../lib/installer.js';
import { LABEL_PREFIX } from '../lib/label.js';
import { validatePosture } from '../lib/posture.js';
import { gitPins } from '../lib/pull-request.js';
import { configRelativePath, defaultRepoConfig, parseRepoConfig } from '../lib/repo-config.js';
import { installFile, PINNED_STATE_ROOT_ENV } from '../lib/state-root.js';
import { linuxUnavailable } from './capture-lock-linux.js';
import { gitEnv } from './commit-build.js';
import { refuseFileSecrets } from './profile.js';

import type { BotDefinition } from '../lib/definition.js';
import type { CommandBuilder } from '../lib/dispatch.js';
import type { InstallerSeams } from '../lib/installer.js';
import type { RepoConfig, Result } from '../lib/repo-config.js';
import type { LoadedProfile } from './profile.js';
import type { PublishVault } from './publisher.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** One check. The fields after `isCloneReady` are for tests, and the feeder sets none of them but `vault`. */
export interface HostCheckInput {
  loaded: LoadedProfile;
  env: NodeJS.ProcessEnv;
  /** The Skilled tree the host runs its own programs from. */
  skilledTree: string;
  /**
   * The next run starts on the working files as they are, so its two configs are judged there.
   * True after a reset and before a resume. Before a reset the files can be what a failed run left,
   * and judging those would stop every cycle ahead of the reset that repairs them.
   */
  isCloneReady?: boolean;
  vault?: PublishVault;
  buildCommand?: CommandBuilder;
  installer?: Partial<InstallerSeams>;
  /** Stands in for the tools of the capture lock of this host, for tests. */
  captureTools?: () => string | null;
}

interface TomlEntry {
  path: string[];
  /** The value without quotes, or null for a table. */
  value: string | null;
}

type Refused = Extract<Result<never>, { ok: false }>;

const CODEX_CONFIG = join('.codex', 'config.toml');
const GIT_TIMEOUT_MS = 120_000;

/** What a start without the operator's config has to switch off by itself. */
const CODEX_LOCKED_SETTINGS = ['features.apps', 'features.plugins', 'features.memories'];

const CODEX_SAFE_SANDBOX = /^(?:read-only|workspace-write)$/;
// A text of more lines is kept as written, so one with a line end or an escape in it could hide the word.
const CODEX_FULL_ACCESS = /^:?danger-full-access$|[\\\n]/;
const CODEX_BYPASS_FLAGS = ['--dangerously-bypass-approvals-and-sandbox', '--yolo'];

const PASSED: Result<null> = { ok: true, value: null };

// Each of these gives a run something the locked start keeps from it, or runs a command outside it.
const REFUSED_KEYS: ReadonlyArray<readonly [key: string, isSet: (definition: BotDefinition) => boolean]> = [
  ['delegate', (definition) => definition.delegate !== undefined],
  ['apps', (definition) => definition.posture.apps !== null],
  ['secrets', (definition) => definition.posture.secrets !== null],
  ['egress', (definition) => definition.egress !== undefined],
  ['precheck', (definition) => definition.precheck !== null],
  ['postcheck', (definition) => definition.postcheck !== null],
  ['deliver', (definition) => definition.pullRequest !== undefined],
  ['locked_start: false', (definition) => !definition.lockedStart],
];

function refusal(reason: string, detail: string): Refused {
  return { ok: false, reason, detail };
}

// ───────────────────────────────────────────────────────────────────
// 2. CODEX CONFIG
// ───────────────────────────────────────────────────────────────────

const TOML_TOKEN = /"""(?:\\[\s\S]|[^\\])*?"{3,5}|'''[\s\S]*?'{3,5}|"(?:\\.|[^"\\\n])*"|'[^'\n]*'|[A-Za-z0-9_+:-]+|[[\]{}=,.\n]/y;
const TOML_BLANK = /(?:[ \t\r]+|#[^\n]*)*/y;

function tomlTokens(text: string): string[] | null {
  const tokens: string[] = [];
  let at = 0;
  for (;;) {
    TOML_BLANK.lastIndex = at;
    at += TOML_BLANK.exec(text)?.[0].length ?? 0;
    if (at >= text.length) return tokens;
    TOML_TOKEN.lastIndex = at;
    const token = TOML_TOKEN.exec(text)?.[0];
    if (token === undefined) return null;
    tokens.push(token);
    at += token.length;
  }
}

/** The text of a token. Throws on an escape that JSON does not know, which ends the reading. */
function tomlText(token: string): string {
  if (token.startsWith('"""') || token.startsWith("'''")) return token.slice(3, -3);
  if (token.startsWith("'")) return token.slice(1, -1);
  return token.startsWith('"') ? (JSON.parse(token.replaceAll('\t', '\\t')) as string) : token;
}

/**
 * Every table and value of a TOML file with its whole path, or null when it does not read. It looks
 * for keys and is no validator: what it accepts beyond TOML, Codex itself refuses at the start.
 */
function readToml(text: string): TomlEntry[] | null {
  const tokens = tomlTokens(text);
  if (tokens === null) return null;
  const entries: TomlEntry[] = [];
  let at = 0;

  const take = (expected: string): void => {
    if (tokens[at++] !== expected) throw new SyntaxError(`expected ${expected}`);
  };
  const skipLines = (): void => {
    while (tokens[at] === '\n') at += 1;
  };
  const isPlain = (token: string | undefined): token is string => token !== undefined && !/^[[\]{}=,.\n]$/.test(token);
  const takeText = (): string => {
    const token = tokens[at++];
    if (!isPlain(token)) throw new SyntaxError('expected a name or a value');
    return tomlText(token);
  };
  const takeKey = (): string[] => {
    const path = [takeText()];
    while (tokens[at] === '.') {
      at += 1;
      path.push(takeText());
    }
    return path;
  };
  const takeValue = (path: string[]): void => {
    const open = tokens[at];
    if (open !== '{' && open !== '[') {
      let value = takeText();
      // A fraction and a date with a time are more than one token.
      while (tokens[at] === '.' || isPlain(tokens[at])) value += tokens[at++];
      entries.push({ path, value });
      return;
    }
    at += 1;
    entries.push({ path, value: null });
    const close = open === '{' ? '}' : ']';
    for (skipLines(); tokens[at] !== close; skipLines()) {
      if (open === '{') takePair(path);
      else takeValue(path);
      skipLines();
      if (tokens[at] !== close) take(',');
    }
    at += 1;
  };
  const takePair = (table: string[]): void => {
    const path = [...table, ...takeKey()];
    take('=');
    takeValue(path);
  };

  try {
    let table: string[] = [];
    for (skipLines(); at < tokens.length; skipLines()) {
      if (tokens[at] === '[') {
        const depth = tokens[at + 1] === '[' ? 2 : 1;
        at += depth;
        table = takeKey();
        for (let left = depth; left > 0; left -= 1) take(']');
        entries.push({ path: table, value: null });
      } else {
        takePair(table);
      }
      if (at < tokens.length) take('\n');
    }
    return entries;
  } catch (error: unknown) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

/** Whether one setting gives the commands of a run the network or the whole host. */
function opensNetwork({ path, value }: TomlEntry): boolean {
  if (value === null) return false;
  const key = path.at(-1);
  if (key === 'sandbox_mode') return !CODEX_SAFE_SANDBOX.test(value);
  if (key === 'default_permissions') return CODEX_FULL_ACCESS.test(value);
  const isSwitch = key === 'network_access' || (key === 'enabled' && path.at(-2) === 'network' && path.includes('permissions'));
  return isSwitch && value !== 'false';
}

/** The server a setting belongs to, at the top of the file or inside a profile of it. */
function serverOf({ path }: TomlEntry): string | undefined {
  const at = path.indexOf('mcp_servers');
  return at < 0 ? undefined : path[at + 1];
}

function judgeCodexConfig(text: string): Result<null> {
  const entries = readToml(text);
  if (entries === null) return refusal('codex-network-open', `${CODEX_CONFIG} of the clone does not read, so nothing shows that it keeps the network off`);
  const open = entries.find(opensNetwork);
  if (open !== undefined) return refusal('codex-network-open', `${open.path.join('.')} in ${CODEX_CONFIG} of the clone`);
  // No run has shown yet that a locked start leaves the servers of the repository alone, so one refuses.
  const server = entries.map(serverOf).find((name) => name !== undefined);
  return server === undefined ? PASSED : refusal('connector-configured', `the server ${server} in ${CODEX_CONFIG} of the clone`);
}

// ───────────────────────────────────────────────────────────────────
// 3. CLONE
// ───────────────────────────────────────────────────────────────────

/** Read a file from the HEAD commit of the clone, which no bot can change. Null when it holds none. */
function readAtHead(input: HostCheckInput, path: string): Result<string | null> {
  const { loaded, env } = input;
  const git = (...args: string[]): string | null => {
    const run = spawnSync('git', ['-C', loaded.profile.clone, ...gitPins(), ...args], { env: gitEnv({ loaded, env }), encoding: 'utf8', timeout: GIT_TIMEOUT_MS });
    return run.status === 0 ? run.stdout : null;
  };
  // The listing tells an absent file from one that cannot be read, and a file from a link.
  const entry = git('ls-tree', '-z', '--full-tree', 'HEAD', '--', path);
  if (entry === '') return { ok: true, value: null };
  const blob = /^100(?:644|755) blob ([0-9a-f]+)\t/.exec(entry ?? '')?.[1];
  // By its id, because `git show` runs a conversion program that the config of the clone names.
  const text = blob === undefined ? null : git('cat-file', 'blob', blob);
  return text === null ? refusal('unreadable', `${path} in the HEAD commit of the clone does not read`) : { ok: true, value: text };
}

function readWorkingFile(input: HostCheckInput, path: string): Result<string | null> {
  try {
    return { ok: true, value: readFileSync(join(input.loaded.profile.clone, path), 'utf8') };
  } catch (error: unknown) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return { ok: true, value: null };
    return refusal('unreadable', `${path} in the clone does not read`);
  }
}

function checkCodexConfig(input: HostCheckInput): Result<null> {
  const text = input.isCloneReady === true ? readWorkingFile(input, CODEX_CONFIG) : readAtHead(input, CODEX_CONFIG);
  if (!text.ok) return refusal('codex-network-open', text.detail ?? text.reason);
  return text.value === null ? PASSED : judgeCodexConfig(text.value);
}

/** The bots config of the clone. Without one the runtime takes its defaults, and so does this. */
function readCloneConfig(input: HostCheckInput, read: typeof readAtHead): Result<RepoConfig> {
  const file = configRelativePath(input.loaded.profile.clone);
  const text = read(input, file);
  if (!text.ok) return refusal('launch-unlocked', text.detail ?? text.reason);
  if (text.value === null) return { ok: true, value: defaultRepoConfig() };
  let raw: unknown;
  try {
    raw = JSON.parse(text.value);
  } catch {
    return refusal('launch-unlocked', `${file} of the clone is not valid JSON`);
  }
  const config = parseRepoConfig(raw);
  return config.ok ? config : refusal('launch-unlocked', `${file} of the clone: ${config.reason} ${config.detail ?? ''}`.trimEnd());
}

function checkCloneConfig(input: HostCheckInput, config: RepoConfig): Result<null> {
  const { loaded } = input;
  const { clone, limits } = loaded.profile;
  const file = configRelativePath(clone);
  const resolved = resolveIdentity({ checkoutRoot: clone, config, env: factoryRunEnv(loaded, input.env) });
  const identity = resolved.ok ? resolved.value.identity : null;
  if (identity === null || identityKey(identity) !== identityKey(loaded.identity)) {
    return refusal('identity-mismatch', `the clone resolves to ${identity ?? 'no repository'} and the profile is for ${loaded.identity}`);
  }
  if (config.stateRoot !== null) return refusal('clone-state-root-set', `stateRoot in ${file} of the clone`);
  if (config.needsYou.expiryDays !== limits.questionDays) {
    return refusal('question-days-mismatch', `limits.questionDays is ${limits.questionDays} and needsYou.expiryDays in ${file} of the clone is ${config.needsYou.expiryDays}`);
  }
  // Another provider builds its own command, which never gets the job folder.
  const provider = config.sandbox?.provider ?? 'off';
  return provider === 'off' ? PASSED : refusal('launch-unlocked', `sandbox.provider is ${provider} in ${file} of the clone`);
}

// ───────────────────────────────────────────────────────────────────
// 4. INSTALLED STATE
// ───────────────────────────────────────────────────────────────────

/** The path without links and in the case the disk holds it, or null when nothing is there. */
function realPath(path: string): string | null {
  try {
    return realpathSync.native(path);
  } catch {
    return null;
  }
}

function lies(path: string, folder: string): boolean {
  const way = relative(folder, path);
  return way !== '..' && !way.startsWith(`..${sep}`) && !isAbsolute(way);
}

function checkRuntimeTree({ loaded, env, skilledTree }: HostCheckInput): Result<null> {
  // The folder of the programs can be a link of its own, inside a tree that lies well.
  const programs = join(skilledTree, '.skilled');
  // A Codex run may write both temp folders by default.
  const writable = [loaded.profile.clone, loaded.paths.trees, '/tmp', ...(env.TMPDIR ? [env.TMPDIR] : [])];
  for (const path of [skilledTree, programs]) {
    const real = realPath(path);
    if (real === null) return refusal('runtime-tree-missing', path);
    const folder = writable.find((entry) => {
      const place = realPath(entry);
      return place !== null && lies(real, place);
    });
    if (folder !== undefined) return refusal('runtime-tree-writable', `${path} lies in ${folder}`);
  }
  return PASSED;
}

function checkJobs({ loaded, installer }: HostCheckInput): Result<null> {
  // Its presence is enough: a record that does not read still stands for a job that would drain this queue.
  const record = installFile(loaded.paths.botsState, loaded.identity, DRAIN_ID);
  if (existsSync(record)) return refusal('drain-job-installed', record);

  const { agentsDir: folder, plutil } = { ...defaultSeams(), ...installer };
  const clone = realPath(loaded.profile.clone);
  for (const name of existsSync(folder) ? readdirSync(folder) : []) {
    if (!name.startsWith(LABEL_PREFIX) || !name.endsWith('.plist')) continue;
    const label = name.slice(0, -'.plist'.length);
    const checkout = jobCheckout(label, installer);
    if (checkout !== null && realPath(checkout) === clone) return refusal('clone-job-installed', label);
    // A daemon or tunnel job names no checkout. A file that does not read gives the same null, and its job can still be loaded.
    if (checkout === null && plutil(['-convert', 'json', '-o', '-', join(folder, name)]).status !== 0) {
      return refusal('clone-job-installed', `${label} does not read, so nothing shows that it leaves the clone alone`);
    }
  }
  return PASSED;
}

// ───────────────────────────────────────────────────────────────────
// 5. START COMMAND
// ───────────────────────────────────────────────────────────────────

/** Every value that follows a flag, in order. */
function valuesOf(args: readonly string[], ...flags: string[]): string[] {
  return args.flatMap((arg, at) => (flags.includes(arg) && args[at + 1] !== undefined ? [args[at + 1]] : []));
}

/** The arguments with each value that is joined to its flag set apart, because a CLI takes both forms. */
function splitFlags(args: readonly string[]): string[] {
  return args.flatMap((arg) => {
    const joined = /^(--[a-z-]+)=([\s\S]*)$/.exec(arg) ?? /^(-[cs])=?([\s\S]+)$/.exec(arg);
    return joined === null ? [arg] : [joined[1], joined[2]];
  });
}

/** The settings of a Codex command, in the order in which they count. */
function codexSettings(args: readonly string[]): TomlEntry[] {
  const given = valuesOf(args, '-c', '--config').flatMap((entry) => {
    const at = entry.indexOf('=');
    // Codex takes a value that is no TOML as plain text.
    return readToml(entry) ?? [{ path: entry.slice(0, at).trim().split('.'), value: entry.slice(at + 1) }];
  });
  return [...given, ...valuesOf(args, '--enable').map((name) => ({ path: ['features', name], value: 'true' }))];
}

function judgeCodexArgs(botId: string, args: readonly string[]): Result<null> {
  const settings = codexSettings(args);
  // The last value of a setting is the one that counts.
  const last = (key: string): string | null | undefined => settings.filter(({ path }) => path.join('.') === key).at(-1)?.value;
  const isFullAccess = CODEX_BYPASS_FLAGS.some((flag) => args.includes(flag)) || valuesOf(args, '--sandbox', '-s').some((mode) => !CODEX_SAFE_SANDBOX.test(mode));
  if (isFullAccess || settings.some(opensNetwork)) return refusal('codex-network-open', `the start command of ${botId}`);
  if (args.includes('--search') || last('web_search') !== 'disabled') {
    return refusal('codex-web-search-live', `the start command of ${botId} lacks web_search="disabled"`);
  }
  const server = settings.map(serverOf).find((name) => name !== undefined);
  if (server !== undefined) return refusal('connector-configured', `the server ${server} in the start command of ${botId}`);
  if (!args.includes('--ignore-user-config')) return refusal('connector-configured', `the start command of ${botId} lacks --ignore-user-config`);
  const missing = args.includes('--ignore-rules')
    ? CODEX_LOCKED_SETTINGS.find((key) => last(key) !== 'false')
    : '--ignore-rules';
  return missing === undefined ? PASSED : refusal('launch-unlocked', `the start command of ${botId} lacks ${missing.startsWith('--') ? missing : `${missing}=false`}`);
}

function judgeClaudeArgs(botId: string, args: readonly string[], jobFolder: string): Result<null> {
  const lacks = (part: string): Refused => refusal('launch-unlocked', `the start command of ${botId} lacks ${part}`);
  if (!args.includes('--strict-mcp-config')) return refusal('connector-configured', `the start command of ${botId} lacks --strict-mcp-config`);
  // The strict flag still takes the servers that the command itself names.
  if (args.includes('--mcp-config')) return refusal('connector-configured', `the start command of ${botId} holds --mcp-config`);
  if (!args.includes('--restricted')) return lacks('--restricted');
  if (valuesOf(args, '--tools').join() !== 'Read,Grep,Glob') return lacks('--tools "Read,Grep,Glob"');
  return valuesOf(args, '--add-dir').includes(jobFolder) ? PASSED : lacks(`--add-dir ${jobFolder}`);
}

function checkBot(input: HostCheckInput, config: RepoConfig, botId: string): Result<null> {
  const { loaded, buildCommand = lineageCommandBuilder } = input;
  const { profile, paths } = loaded;
  const unlocked = (why: string): Refused => refusal('launch-unlocked', `${botId}: ${why}`);

  const text = readAtHead(input, relative(profile.clone, definitionPath(profile.clone, botId)));
  if (!text.ok) return unlocked(text.detail ?? text.reason);
  if (text.value === null) return unlocked('the HEAD commit of the clone holds no definition');
  const parsed = parseDefinition(text.value);
  if (!parsed.ok) return unlocked(`${parsed.reason} ${parsed.detail ?? ''}`.trimEnd());
  const definition = parsed.value;

  // Before the command, so a bot that opted out is not reported by a flag its command then lacks.
  const key = REFUSED_KEYS.find(([, isSet]) => isSet(definition))?.[0];
  if (key !== undefined) return unlocked(`its definition sets ${key}`);
  const seconds = definition.budget.timeoutSeconds;
  if (seconds > profile.limits.runSeconds) {
    return refusal('run-limit-too-high', `budget.timeoutSeconds of ${botId} is ${seconds} and limits.runSeconds is ${profile.limits.runSeconds}`);
  }

  // With the widest grant an install could hold, so a definition that asks for full access shows it here.
  const posture = validatePosture(definition, config, { fullAccess: true });
  if (!posture.ok) return unlocked(`${posture.reason} ${posture.detail ?? ''}`.trimEnd());
  const { executor } = posture.value;
  const { sandbox } = posture.value.posture;
  const isCodex = executor.kind === 'cli-codex';
  if (!isCodex && !(executor.kind === 'cli-claude-code' && sandbox === 'read-only')) {
    return unlocked(`${executor.kind} with the sandbox ${String(sandbox)} has no locked start`);
  }

  let args: string[];
  try {
    // The prompt is empty, so no word of it can pass for a flag.
    ({ args } = buildCommand({ executor, prompt: '', env: factoryRunEnv(loaded, input.env), cwd: profile.clone, lineageDir: null }));
  } catch (error: unknown) {
    return unlocked(`the start command cannot be built: ${error instanceof Error ? error.message : String(error)}`);
  }
  args = splitFlags(args);
  return isCodex ? judgeCodexArgs(botId, args) : judgeClaudeArgs(botId, args, paths.job);
}

// ───────────────────────────────────────────────────────────────────
// 6. CHECK
// ───────────────────────────────────────────────────────────────────

/**
 * The environment of every drain and queue call of the factory. The check judges commands built
 * under the same one, so the feeder takes it from here and what was judged is what starts.
 */
export function factoryRunEnv(loaded: LoadedProfile, env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const run: NodeJS.ProcessEnv = { ...env, [PINNED_STATE_ROOT_ENV]: loaded.paths.botsState, [READ_DIR_ENV]: loaded.paths.job };
  // A stray one would point the queue at another repository.
  delete run[PINNED_IDENTITY_ENV];
  return run;
}

/**
 * Judge whether the bots of a profile may start on this host. Definitions and the bots config are
 * read from the HEAD commit of the clone, so what a failed run left behind stops nothing. Once the
 * next run starts on the working files, the bots config in them is judged as well, because the
 * runner reads that one. A changed definition needs no look there: its approval no longer fits.
 *
 * The job folder has to exist, because the start of a read-only Claude bot names it.
 *
 * @returns Null, or the first refusal with what caused it.
 */
export function checkHost(input: HostCheckInput): Result<null> {
  const { loaded, vault } = input;
  const { clone, bots } = loaded.profile;
  // Without its own git folder git would go up and answer for a repository above it.
  if (!existsSync(join(clone, '.git'))) return refusal('clone-missing', clone);

  for (const check of [
    () => checkRuntimeTree(input),
    () => refuseFileSecrets(loaded, vault?.list),
    () => checkJobs(input),
  ]) {
    const result = check();
    if (!result.ok) return result;
  }

  let config = defaultRepoConfig();
  for (const read of input.isCloneReady === true ? [readAtHead, readWorkingFile] : [readAtHead]) {
    const found = readCloneConfig(input, read);
    if (!found.ok) return found;
    config = found.value;
    const result = checkCloneConfig(input, config);
    if (!result.ok) return result;
  }
  for (const check of [
    () => checkCodexConfig(input),
    ...Object.keys(bots).map((botId) => () => checkBot(input, config, botId)),
  ]) {
    const result = check();
    if (!result.ok) return result;
  }
  // Last, so a host that fails an older check is refused for that reason first. On macOS the capture refuses
  // for its own missing tools when it is asked to run, so only Linux is judged here by default.
  const missing = input.captureTools !== undefined
    ? input.captureTools()
    : process.platform === 'linux' ? linuxUnavailable(input.env) : null;
  return missing === null ? PASSED : refusal('capture-unavailable', missing);
}
