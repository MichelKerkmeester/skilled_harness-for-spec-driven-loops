// ───────────────────────────────────────────────────────────────────
// MODULE: Sandbox Adapter Tests
// ───────────────────────────────────────────────────────────────────
//
// The vendor adapters are mapped against a loopback fake of each API,
// where every request is recorded and checked against the fixed shape.
// No vendor account, real key or outside network is used: the key lives
// in a temp file vault and the server listens on 127.0.0.1 only.

import { createServer } from 'node:http';

import { afterEach, describe, expect, it } from 'vitest';

import { parseRepoConfig, readRepoConfig } from '../lib/repo-config.js';
import { createDaytonaProvider } from '../lib/sandbox-daytona.js';
import { createE2BProvider } from '../lib/sandbox-e2b.js';
import { setSecret } from '../lib/secrets.js';
import { cleanupTemp, tempDir, writeConfig } from './support.js';

import type { IncomingHttpHeaders, Server } from 'node:http';
import type { SandboxConfig } from '../lib/repo-config.js';
import type { SandboxProvider } from '../lib/sandbox.js';

afterEach(cleanupTemp);

const IDENTITY = 'acme/tool';
const FILE_VAULT = { platform: 'linux' as const };

interface SeenRequest {
  method: string;
  path: string;
  headers: IncomingHttpHeaders;
  body: unknown;
}

interface FakeAnswer {
  status: number;
  body?: unknown;
}

async function loopbackApi(
  answer: (request: SeenRequest) => FakeAnswer,
): Promise<{ baseUrl: string; requests: SeenRequest[]; close: () => Promise<void> }> {
  const requests: SeenRequest[] = [];
  const server: Server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      let body: unknown = null;
      if (text !== '') {
        try {
          body = JSON.parse(text);
        } catch {
          body = text;
        }
      }
      const seen: SeenRequest = { method: req.method ?? '', path: req.url ?? '', headers: req.headers, body };
      requests.push(seen);
      const reply = answer(seen);
      res.writeHead(reply.status, reply.body === undefined ? {} : { 'content-type': 'application/json' });
      res.end(reply.body === undefined ? '' : JSON.stringify(reply.body));
    });
  });
  await new Promise<void>((resolveListen) => server.listen(0, '127.0.0.1', () => resolveListen()));
  const address = server.address() as { port: number };
  const close = (): Promise<void> => new Promise((resolveClose) => {
    server.close(() => resolveClose());
    server.closeAllConnections();
  });
  return { baseUrl: `http://127.0.0.1:${address.port}`, requests, close };
}

async function hangingApi(): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const server: Server = createServer(() => {
    // Intentionally never answers: the adapter deadline must end the request.
  });
  await new Promise<void>((resolveListen) => server.listen(0, '127.0.0.1', () => resolveListen()));
  const address = server.address() as { port: number };
  const close = (): Promise<void> => new Promise((resolveClose) => {
    server.close(() => resolveClose());
    server.closeAllConnections();
  });
  return { baseUrl: `http://127.0.0.1:${address.port}`, close };
}

async function boundedAgainstHang<T>(label: string, promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} hung past ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

function storeApiKey(stateRoot: string, name: string, value: string): void {
  const stored = setSecret({ stateRoot, identity: IDENTITY, name, value, store: 'file', setBy: null, env: {}, ...FILE_VAULT });
  if (!stored.ok) throw new Error(`${stored.reason}: ${stored.detail ?? ''}`);
}

function pathnameOf(path: string): string {
  return new URL(path, 'http://loopback').pathname;
}

describe('the sandbox config block', () => {
  it('is absent by default and reads the provider, apiBase, keySecret and template', () => {
    const root = tempDir('sandbox-config-');
    writeConfig(root, { identity: IDENTITY });
    const absent = readRepoConfig(root);
    expect(absent.ok && absent.value.sandbox).toBeUndefined();

    const parsed = parseRepoConfig({
      sandbox: {
        provider: 'e2b',
        apiBase: 'http://127.0.0.1:47820',
        keySecret: 'vendor-sandbox-key',
        template: 'base-image',
      },
    });
    expect(parsed).toMatchObject({
      ok: true,
      value: {
        sandbox: {
          provider: 'e2b',
          apiBase: 'http://127.0.0.1:47820',
          keySecret: 'vendor-sandbox-key',
          template: 'base-image',
        },
      },
    });
    expect(parseRepoConfig({ sandbox: { provider: 'fake' } })).toMatchObject({ ok: true, value: { sandbox: { provider: 'fake' } } });
    expect(parseRepoConfig({ sandbox: { provider: 'daytona' } })).toMatchObject({ ok: true, value: { sandbox: { provider: 'daytona' } } });
    expect(parseRepoConfig({ sandbox: { provider: 'off' } })).toMatchObject({ ok: true, value: { sandbox: { provider: 'off' } } });
  });

  it('refuses a bad provider, a non-loopback plain http apiBase and bad keys by name', () => {
    expect(parseRepoConfig({ sandbox: { provider: 'docker' } })).toMatchObject({ ok: false, reason: 'sandbox.provider-invalid' });
    expect(parseRepoConfig({ sandbox: 'on' })).toMatchObject({ ok: false, reason: 'sandbox-invalid' });
    expect(parseRepoConfig({ sandbox: { provider: 'e2b', apiBase: 'http://example.com' } })).toMatchObject({ ok: false, reason: 'sandbox.apiBase-invalid' });
    expect(parseRepoConfig({ sandbox: { provider: 'e2b', keySecret: '' } })).toMatchObject({ ok: false, reason: 'sandbox.keySecret-invalid' });
    expect(parseRepoConfig({ sandbox: { provider: 'e2b', template: ' ' } })).toMatchObject({ ok: false, reason: 'sandbox.template-invalid' });
    expect(parseRepoConfig({ sandbox: { provider: 'e2b', image: 'base' } })).toMatchObject({ ok: false, reason: 'unknown-key', detail: 'sandbox.image' });
  });
});

describe('the E2B adapter', () => {
  it('sends the recorded create, upload, exec, download and destroy requests with the vault key', async () => {
    const api = await loopbackApi((request) => {
      const path = pathnameOf(request.path);
      if (request.method === 'POST' && path === '/sandboxes') return { status: 201, body: { sandboxID: 'e2b-sandbox-1' } };
      if (request.method === 'POST' && path === '/sandboxes/e2b-sandbox-1/files') return { status: 204 };
      if (request.method === 'POST' && path === '/sandboxes/e2b-sandbox-1/commands') {
        return { status: 200, body: { exitCode: 0, stdout: 'ok\n', stderr: '' } };
      }
      if (request.method === 'GET' && path === '/sandboxes/e2b-sandbox-1/files') {
        return { status: 200, body: { contentBase64: Buffer.from('downloaded').toString('base64') } };
      }
      if (request.method === 'DELETE' && path === '/sandboxes/e2b-sandbox-1') return { status: 204 };
      return { status: 404, body: { error: 'unexpected' } };
    });
    try {
      const stateRoot = tempDir('sandbox-e2b-state-');
      const vaultKey = 'vault e2b marker 8f2a';
      storeApiKey(stateRoot, 'vendor-key', vaultKey);
      const config: SandboxConfig = { provider: 'e2b', apiBase: api.baseUrl, keySecret: 'vendor-key' };
      const provider = createE2BProvider({
        stateRoot,
        identity: IDENTITY,
        config,
        env: { E2B_API_KEY: 'env e2b marker ignored' },
      });

      const created = await provider.create({ runId: 'run-e2b-1', timeoutMs: 120_000, image: 'template-x' });
      expect(created.id).toBe('e2b-sandbox-1');
      await provider.upload(created.id, '/tmp/skilled-bot/a.txt', 'hello');
      const ran = await provider.exec(created.id, 'echo', ['ok'], {
        cwd: '/tmp/skilled-bot/work/repo',
        env: { PATH: '/usr/bin' },
        input: 'prompt text',
        timeoutMs: 5_000,
      });
      expect(ran).toEqual({ exitCode: 0, stdout: 'ok\n', stderr: '' });
      expect(Buffer.from(await provider.download(created.id, '/tmp/skilled-bot/out.txt')).toString('utf8')).toBe('downloaded');
      await provider.destroy(created.id);

      expect(api.requests.map((request) => ({ method: request.method, path: request.path, body: request.body }))).toEqual([
        { method: 'POST', path: '/sandboxes', body: { templateID: 'template-x', timeout: 120 } },
        {
          method: 'POST',
          path: '/sandboxes/e2b-sandbox-1/files',
          body: { path: '/tmp/skilled-bot/a.txt', contentBase64: Buffer.from('hello').toString('base64') },
        },
        {
          method: 'POST',
          path: '/sandboxes/e2b-sandbox-1/commands',
          body: {
            cmd: 'echo',
            args: ['ok'],
            cwd: '/tmp/skilled-bot/work/repo',
            env: { PATH: '/usr/bin' },
            input: 'prompt text',
            timeoutMs: 5_000,
          },
        },
        { method: 'GET', path: '/sandboxes/e2b-sandbox-1/files?path=%2Ftmp%2Fskilled-bot%2Fout.txt', body: null },
        { method: 'DELETE', path: '/sandboxes/e2b-sandbox-1', body: null },
      ]);
      for (const request of api.requests) expect(request.headers['x-api-key']).toBe(vaultKey);
    } finally {
      await api.close();
    }
  });

  it('reads the key from the vault only and refuses before any request when it is missing', async () => {
    const api = await loopbackApi((request) => {
      if (request.method === 'POST' && pathnameOf(request.path) === '/sandboxes') return { status: 201, body: { sandboxID: 'e2b-sandbox-default' } };
      return { status: 404, body: { error: 'unexpected' } };
    });
    try {
      const stateRoot = tempDir('sandbox-e2b-missing-');
      const provider = createE2BProvider({
        stateRoot,
        identity: IDENTITY,
        config: { provider: 'e2b', apiBase: api.baseUrl },
        env: { E2B_API_KEY: 'env e2b marker ignored' },
      });
      await expect(provider.create({ runId: 'run-e2b-2', timeoutMs: 10_000 })).rejects.toThrow(/sandbox-key-missing/);
      expect(api.requests).toEqual([]);

      storeApiKey(stateRoot, 'e2b-api-key', 'default vault e2b marker 4c1d');
      const created = await provider.create({ runId: 'run-e2b-3', timeoutMs: 10_000 });
      expect(created.id).toBe('e2b-sandbox-default');
    } finally {
      await api.close();
    }
  });
});

describe('the Daytona adapter', () => {
  it('sends the recorded create, upload, exec, download and destroy requests with the vault key', async () => {
    const api = await loopbackApi((request) => {
      const path = pathnameOf(request.path);
      if (request.method === 'POST' && path === '/sandboxes') return { status: 201, body: { id: 'daytona-sandbox-1' } };
      if (request.method === 'POST' && path === '/sandboxes/daytona-sandbox-1/files') return { status: 204 };
      if (request.method === 'POST' && path === '/sandboxes/daytona-sandbox-1/process/execute') {
        return { status: 200, body: { exitCode: 0, stdout: 'ok\n', stderr: '' } };
      }
      if (request.method === 'GET' && path === '/sandboxes/daytona-sandbox-1/files') {
        return { status: 200, body: { contentBase64: Buffer.from('downloaded').toString('base64') } };
      }
      if (request.method === 'DELETE' && path === '/sandboxes/daytona-sandbox-1') return { status: 204 };
      return { status: 404, body: { error: 'unexpected' } };
    });
    try {
      const stateRoot = tempDir('sandbox-daytona-state-');
      const vaultKey = 'vault daytona marker 2b7e';
      storeApiKey(stateRoot, 'vendor-key', vaultKey);
      const config: SandboxConfig = { provider: 'daytona', apiBase: api.baseUrl, keySecret: 'vendor-key' };
      const provider = createDaytonaProvider({
        stateRoot,
        identity: IDENTITY,
        config,
        env: { DAYTONA_API_KEY: 'env daytona marker ignored' },
      });

      const created = await provider.create({ runId: 'run-day-1', timeoutMs: 120_000, image: 'snap-x' });
      expect(created.id).toBe('daytona-sandbox-1');
      await provider.upload(created.id, '/tmp/skilled-bot/a.txt', 'hello');
      const ran = await provider.exec(created.id, 'echo', ['ok'], {
        cwd: '/tmp/skilled-bot/work/repo',
        env: { PATH: '/usr/bin' },
        input: 'prompt text',
        timeoutMs: 5_000,
      });
      expect(ran).toEqual({ exitCode: 0, stdout: 'ok\n', stderr: '' });
      expect(Buffer.from(await provider.download(created.id, '/tmp/skilled-bot/out.txt')).toString('utf8')).toBe('downloaded');
      await provider.destroy(created.id);

      expect(api.requests.map((request) => ({ method: request.method, path: request.path, body: request.body }))).toEqual([
        {
          method: 'POST',
          path: '/sandboxes',
          body: { snapshot: 'snap-x', labels: { 'skilled-bot-run': 'run-day-1' }, autoStopInterval: 2 },
        },
        {
          method: 'POST',
          path: '/sandboxes/daytona-sandbox-1/files',
          body: { path: '/tmp/skilled-bot/a.txt', contentBase64: Buffer.from('hello').toString('base64') },
        },
        {
          method: 'POST',
          path: '/sandboxes/daytona-sandbox-1/process/execute',
          body: {
            command: 'echo',
            args: ['ok'],
            cwd: '/tmp/skilled-bot/work/repo',
            env: { PATH: '/usr/bin' },
            input: 'prompt text',
            timeoutMs: 5_000,
          },
        },
        { method: 'GET', path: '/sandboxes/daytona-sandbox-1/files?path=%2Ftmp%2Fskilled-bot%2Fout.txt', body: null },
        { method: 'DELETE', path: '/sandboxes/daytona-sandbox-1', body: null },
      ]);
      for (const request of api.requests) expect(request.headers.authorization).toBe(`Bearer ${vaultKey}`);
    } finally {
      await api.close();
    }
  });

  it('reads the key from the vault only and refuses before any request when it is missing', async () => {
    const api = await loopbackApi((request) => {
      if (request.method === 'POST' && pathnameOf(request.path) === '/sandboxes') return { status: 201, body: { id: 'daytona-default' } };
      return { status: 404, body: { error: 'unexpected' } };
    });
    try {
      const stateRoot = tempDir('sandbox-daytona-missing-');
      const provider = createDaytonaProvider({
        stateRoot,
        identity: IDENTITY,
        config: { provider: 'daytona', apiBase: api.baseUrl },
        env: { DAYTONA_API_KEY: 'env daytona marker ignored' },
      });
      await expect(provider.create({ runId: 'run-day-2', timeoutMs: 10_000 })).rejects.toThrow(/sandbox-key-missing/);
      expect(api.requests).toEqual([]);

      storeApiKey(stateRoot, 'daytona-api-key', 'default vault daytona marker 6a9f');
      const created = await provider.create({ runId: 'run-day-3', timeoutMs: 10_000 });
      expect(created.id).toBe('daytona-default');
    } finally {
      await api.close();
    }
  });
});

describe('adapter deadlines and abort handling', () => {
  it('maps an aborted or timed-out exec to result flags instead of rejecting', async () => {
    for (const name of ['e2b', 'daytona'] as const) {
      const stateRoot = tempDir(`sandbox-${name}-abort-`);
      storeApiKey(stateRoot, 'vendor-key', `vault ${name} abort key`);
      const config: SandboxConfig = { provider: name, apiBase: 'http://127.0.0.1:1', keySecret: 'vendor-key' };
      const fetchImpl: typeof fetch = async (_input, init) =>
        await new Promise<Response>((_, reject) => {
          const fail = (): void => {
            const reason = init?.signal?.reason;
            reject(reason instanceof Error ? reason : Object.assign(new Error('This operation was aborted'), { name: 'AbortError' }));
          };
          if (init?.signal?.aborted === true) fail();
          else init?.signal?.addEventListener('abort', fail, { once: true });
        });
      const provider =
        name === 'e2b'
          ? createE2BProvider({ stateRoot, identity: IDENTITY, config, fetchImpl })
          : createDaytonaProvider({ stateRoot, identity: IDENTITY, config, fetchImpl });

      const controller = new AbortController();
      const aborted = provider.exec('sbx-1', 'codex', [], { signal: controller.signal });
      controller.abort();
      expect(await aborted, `${name} abort`).toMatchObject({ exitCode: null, aborted: true });

      const timedOut = await provider.exec('sbx-1', 'codex', [], { timeoutMs: 30 });
      expect(timedOut, `${name} timeout`).toMatchObject({ exitCode: null, timedOut: true });
    }
  });

  it('bounds upload, download and destroy when the provider never answers', async () => {
    for (const name of ['e2b', 'daytona'] as const) {
      const api = await hangingApi();
      try {
        const stateRoot = tempDir(`sandbox-${name}-hang-`);
        storeApiKey(stateRoot, 'vendor-key', `vault ${name} hang key`);
        const config: SandboxConfig = { provider: name, apiBase: api.baseUrl, keySecret: 'vendor-key' };
        const provider =
          name === 'e2b'
            ? createE2BProvider({ stateRoot, identity: IDENTITY, config, requestTimeoutMs: 60 })
            : createDaytonaProvider({ stateRoot, identity: IDENTITY, config, requestTimeoutMs: 60 });
        const calls: Array<{ label: string; run: () => Promise<unknown> }> = [
          { label: 'upload', run: () => provider.upload('sbx-1', '/tmp/a.txt', 'x') },
          { label: 'download', run: () => provider.download('sbx-1', '/tmp/a.txt') },
          { label: 'destroy', run: () => provider.destroy('sbx-1') },
        ];
        for (const call of calls) {
          await expect(boundedAgainstHang(`${name} ${call.label}`, call.run(), 500)).rejects.toThrow(/sandbox-provider-error/);
        }
      } finally {
        await api.close();
      }
    }
  });
});

describe('the provider factory', () => {
  it('builds the fake provider from the config without a vendor key', async () => {
    const { createSandboxProvider } = await import('../lib/sandbox.js');
    const root = tempDir('sandbox-factory-root-');
    const provider = createSandboxProvider({
      config: { provider: 'fake' },
      stateRoot: tempDir('sandbox-factory-state-'),
      identity: IDENTITY,
      env: { SKILLED_BOTS_FAKE_SANDBOX_ROOT: root },
    });
    const created = await provider.create({ runId: 'run-factory', timeoutMs: 10_000 });
    expect(created.id).toMatch(/^fake-/);
    await provider.destroy(created.id);
  });
});
