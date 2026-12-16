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
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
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

/** Where one identity's egress proxy tokens live. */
export interface EgressPaths {
  root: string;
  tokens: string;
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
  return { root, tokens: join(root, 'tokens') };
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

/** Append one refusal to a JSONL evidence file, creating its folder when needed. */
export function appendEgressRefusal(file: string, refusal: EgressRefusal): void {
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `${JSON.stringify(refusal)}\n`, { encoding: 'utf8', mode: 0o600 });
}

/** Read the refusals a run's proxy wrote; absent or damaged lines read as none. */
export function readEgressRefusals(file: string): EgressRefusal[] {
  if (!existsSync(file)) return [];
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    return [];
  }
  const out: EgressRefusal[] = [];
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue;
    try {
      const parsed = JSON.parse(line) as unknown;
      if (isRefusal(parsed)) out.push(parsed);
    } catch {
      // A torn line from a crash is not a refusal this reader can trust.
    }
  }
  return out;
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
      return { runId: null, allow: staticAllow, refusalsFile: options.refusalsFile ?? null };
    }
    if (tokensDir === null) {
      return { runId: null, allow: buildEgressAllowlist(), refusalsFile: options.refusalsFile ?? null };
    }
    const credentials = proxyCredentials(headers);
    if (credentials === null) return null;
    const record = readTokenFromDir(tokensDir, credentials.token);
    if (record === null || record.runId !== credentials.runId) return null;
    if (record.expiresAt !== undefined && record.expiresAt !== null) {
      const expires = Date.parse(record.expiresAt);
      if (!Number.isFinite(expires) || expires <= now().getTime()) return null;
    }
    return {
      runId: record.runId,
      allow: buildEgressAllowlist({ extra: record.allow }),
      refusalsFile: record.refusalsFile ?? options.refusalsFile ?? null,
    };
  };

  const sockets = new Set<Duplex>();
  const server: Server = createServer((_req, res) => {
    res.writeHead(405, { 'content-type': 'application/json', 'content-length': Buffer.byteLength('{"error":"method-not-allowed"}') });
    res.end('{"error":"method-not-allowed"}');
  });

  server.on('connect', (req, clientSocket, head) => {
    const socket = clientSocket as Duplex;
    sockets.add(socket);
    socket.once('close', () => sockets.delete(socket));

    const target = parseConnectAuthority(req.url ?? '');
    if (target === null) {
      socket.end('HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
      return;
    }
    const route = resolveRoute(req.headers);
    if (route === null) {
      socket.end('HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm="skilled-bots-egress"\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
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
      socket.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
      return;
    }

    const upstream = netConnect({ host: target.host, port: target.port });
    sockets.add(upstream);
    upstream.once('close', () => sockets.delete(upstream));
    upstream.once('connect', () => {
      if (socket.destroyed) {
        upstream.destroy();
        return;
      }
      socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head.length > 0) upstream.write(head);
      socket.pipe(upstream);
      upstream.pipe(socket);
    });
    upstream.once('error', () => {
      if (socket.destroyed) return;
      if (!socket.writableEnded) {
        socket.end('HTTP/1.1 502 Bad Gateway\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
      } else {
        socket.destroy();
      }
    });
    socket.once('error', () => upstream.destroy());
    socket.once('close', () => upstream.destroy());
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
  const close = async (): Promise<void> => {
    for (const socket of sockets) socket.destroy();
    sockets.clear();
    await new Promise<void>((resolveClose) => {
      server.close(() => resolveClose());
      server.closeAllConnections();
    });
  };
  return { ok: true, value: { host, port, url: `http://${host}:${port}`, close } };
}
