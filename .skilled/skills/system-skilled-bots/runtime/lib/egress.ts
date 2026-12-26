// ───────────────────────────────────────────────────────────────────
// MODULE: Egress Allowlist
// ───────────────────────────────────────────────────────────────────
//
// An executor child on the host can otherwise open a connection to any
// domain, so one run that reads hostile input can send repository content or
// a credential anywhere it is told to. This module is the loopback CONNECT
// proxy that answers only listed host names (and optional ports), refuses
// everything else with 403, and records each refusal so the run's own record
// carries what it tried to reach.
//
// The proxy binds 127.0.0.1 only. Matching is exact, with a suffix wildcard
// only when the entry is written `*.example.com`: a bare `example.com` never
// matches its subdomains, and no suffix rule is guessed from a leading dot.
// The allowlist always includes the model API and GitHub hosts a run needs,
// plus the repository config's `egress.allow` and the bot definition's own
// `egress.allow`. Each run's proxy token resolves to that run's list, so a
// shared kept-alive proxy serves every bot without opening one bot's list to
// another. TLS is never intercepted: the proxy sees the host name and port
// in CONNECT and tunnels the bytes untouched.

import { createHash, randomBytes } from 'node:crypto';
import {
  closeSync,
  constants,
  existsSync,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
  writeSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { connect as netConnect, isIP } from 'node:net';
import { dirname, join } from 'node:path';


import type { IncomingHttpHeaders, Server } from 'node:http';
import type { Duplex } from 'node:stream';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The one address the egress proxy binds. Anything else could be reached from another host. */
export const EGRESS_HOST = '127.0.0.1';

/** The port the installed proxy listens on when the gateway service starts it. */
export const EGRESS_PORT = 47811;

/** The refusal of a bind address other than loopback. */
export const EGRESS_BIND_REFUSED = 'egress-bind-refused';

/** The refusal of a run whose enforcement is on but no loopback proxy is known. */
export const EGRESS_UNAVAILABLE = 'egress-unavailable';

/** The file under a run folder that holds each refused CONNECT, one JSON object per line. */
export const EGRESS_REFUSALS_FILE = 'egress-refusals.jsonl';

/** Bounds for refusal evidence: 1 MiB on disk and per read, 1 KiB per line, 1000 entries per read. */
const MAX_REFUSALS_BYTES = 1024 * 1024;
const MAX_REFUSAL_LINE_BYTES = 1024;
const MAX_REFUSALS_READ = 1000;
const MAX_REFUSAL_HOST_CHARS = 255;

/**
 * The state root's path-segment grammar, kept here rather than imported: the state
 * root reaches the repository config, which reads the allowlist grammar from this
 * module, so an import back would close a load cycle.
 */
const SAFE_RUN_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function isSafeRunId(value: string): boolean {
  return SAFE_RUN_ID.test(value) && !value.includes('..');
}

/** A final token record's name: the SHA-256 hex of the token plus `.json`, never a temp or other entry. */
const TOKEN_FILE_NAME = /^[0-9a-f]{64}\.json$/;

/** The most of a token file a sweep reads before judging it. */
const MAX_TOKEN_SWEEP_BYTES = 64 * 1024;

/** How often the proxy re-checks established tunnels against their token files. */
const TUNNEL_SWEEP_MS = 1000;

/** The loopback destinations a child never sends through the proxy. */
export const DEFAULT_NO_PROXY = '127.0.0.1,localhost,::1';

/** The child environment keys an enforced egress switch sets. */
export const EGRESS_PROXY_ENV_KEYS = ['HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY'] as const;

/** The hosts every allowlist includes: the model APIs and the GitHub hosts a run needs. */
export const ALWAYS_ALLOWED_HOSTS: readonly string[] = Object.freeze([
  'api.anthropic.com',
  'api.openai.com',
  'github.com',
  'api.github.com',
  'codeload.github.com',
  'objects.githubusercontent.com',
  'raw.githubusercontent.com',
]);

/** A value or a refusal that names why, matching the runtime's contract shape. */
export type EgressResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: string; detail?: string };

/** One refused CONNECT: the host and port asked for, when, and the run the token belonged to. */
export interface EgressRefusal {
  host: string;
  port: number;
  at: string;
  runId?: string;
}

/** One compiled allowlist. `entries` is its canonical list, for the token record and the guide. */
export interface EgressAllowlist {
  readonly entries: readonly string[];
  allows(host: string, port: number): boolean;
}

/** The environment an enforced executor child carries. */
export interface EgressProxyEnvironment {
  HTTPS_PROXY: string;
  HTTP_PROXY: string;
  NO_PROXY: string;
}

/** Where one identity's egress proxy tokens and refusal evidence live. */
export interface EgressPaths {
  root: string;
  tokens: string;
  refusals: string;
}

/** One run's proxy token record: which run, which list, and where its refusals are appended. */
export interface EgressTokenRecord {
  runId: string;
  allow: string[];
  refusalsFile?: string | null;
  expiresAt?: string | null;
}

/** The fields a proxy starts from. */
export interface EgressProxyOptions {
  /** A fixed allowlist, for a test or a single-purpose proxy. */
  allow?: EgressAllowlist;
  /** The token folder a shared proxy reads per-run allowlists from. */
  tokensDir?: string;
  /** Defaults to 127.0.0.1; any other address is refused. */
  host?: string;
  /** Defaults to a free loopback port. */
  port?: number;
  /** A JSONL file that receives every refusal, when the caller wants it outside a token record. */
  refusalsFile?: string | null;
  /** Called for every refusal, in addition to the file append. */
  onRefusal?: (refusal: EgressRefusal) => void;
  /** Replaces the clock a refusal's time and token expiry are read against; only tests use it. */
  now?: () => Date;
}

/** A listening proxy. */
export interface RunningEgressProxy {
  host: string;
  port: number;
  url: string;
  close: () => Promise<void>;
}

interface ParsedEntry {
  pattern: string;
  host: string;
  wildcard: boolean;
  port: number | null;
}

interface CompiledAllowlist {
  exactAny: Set<string>;
  exactPorts: Map<string, Set<number>>;
  wildcardAny: Set<string>;
  wildcardPorts: Map<string, Set<number>>;
}

// ───────────────────────────────────────────────────────────────────
// 2. ENTRIES & MATCHER
// ───────────────────────────────────────────────────────────────────

const HOST_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;

function parsePort(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const port = Number(raw);
  return Number.isInteger(port) && port >= 1 && port <= 65535 ? port : null;
}

/**
 * Parse one allowlist entry: a host name or IP with an optional `:port`, and
 * a leading `*.` wildcard only when written that exact way. Null for anything
 * malformed, so a typo is refused rather than silently widening the list.
 */
export function parseEgressEntry(entry: unknown): ParsedEntry | null {
  if (typeof entry !== 'string') return null;
  if (entry === '' || entry !== entry.trim() || /\s/.test(entry)) return null;
  if (entry.includes('://') || entry.includes('/') || entry.includes('@') || entry.includes('?') || entry.includes('#')) return null;

  let hostRaw: string;
  let portRaw: string | null = null;
  if (entry.startsWith('[')) {
    const close = entry.indexOf(']');
    if (close === -1) return null;
    hostRaw = entry.slice(1, close);
    const rest = entry.slice(close + 1);
    if (rest !== '') {
      if (!rest.startsWith(':')) return null;
      portRaw = rest.slice(1);
    }
    if (isIP(hostRaw) !== 6) return null;
  } else {
    const colon = entry.indexOf(':');
    if (colon !== entry.lastIndexOf(':')) return null;
    if (colon === -1) {
      hostRaw = entry;
    } else {
      hostRaw = entry.slice(0, colon);
      portRaw = entry.slice(colon + 1);
    }
  }
  if (hostRaw === '') return null;

  let port: number | null = null;
  if (portRaw !== null) {
    port = parsePort(portRaw);
    if (port === null) return null;
  }

  const lowered = hostRaw.toLowerCase();
  let wildcard = false;
  let host = lowered;
  if (lowered.startsWith('*.')) {
    wildcard = true;
    host = lowered.slice(2);
  }
  if (host === '' || host.includes('*')) return null;
  if (isIP(host) === 0 && !HOST_LABEL.test(host)) return null;
  if (wildcard && isIP(host) !== 0) return null;
  const pattern = `${wildcard ? '*.' : ''}${host}${port === null ? '' : `:${port}`}`;
  return { pattern, host, wildcard, port };
}

/** Whether a configured allowlist entry is a well-formed host or host:port pattern. */
export function isValidEgressEntry(entry: unknown): boolean {
  return parseEgressEntry(entry) !== null;
}

function addPort(map: Map<string, Set<number>>, key: string, port: number): void {
  const ports = map.get(key);
  if (ports === undefined) map.set(key, new Set([port]));
  else ports.add(port);
}

function compile(entries: readonly string[]): { allowlist: EgressAllowlist; compiled: CompiledAllowlist } {
  const canonical: string[] = [];
  const seen = new Set<string>();
  const compiled: CompiledAllowlist = {
    exactAny: new Set(),
    exactPorts: new Map(),
    wildcardAny: new Set(),
    wildcardPorts: new Map(),
  };
  for (const raw of entries) {
    const parsed = parseEgressEntry(raw);
    if (parsed === null) continue;
    if (!seen.has(parsed.pattern)) {
      seen.add(parsed.pattern);
      canonical.push(parsed.pattern);
    }
    if (parsed.wildcard) {
      if (parsed.port === null) compiled.wildcardAny.add(parsed.host);
      else addPort(compiled.wildcardPorts, parsed.host, parsed.port);
    } else if (parsed.port === null) {
      compiled.exactAny.add(parsed.host);
    } else {
      addPort(compiled.exactPorts, parsed.host, parsed.port);
    }
  }
  const allowlist: EgressAllowlist = {
    entries: Object.freeze(canonical),
    allows(host: string, port: number): boolean {
      if (!Number.isInteger(port) || port < 1 || port > 65535) return false;
      let normalized = host.trim().toLowerCase();
      if (normalized.startsWith('[') && normalized.endsWith(']')) normalized = normalized.slice(1, -1);
      if (normalized.endsWith('.')) normalized = normalized.slice(0, -1);
      if (normalized === '' || normalized.includes('*')) return false;
      if (isIP(normalized) === 0 && !HOST_LABEL.test(normalized)) return false;
      if (compiled.exactAny.has(normalized)) return true;
      if (compiled.exactPorts.get(normalized)?.has(port) === true) return true;
      const labels = normalized.split('.');
      for (let index = 1; index < labels.length; index += 1) {
        const suffix = labels.slice(index).join('.');
        if (compiled.wildcardAny.has(suffix)) return true;
        if (compiled.wildcardPorts.get(suffix)?.has(port) === true) return true;
      }
      return false;
    },
  };
  return { allowlist, compiled };
}

/**
 * Build the allowlist for one run: the always-included hosts, the repository
 * config's entries, the bot's own entries, and any extra entries a caller
 * names. Exact hosts and ports are hash sets, so a thousand-entry list stays
 * a set lookup.
 */
export function buildEgressAllowlist(input: {
  config?: { allow?: readonly string[] } | null;
  bot?: { allow?: readonly string[] } | null;
  extra?: readonly string[];
} = {}): EgressAllowlist {
  const entries: string[] = [
    ...ALWAYS_ALLOWED_HOSTS,
    ...(input.config?.allow ?? []),
    ...(input.bot?.allow ?? []),
    ...(input.extra ?? []),
  ];
  return compile(entries).allowlist;
}

/**
 * Build an allowlist from exactly the entries given, with nothing added. A
 * token record holds the final list for its token, so a route read from one
 * serves that list alone: the run token carries the always-included hosts in
 * its record and a narrower token such as the browser one reaches nothing
 * its record does not name.
 */
export function buildExactEgressAllowlist(entries: readonly string[]): EgressAllowlist {
  return compile(entries).allowlist;
}

// ───────────────────────────────────────────────────────────────────
// 3. CHILD ENVIRONMENT
// ───────────────────────────────────────────────────────────────────

/**
 * The proxy variables a child gets when egress is enforced. The proxy URL
 * must be http on 127.0.0.1: any other address would route the child to a
 * remote proxy or refuse every call, so it is refused here.
 */
export function egressProxyEnv(proxyUrl: string): EgressResult<EgressProxyEnvironment> {
  let url: URL;
  try {
    url = new URL(proxyUrl);
  } catch {
    return { ok: false, reason: EGRESS_UNAVAILABLE, detail: 'the egress proxy URL is not a valid URL' };
  }
  if (
    url.protocol !== 'http:'
    || url.hostname !== EGRESS_HOST
    || url.port === ''
    || url.pathname !== '/'
    || url.search !== ''
    || url.hash !== ''
  ) {
    return { ok: false, reason: EGRESS_UNAVAILABLE, detail: 'the egress proxy must be http on 127.0.0.1 with a port' };
  }
  return {
    ok: true,
    value: {
      HTTPS_PROXY: proxyUrl,
      HTTP_PROXY: proxyUrl,
      NO_PROXY: DEFAULT_NO_PROXY,
    },
  };
}

/** Build the loopback proxy URL for one run, with its run id and token as Basic credentials. */
export function withEgressCredentials(baseUrl: string, runId: string, token: string): string {
  const url = new URL(baseUrl);
  if (url.protocol !== 'http:' || url.hostname !== EGRESS_HOST || url.port === '' || url.pathname !== '/' || url.search !== '' || url.hash !== '') {
    throw new Error('egress proxy URL must be http on 127.0.0.1 with a port');
  }
  url.username = runId;
  url.password = token;
  return url.toString().replace(/\/$/, '');
}

// ───────────────────────────────────────────────────────────────────
// 4. TOKENS & REFUSALS
// ───────────────────────────────────────────────────────────────────

/** The egress folders for one identity, beside its other state. Creates nothing. */
export function egressPaths(identityBase: string): EgressPaths {
  const root = join(identityBase, 'egress');
  return { root, tokens: join(root, 'tokens'), refusals: join(root, 'refusals') };
}

/** The refusal evidence file of one run, under the identity's egress refusals folder. */
export function egressRefusalsFile(paths: EgressPaths, runId: string): string {
  if (!isSafeRunId(runId)) throw new Error('run-id-invalid');
  return join(paths.refusals, `${runId}.jsonl`);
}

function digest(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

function tokenFile(tokensDir: string, token: string): string {
  return join(tokensDir, `${digest(token)}.json`);
}

function writePrivate(path: string, data: unknown): void {
  const temp = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  writeFileSync(temp, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  renameSync(temp, path);
}

/**
 * Mint a 256-bit proxy token for one run and write its allowlist and refusal
 * file path under the digest. The token is returned once, to go into the
 * child's proxy URL and nowhere in a log or a record.
 */
export function mintEgressToken(
  paths: EgressPaths,
  record: { runId: string; allow: readonly string[]; refusalsFile?: string | null; expiresAt?: string | null },
): string {
  mkdirSync(paths.tokens, { recursive: true, mode: 0o700 });
  const token = randomBytes(32).toString('hex');
  writePrivate(tokenFile(paths.tokens, token), {
    runId: record.runId,
    allow: [...record.allow],
    ...(record.refusalsFile === undefined ? {} : { refusalsFile: record.refusalsFile }),
    ...(record.expiresAt === undefined ? {} : { expiresAt: record.expiresAt }),
  } satisfies EgressTokenRecord);
  return token;
}

/** Remove one proxy token so it opens nothing after its run ends. */
export function revokeEgressToken(paths: EgressPaths, token: string): void {
  rmSync(tokenFile(paths.tokens, token), { force: true });
}

/**
 * Read a token file the sweeper is allowed to judge: only a regular file whose
 * name is the final token grammar, at most the sweep bound. Null when the entry
 * is not that (temp files, directories, symlinks, unreadable, oversized or short-read entries), so a
 * sweeper never removes what it could not read as a token.
 */
function readTokenFileForSweep(file: string): string | null {
  let fd: number | null = null;
  try {
    const info = lstatSync(file);
    if (info.isSymbolicLink() || !info.isFile()) return null;
    fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const stat = fstatSync(fd);
    if (!stat.isFile()) return null;
    // A record larger than the bound may be a live token with a long allowlist; a cut-off read would
    // fail to parse and look corrupt, so it is left for a later sweep rather than judged.
    if (stat.size > MAX_TOKEN_SWEEP_BYTES) return null;
    const size = stat.size;
    if (size <= 0) return '';
    const buffer = Buffer.alloc(size);
    let offset = 0;
    while (offset < size) {
      const read = readSync(fd, buffer, offset, size - offset, offset);
      if (read <= 0) break;
      offset += read;
    }
    if (offset < size) return null;
    return buffer.toString('utf8');
  } catch {
    return null;
  } finally {
    if (fd !== null) {
      try {
        closeSync(fd);
      } catch {
        // A descriptor already gone changes no sweep result.
      }
    }
  }
}

/**
 * Remove proxy token files that can no longer authorize anything: those whose
 * expiry has passed and those whose contents do not parse as a token record.
 * Only final token files are considered, a read error removes nothing, and no
 * entry can make the sweep throw into its caller.
 */
export function sweepEgressTokens(paths: EgressPaths, now: Date | number = new Date()): void {
  let names: string[];
  try {
    names = readdirSync(paths.tokens);
  } catch {
    return;
  }
  const nowMs = typeof now === 'number' ? now : now.getTime();
  for (const name of names) {
    if (!TOKEN_FILE_NAME.test(name)) continue;
    try {
      const file = join(paths.tokens, name);
      const raw = readTokenFileForSweep(file);
      if (raw === null) continue;
      let parsed: unknown;
      let parsedOk = true;
      try {
        parsed = JSON.parse(raw) as unknown;
      } catch {
        parsedOk = false;
      }
      let remove = false;
      if (!parsedOk || !isTokenRecord(parsed)) {
        remove = true;
      } else if (parsed.expiresAt !== undefined && parsed.expiresAt !== null) {
        const expires = Date.parse(parsed.expiresAt);
        if (!Number.isFinite(expires) || expires <= nowMs) remove = true;
      }
      if (remove) {
        try {
          rmSync(file, { force: true });
        } catch {
          // An entry that changed under the sweep is left alone, never aborting a run.
        }
      }
    } catch {
      // One entry the sweeper meets must never abort the run that called it.
    }
  }
}

function isTokenRecord(value: unknown): value is EgressTokenRecord {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Partial<EgressTokenRecord>;
  return typeof record.runId === 'string'
    && record.runId !== ''
    && Array.isArray(record.allow)
    && record.allow.every((entry) => typeof entry === 'string')
    && (record.refusalsFile === undefined || record.refusalsFile === null || typeof record.refusalsFile === 'string')
    && (record.expiresAt === undefined || record.expiresAt === null || typeof record.expiresAt === 'string');
}

function readTokenFromDir(tokensDir: string, token: string): EgressTokenRecord | null {
  try {
    const raw = JSON.parse(readFileSync(tokenFile(tokensDir, token), 'utf8')) as unknown;
    return isTokenRecord(raw) ? raw : null;
  } catch {
    return null;
  }
}

/** Read one run token record; null when absent or malformed, so a damaged file fails closed. */
export function readEgressToken(paths: EgressPaths, token: string): EgressTokenRecord | null {
  return readTokenFromDir(paths.tokens, token);
}

function isRefusal(value: unknown): value is EgressRefusal {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const entry = value as Partial<EgressRefusal>;
  return typeof entry.host === 'string'
    && entry.host !== ''
    && typeof entry.port === 'number'
    && Number.isInteger(entry.port)
    && entry.port >= 1
    && entry.port <= 65535
    && typeof entry.at === 'string'
    && entry.at !== ''
    && (entry.runId === undefined || typeof entry.runId === 'string');
}

function writeAll(fd: number, data: string): void {
  const buffer = Buffer.from(data, 'utf8');
  let offset = 0;
  while (offset < buffer.length) {
    offset += writeSync(fd, buffer, offset, buffer.length - offset);
  }
}

function endsWithNewline(file: string, size: number): boolean {
  if (size === 0) return true;
  let fd: number | null = null;
  try {
    fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size === 0) return true;
    const last = Buffer.alloc(1);
    const read = readSync(fd, last, 0, 1, stat.size - 1);
    return read === 1 && last[0] === 0x0a;
  } catch {
    return false;
  } finally {
    if (fd !== null) {
      try {
        closeSync(fd);
      } catch {
        // A close that fails has nothing left to repair.
      }
    }
  }
}

/** Append one refusal to a JSONL evidence file, creating its folder when needed. */
export function appendEgressRefusal(file: string, refusal: EgressRefusal): void {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const fd = openSync(
    file,
    constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | constants.O_NOFOLLOW | constants.O_NONBLOCK,
    0o600,
  );
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) {
      throw new Error('the egress refusal file is not a regular file');
    }
    if (stat.size >= MAX_REFUSALS_BYTES) return;
    const host = refusal.host.length > MAX_REFUSAL_HOST_CHARS ? refusal.host.slice(0, MAX_REFUSAL_HOST_CHARS) : refusal.host;
    const line = JSON.stringify({ ...refusal, host });
    if (Buffer.byteLength(line, 'utf8') > MAX_REFUSAL_LINE_BYTES) return;
    const prefix = stat.size > 0 && !endsWithNewline(file, stat.size) ? '\n' : '';
    const chunk = `${prefix}${line}\n`;
    if (stat.size + Buffer.byteLength(chunk, 'utf8') > MAX_REFUSALS_BYTES) return;
    writeAll(fd, chunk);
  } finally {
    closeSync(fd);
  }
}

/** What a checked refusal read saw: the trusted entries, and whether the path was a symlink or non-regular file. */
export interface EgressRefusalsRead {
  refusals: EgressRefusal[];
  tampered: boolean;
}

/**
 * Read the refusals a run's proxy wrote and report a tampered path.
 * Tampered is true when the path exists but is a symlink or non-regular file.
 * Absent, damaged, oversized and unreadable files read as no refusals.
 */
export function readEgressRefusalsChecked(file: string): EgressRefusalsRead {
  let info: ReturnType<typeof lstatSync>;
  try {
    info = lstatSync(file);
  } catch {
    return { refusals: [], tampered: false };
  }
  if (info.isSymbolicLink() || !info.isFile()) return { refusals: [], tampered: true };
  let fd: number;
  try {
    fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  } catch {
    return { refusals: [], tampered: false };
  }
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) return { refusals: [], tampered: true };
    const size = Math.min(stat.size, MAX_REFUSALS_BYTES);
    if (size <= 0) return { refusals: [], tampered: false };
    const buffer = Buffer.alloc(size);
    let offset = 0;
    while (offset < size) {
      const read = readSync(fd, buffer, offset, size - offset, offset);
      if (read <= 0) break;
      offset += read;
    }
    const text = buffer.subarray(0, offset).toString('utf8');
    const out: EgressRefusal[] = [];
    for (const line of text.split('\n')) {
      if (out.length >= MAX_REFUSALS_READ) break;
      if (line.trim() === '') continue;
      if (Buffer.byteLength(line, 'utf8') > MAX_REFUSAL_LINE_BYTES) continue;
      try {
        const parsed = JSON.parse(line) as unknown;
        if (isRefusal(parsed)) out.push(parsed);
      } catch {
        // A torn line from a crash is not a refusal this reader can trust.
      }
    }
    return { refusals: out, tampered: false };
  } catch {
    return { refusals: [], tampered: false };
  } finally {
    try {
      closeSync(fd);
    } catch {
      // Closing a descriptor that is already gone changes no result.
    }
  }
}

/** Read the refusals a run's proxy wrote; absent, damaged, oversized or non-regular files read as none. */
export function readEgressRefusals(file: string): EgressRefusal[] {
  return readEgressRefusalsChecked(file).refusals;
}

// ───────────────────────────────────────────────────────────────────
// 5. CONNECT PARSING & PROXY
// ───────────────────────────────────────────────────────────────────

interface ConnectTarget {
  host: string;
  port: number;
}

function parseConnectAuthority(authority: string): ConnectTarget | null {
  const trimmed = authority.trim();
  if (trimmed === '') return null;
  let hostRaw: string;
  let portRaw: string | null = null;
  if (trimmed.startsWith('[')) {
    const close = trimmed.indexOf(']');
    if (close === -1) return null;
    hostRaw = trimmed.slice(1, close);
    const rest = trimmed.slice(close + 1);
    if (!rest.startsWith(':')) return null;
    portRaw = rest.slice(1);
  } else {
    const colon = trimmed.lastIndexOf(':');
    if (colon === -1) return null;
    hostRaw = trimmed.slice(0, colon);
    portRaw = trimmed.slice(colon + 1);
    if (hostRaw.includes(':')) return null;
  }
  if (hostRaw === '' || portRaw === null) return null;
  const port = parsePort(portRaw);
  if (port === null) return null;
  return { host: hostRaw.toLowerCase(), port };
}

function proxyCredentials(headers: IncomingHttpHeaders): { runId: string; token: string } | null {
  const raw = headers['proxy-authorization'];
  if (typeof raw !== 'string' || !/^Basic\s+/i.test(raw)) return null;
  let decoded: string;
  try {
    decoded = Buffer.from(raw.replace(/^Basic\s+/i, ''), 'base64').toString('utf8');
  } catch {
    return null;
  }
  const colon = decoded.indexOf(':');
  if (colon <= 0) return null;
  return { runId: decoded.slice(0, colon), token: decoded.slice(colon + 1) };
}

interface ResolvedRoute {
  runId: string | null;
  allow: EgressAllowlist;
  refusalsFile: string | null;
  tokenHash: string | null;
  expiresAt: number | null;
}

interface TrackedTunnel {
  socket: Duplex;
  upstream: Duplex;
  tokenHash: string | null;
  expiresAt: number | null;
}

/**
 * Start the CONNECT proxy on loopback.
 *
 * With `allow` fixed it serves that list; with `tokensDir` it reads each
 * run's own allowlist from the token in `Proxy-Authorization`, so one shared
 * proxy serves every bot's list without cross-opening them. A non-listed
 * host gets 403 and its refusal is passed to `onRefusal` and appended to the
 * run's refusal file. A malformed CONNECT target gets 400.
 */
export async function startEgressProxy(options: EgressProxyOptions): Promise<EgressResult<RunningEgressProxy>> {
  const host = options.host ?? EGRESS_HOST;
  if (host !== EGRESS_HOST) {
    return { ok: false, reason: EGRESS_BIND_REFUSED, detail: `the egress proxy binds ${EGRESS_HOST} only, never ${host}` };
  }
  const now = options.now ?? (() => new Date());
  const tokensDir = options.tokensDir ?? null;
  const staticAllow = options.allow ?? null;

  const resolveRoute = (headers: IncomingHttpHeaders): ResolvedRoute | null => {
    if (staticAllow !== null) {
      return { runId: null, allow: staticAllow, refusalsFile: options.refusalsFile ?? null, tokenHash: null, expiresAt: null };
    }
    if (tokensDir === null) {
      return { runId: null, allow: buildEgressAllowlist(), refusalsFile: options.refusalsFile ?? null, tokenHash: null, expiresAt: null };
    }
    const credentials = proxyCredentials(headers);
    if (credentials === null) return null;
    const record = readTokenFromDir(tokensDir, credentials.token);
    if (record === null || record.runId !== credentials.runId) return null;
    let expiresAt: number | null = null;
    if (record.expiresAt !== undefined && record.expiresAt !== null) {
      const expires = Date.parse(record.expiresAt);
      if (!Number.isFinite(expires) || expires <= now().getTime()) return null;
      expiresAt = expires;
    }
    return {
      runId: record.runId,
      allow: buildExactEgressAllowlist(record.allow),
      refusalsFile: record.refusalsFile ?? options.refusalsFile ?? null,
      tokenHash: digest(credentials.token),
      expiresAt,
    };
  };

  const sockets = new Set<Duplex>();
  const tunnels = new Set<TrackedTunnel>();
  const sweepTunnels = (): void => {
    const nowMs = now().getTime();
    for (const tunnel of tunnels) {
      const revoked = tunnel.tokenHash !== null
        && tokensDir !== null
        && !existsSync(join(tokensDir, `${tunnel.tokenHash}.json`));
      const expired = tunnel.expiresAt !== null && tunnel.expiresAt <= nowMs;
      if (!revoked && !expired) continue;
      tunnel.socket.destroy();
      tunnel.upstream.destroy();
      tunnels.delete(tunnel);
    }
  };
  const server: Server = createServer((_req, res) => {
    res.writeHead(405, { 'content-type': 'application/json', 'content-length': Buffer.byteLength('{"error":"method-not-allowed"}') });
    res.end('{"error":"method-not-allowed"}');
  });

  server.on('connect', (req, clientSocket, head) => {
    const socket = clientSocket as Duplex;
    let upstream: ReturnType<typeof netConnect> | null = null;
    socket.on('error', () => {
      upstream?.destroy();
    });
    sockets.add(socket);
    socket.once('close', () => sockets.delete(socket));
    sweepTunnels();

    const target = parseConnectAuthority(req.url ?? '');
    if (target === null) {
      if (!socket.destroyed) socket.end('HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
      return;
    }
    const route = resolveRoute(req.headers);
    if (route === null) {
      if (!socket.destroyed) socket.end('HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm="skilled-bots-egress"\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
      return;
    }
    if (!route.allow.allows(target.host, target.port)) {
      const refusal: EgressRefusal = {
        host: target.host,
        port: target.port,
        at: now().toISOString(),
        ...(route.runId === null ? {} : { runId: route.runId }),
      };
      try {
        options.onRefusal?.(refusal);
      } catch {
        // Evidence callbacks never change the answer the child gets.
      }
      if (route.refusalsFile !== null) {
        try {
          appendEgressRefusal(route.refusalsFile, refusal);
        } catch {
          // A refusal file that cannot be written does not turn a 403 into an open tunnel.
        }
      }
      if (!socket.destroyed) socket.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
      return;
    }

    const upstreamSocket = netConnect({ host: target.host, port: target.port });
    upstream = upstreamSocket;
    sockets.add(upstreamSocket);
    upstreamSocket.once('close', () => sockets.delete(upstreamSocket));
    let established = false;
    upstreamSocket.once('connect', () => {
      if (socket.destroyed) {
        upstreamSocket.destroy();
        return;
      }
      established = true;
      const tunnel: TrackedTunnel = { socket, upstream: upstreamSocket, tokenHash: route.tokenHash, expiresAt: route.expiresAt };
      tunnels.add(tunnel);
      socket.once('close', () => tunnels.delete(tunnel));
      socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head.length > 0) upstreamSocket.write(head);
      socket.pipe(upstreamSocket);
      upstreamSocket.pipe(socket);
    });
    upstreamSocket.once('error', () => {
      if (established) {
        socket.destroy();
        upstreamSocket.destroy();
        return;
      }
      if (!socket.destroyed) {
        socket.end('HTTP/1.1 502 Bad Gateway\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
      }
      upstreamSocket.destroy();
    });
    socket.once('close', () => upstreamSocket.destroy());
  });

  const requestedPort = options.port ?? 0;
  const listening = await new Promise<EgressResult<number>>((resolveListen) => {
    server.once('error', (error: NodeJS.ErrnoException) => {
      resolveListen({ ok: false, reason: 'egress-listen-failed', detail: `${host}:${requestedPort}: ${error.code ?? error.message}` });
    });
    server.listen(requestedPort, host, () => {
      const address = server.address();
      resolveListen({ ok: true, value: typeof address === 'object' && address !== null ? address.port : 0 });
    });
  });
  if (!listening.ok) return listening;
  const port = listening.value;
  const sweepTimer = setInterval(sweepTunnels, TUNNEL_SWEEP_MS);
  sweepTimer.unref();
  const close = async (): Promise<void> => {
    clearInterval(sweepTimer);
    tunnels.clear();
    for (const socket of sockets) socket.destroy();
    sockets.clear();
    await new Promise<void>((resolveClose) => {
      server.close(() => resolveClose());
      server.closeAllConnections();
    });
  };
  return { ok: true, value: { host, port, url: `http://${host}:${port}`, close } };
}
