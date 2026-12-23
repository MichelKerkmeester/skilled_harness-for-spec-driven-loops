// ───────────────────────────────────────────────────────────────────
// MODULE: Fake GitHub API
// ───────────────────────────────────────────────────────────────────
//
// A loopback stand-in for the GitHub REST endpoints bots calls: the
// installation token exchange, opening and listing pull requests, and reading
// a branch ref. It checks the App JWT the way GitHub does (RS256 under the App's
// public key, the right issuer, an expiry at most ten minutes out), issues
// tokens of its own, and records every request so a test can read what was
// sent. No test reaches the real API, and no real key or token is used.

import { createPublicKey, generateKeyPairSync, randomBytes, verify } from 'node:crypto';
import { createServer } from 'node:http';

import type { IncomingMessage, Server, ServerResponse } from 'node:http';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** One request the fake received, with its JSON body when it had one. */
export interface FakeRequest {
  method: string;
  path: string;
  authorization: string | null;
  body: unknown;
  /** The decoded JWT header of an App-authenticated request, after the signature checked out. */
  header: Record<string, unknown> | null;
  /** The decoded JWT claims of an App-authenticated request, after the signature checked out. */
  claims: Record<string, unknown> | null;
  /** Why the fake refused the request's JWT, or null when it did not. */
  refusal: string | null;
}

/** A token the fake handed out, and what it was scoped to. */
export interface FakeToken {
  token: string;
  expiresAt: string;
  repositories: string[];
}

/** What the fake answers as, and the clock it reads. */
export interface FakeGithubOptions {
  appId: number | string;
  installationId: number;
  /** The PEM public key the App JWT must verify under. */
  publicKey: string;
  /** The clock the fake reads JWT and token times from. */
  now?: () => Date;
  /** How long an issued token lives. GitHub's is one hour. */
  tokenTtlMs?: number;
  /** The account the installation belongs to, which prefixes each granted repository's full name. */
  account?: string;
  /** What the token response reports as granted, in place of the request, to play a wider grant. */
  grant?: { permissions?: Record<string, string>; fullNames?: string[] };
  /** Answer the token request with a 307 to this base, to play a redirect. */
  redirectTokenTo?: string;
  /** Answer every create-pull-request call with this status and no pull, to play a refused create. */
  refuseCreate?: number;
  /** Text added to the page address the create call answers with. */
  pullUrlSuffix?: string;
  /** Hold the answer to every token request after the first this long, to play a slow re-mint. */
  slowRemintMs?: number;
}

/** A running fake, its base URL and what it saw. */
export interface FakeGithub {
  apiBase: string;
  requests: FakeRequest[];
  tokens: FakeToken[];
  pulls: Array<{ repository: string; head: string; base: string; title: string; number: number }>;
  close(): Promise<void>;
}

/** A throwaway RSA key pair generated for one test, never a real App key. */
export interface TestKeyPair {
  privateKey: string;
  publicKey: string;
}

/** The most a JWT may live, as GitHub enforces it. */
export const JWT_MAX_SECONDS = 600;

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

/** Generate a fresh 2048-bit RSA key pair in PEM, for one test run only. */
export function generateTestKeyPair(): TestKeyPair {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  return { privateKey, publicKey };
}

function send(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
}

async function readBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  const text = Buffer.concat(chunks).toString('utf8');
  if (text === '') return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** The claims of a JWT that verifies under the key, else the reason it does not. */
function checkJwt(
  authorization: string | null,
  options: FakeGithubOptions,
  nowSeconds: number,
): { header: Record<string, unknown>; claims: Record<string, unknown> } | { refusal: string } {
  const match = /^Bearer ([^.]+)\.([^.]+)\.([^.]+)$/.exec(authorization ?? '');
  if (match === null) return { refusal: 'no bearer JWT' };
  const [, header, payload, signature] = match;
  const signed = verify('sha256', Buffer.from(`${header}.${payload}`), createPublicKey(options.publicKey), Buffer.from(signature, 'base64url'));
  if (!signed) return { refusal: 'signature' };
  const decoded = JSON.parse(Buffer.from(header, 'base64url').toString('utf8')) as Record<string, unknown>;
  if (decoded.alg !== 'RS256') return { refusal: 'algorithm' };
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
  if (String(claims.iss) !== String(options.appId)) return { refusal: 'issuer' };
  if (typeof claims.iat !== 'number' || claims.iat > nowSeconds) return { refusal: 'issued-in-future' };
  if (typeof claims.exp !== 'number' || claims.exp <= nowSeconds || claims.exp - nowSeconds > JWT_MAX_SECONDS) return { refusal: 'expiry' };
  return { header: decoded, claims };
}

// ───────────────────────────────────────────────────────────────────
// 3. SERVER
// ───────────────────────────────────────────────────────────────────

/**
 * Start the fake on an ephemeral 127.0.0.1 port.
 *
 * @returns The running fake; call close() when the test ends.
 */
export async function startFakeGithub(options: FakeGithubOptions): Promise<FakeGithub> {
  const now = options.now ?? (() => new Date());
  const ttl = options.tokenTtlMs ?? 60 * 60_000;
  const requests: FakeRequest[] = [];
  const tokens: FakeToken[] = [];
  const pulls: FakeGithub['pulls'] = [];

  const tokenScope = (authorization: string | null): FakeToken | null => {
    const token = /^(?:token|Bearer) (\S+)$/.exec(authorization ?? '')?.[1];
    const found = tokens.find((entry) => entry.token === token);
    return found !== undefined && Date.parse(found.expiresAt) > now().getTime() ? found : null;
  };

  const server: Server = createServer((request, response) => {
    void (async () => {
      const path = new URL(request.url ?? '/', 'http://fake').pathname;
      const authorization = typeof request.headers.authorization === 'string' ? request.headers.authorization : null;
      const body = await readBody(request);
      const entry: FakeRequest = { method: request.method ?? '', path, authorization, body, header: null, claims: null, refusal: null };
      requests.push(entry);

      const tokenRoute = /^\/app\/installations\/(\d+)\/access_tokens$/.exec(path);
      if (request.method === 'POST' && tokenRoute !== null && options.redirectTokenTo !== undefined) {
        response.writeHead(307, { Location: `${options.redirectTokenTo}${path}` });
        return response.end();
      }
      if (request.method === 'POST' && tokenRoute !== null) {
        if (options.slowRemintMs !== undefined && tokens.length > 0) await new Promise((done) => setTimeout(done, options.slowRemintMs));
        const checked = checkJwt(authorization, options, Math.floor(now().getTime() / 1000));
        if ('refusal' in checked) {
          entry.refusal = checked.refusal;
          return send(response, 401, { message: 'A JSON web token could not be decoded' });
        }
        entry.header = checked.header;
        entry.claims = checked.claims;
        if (Number(tokenRoute[1]) !== options.installationId) return send(response, 404, { message: 'Not Found' });
        const repositories = (body as { repositories?: unknown } | null)?.repositories;
        if (!Array.isArray(repositories) || repositories.some((name) => typeof name !== 'string')) {
          return send(response, 422, { message: 'repositories must be names' });
        }
        const issued: FakeToken = {
          token: `ghs_fake${randomBytes(18).toString('hex')}`,
          expiresAt: new Date(now().getTime() + ttl).toISOString(),
          repositories: [...repositories] as string[],
        };
        tokens.push(issued);
        const account = options.account ?? 'acme';
        const fullNames = options.grant?.fullNames ?? issued.repositories.map((name) => `${account}/${name}`);
        return send(response, 201, {
          token: issued.token,
          expires_at: issued.expiresAt,
          // GitHub adds metadata: read to every App token, whatever the request asked for.
          permissions: options.grant?.permissions ?? { ...((body as { permissions?: Record<string, string> }).permissions ?? {}), metadata: 'read' },
          repository_selection: 'selected',
          repositories: fullNames.map((fullName) => ({ name: fullName.split('/')[1], full_name: fullName })),
        });
      }

      const query = new URL(request.url ?? '/', 'http://fake').searchParams;
      const repoRoute = /^\/repos\/([^/]+)\/([^/]+)\/(pulls|git\/ref\/heads\/(.+))$/.exec(path);
      if (repoRoute !== null) {
        const [, owner, name, rest, branch] = repoRoute;
        const scope = tokenScope(authorization);
        if (scope === null) return send(response, 401, { message: 'Bad credentials' });
        if (!scope.repositories.includes(name)) return send(response, 404, { message: 'Not Found' });
        if (request.method === 'POST' && rest === 'pulls' && options.refuseCreate !== undefined) {
          return send(response, options.refuseCreate, { message: 'Validation Failed' });
        }
        // Every pull the fake opened stays open, a head filter names it as `owner:branch`, and a base filter by its base.
        if (request.method === 'GET' && rest === 'pulls') {
          const head = query.get('head');
          const base = query.get('base');
          const open = pulls.filter((pull) => pull.repository === `${owner}/${name}`
            && (head === null || `${owner}:${pull.head}` === head)
            && (base === null || pull.base === base));
          return send(response, 200, open.map((pull) => ({ number: pull.number, state: 'open', head: { ref: pull.head }, base: { ref: pull.base }, html_url: `https://github.com/${owner}/${name}/pull/${pull.number}` })));
        }
        if (request.method === 'POST' && rest === 'pulls') {
          const fields = (body ?? {}) as { head?: string; base?: string; title?: string };
          const pull = { repository: `${owner}/${name}`, head: String(fields.head), base: String(fields.base), title: String(fields.title), number: pulls.length + 1 };
          pulls.push(pull);
          return send(response, 201, { number: pull.number, html_url: `https://github.com/${owner}/${name}/pull/${pull.number}${options.pullUrlSuffix ?? ''}` });
        }
        if (request.method === 'GET' && branch !== undefined) {
          return send(response, 200, { ref: `refs/heads/${branch}`, object: { type: 'commit', sha: '0'.repeat(40) } });
        }
      }
      return send(response, 404, { message: 'Not Found' });
    })();
  });

  await new Promise<void>((settle) => server.listen(0, '127.0.0.1', settle));
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  return {
    apiBase: `http://127.0.0.1:${port}`,
    requests,
    tokens,
    pulls,
    close: () => new Promise<void>((settle) => {
      server.closeAllConnections();
      server.close(() => settle());
    }),
  };
}
