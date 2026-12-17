// ───────────────────────────────────────────────────────────────────
// MODULE: E2B Sandbox Adapter
// ───────────────────────────────────────────────────────────────────
//
// A thin request mapper for the E2B REST surface: create a sandbox, upload
// and download files, run a command and destroy the sandbox. The API key is
// read from the vault on each call and sent only in the X-API-Key header;
// no environment variable can stand in for the vault. The base URL is the
// public API unless a caller points it at a loopback fake for a test.

import { resolveSecret } from './secrets.js';

import type { SandboxConfig, Result } from './repo-config.js';
import type { SandboxProvider } from './sandbox.js';

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS & TYPES
// ───────────────────────────────────────────────────────────────────

/** The public E2B REST API root. */
export const DEFAULT_E2B_API_BASE = 'https://api.e2b.dev';

/** The vault secret E2B keys are stored under unless the config names another. */
export const DEFAULT_E2B_KEY_SECRET = 'e2b-api-key';

export interface E2BProviderInput {
  stateRoot: string;
  identity: string | null;
  config: SandboxConfig;
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
}

interface JsonAnswer {
  status: number;
  body: unknown;
}

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

function apiKey(input: E2BProviderInput): string {
  const name = input.config.keySecret ?? DEFAULT_E2B_KEY_SECRET;
  if (input.identity === null) throw new Error(`sandbox-key-missing: no repository identity resolves the vault secret ${name}`);
  const stored: Result<string> = resolveSecret(input.stateRoot, input.identity, name, { env: input.env });
  if (!stored.ok) throw new Error(`sandbox-key-missing: vault secret ${name} (${stored.reason})`);
  return stored.value;
}

function signalFor(options: { signal?: AbortSignal; timeoutMs?: number } | undefined): AbortSignal | undefined {
  const signals: AbortSignal[] = [];
  if (options?.signal !== undefined) signals.push(options.signal);
  if (options?.timeoutMs !== undefined && options.timeoutMs > 0) signals.push(AbortSignal.timeout(Math.max(1, options.timeoutMs)));
  if (signals.length === 0) return undefined;
  if (signals.length === 1) return signals[0] as AbortSignal;
  return AbortSignal.any(signals);
}

async function sendRequest(
  input: E2BProviderInput,
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<JsonAnswer> {
  const key = apiKey(input);
  const base = (input.config.apiBase ?? DEFAULT_E2B_API_BASE).replace(/\/+$/, '');
  const fetchImpl = input.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(`${base}${path}`, {
      method,
      headers: {
        'X-API-Key': key,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(signal !== undefined ? { signal } : {}),
    });
  } catch (error: unknown) {
    throw new Error(`sandbox-provider-error: ${error instanceof Error ? error.message : String(error)}`);
  }
  const text = await response.text();
  let parsed: unknown = null;
  if (text !== '') {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`sandbox-provider-error: E2B ${method} ${path} answered HTTP ${response.status}`);
  }
  return { status: response.status, body: parsed };
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

// ───────────────────────────────────────────────────────────────────
// 3. PROVIDER
// ───────────────────────────────────────────────────────────────────

/**
 * Build the E2B adapter. Every call re-reads its API key from the vault.
 *
 * @returns The provider interface over E2B's recorded request shapes.
 */
export function createE2BProvider(input: E2BProviderInput): SandboxProvider {
  return {
    name: 'e2b',

    async create(request) {
      const seconds = Math.max(1, Math.ceil((request.timeoutMs ?? 300_000) / 1000));
      const answer = await sendRequest(
        input,
        'POST',
        '/sandboxes',
        { templateID: request.image ?? input.config.template ?? 'base', timeout: seconds },
        request.signal,
      );
      const body = asRecord(answer.body);
      if (typeof body.sandboxID !== 'string' || body.sandboxID === '') {
        throw new Error('sandbox-provider-error: E2B create response carries no sandboxID');
      }
      return { id: body.sandboxID };
    },

    async upload(id, path, content) {
      const bytes = typeof content === 'string' ? Buffer.from(content, 'utf8') : Buffer.from(content);
      await sendRequest(input, 'POST', `/sandboxes/${encodeURIComponent(id)}/files`, {
        path,
        contentBase64: bytes.toString('base64'),
      });
    },

    async exec(id, command, args = [], options = {}) {
      const body: Record<string, unknown> = { cmd: command, args: [...args] };
      if (options.cwd !== undefined) body.cwd = options.cwd;
      if (options.env !== undefined) body.env = options.env;
      if (options.input !== undefined) body.input = options.input;
      if (options.timeoutMs !== undefined) body.timeoutMs = options.timeoutMs;
      const answer = await sendRequest(
        input,
        'POST',
        `/sandboxes/${encodeURIComponent(id)}/commands`,
        body,
        signalFor(options),
      );
      const result = asRecord(answer.body);
      const exitCode = typeof result.exitCode === 'number' ? result.exitCode : result.exitCode === null ? null : 1;
      const mapped: { exitCode: number | null; stdout: string; stderr: string; timedOut?: boolean } = {
        exitCode,
        stdout: typeof result.stdout === 'string' ? result.stdout : '',
        stderr: typeof result.stderr === 'string' ? result.stderr : '',
      };
      if (result.timedOut === true) mapped.timedOut = true;
      return mapped;
    },

    async download(id, path) {
      const answer = await sendRequest(
        input,
        'GET',
        `/sandboxes/${encodeURIComponent(id)}/files?path=${encodeURIComponent(path)}`,
      );
      const body = asRecord(answer.body);
      if (typeof body.contentBase64 !== 'string') throw new Error('sandbox-provider-error: E2B download response carries no contentBase64');
      return Buffer.from(body.contentBase64, 'base64');
    },

    async destroy(id) {
      await sendRequest(input, 'DELETE', `/sandboxes/${encodeURIComponent(id)}`);
    },
  };
}
