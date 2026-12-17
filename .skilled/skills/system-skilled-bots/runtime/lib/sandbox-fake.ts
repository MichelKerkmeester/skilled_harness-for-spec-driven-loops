// ───────────────────────────────────────────────────────────────────
// MODULE: Local Fake Sandbox Provider
// ───────────────────────────────────────────────────────────────────
//
// A provider that runs a sandbox as a fresh temporary directory and a
// child process, so the whole sandboxed dispatch path is proven locally
// with no vendor account, network call or spend. Paths inside the sandbox
// live under one virtual root, which this provider maps onto the fresh
// directory; the directory is removed on destroy and nothing from the
// host's environment is passed to a child unless the caller names it.

import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';

import type { SandboxCreateRequest, SandboxCreated, SandboxExecOptions, SandboxExecResult, SandboxProvider } from './sandbox.js';

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS & TYPES
// ───────────────────────────────────────────────────────────────────

/** The virtual path a sandbox run sees for its own root. */
export const SANDBOX_VIRTUAL_ROOT = '/tmp/skilled-bot';

/** The most output one fake command keeps, so a hung verbose child cannot exhaust memory. */
const OUTPUT_CAP_BYTES = 1024 * 1024;

/** Options for the local fake provider. */
export interface FakeSandboxProviderOptions {
  /** The directory the fresh sandbox folders are made under; defaults to the OS temp folder. */
  root?: string;
}

/** The fake provider, with the folder lookup tests need to inspect a sandbox before it is destroyed. */
export interface FakeSandboxProvider extends SandboxProvider {
  readonly root: string;
  /** The host directory a live sandbox holds, or null once it is gone. */
  dirOf(id: string): string | null;
}

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

function outside(path: string): Error {
  return new Error(`path ${path} is outside the sandbox root`);
}

function resolveInside(root: string, path: string): string {
  const normalized = path.replace(/\\/g, '/');
  let relative: string;
  if (normalized === SANDBOX_VIRTUAL_ROOT) relative = '';
  else if (normalized.startsWith(`${SANDBOX_VIRTUAL_ROOT}/`)) relative = normalized.slice(SANDBOX_VIRTUAL_ROOT.length + 1);
  else if (normalized.startsWith('/')) throw outside(path);
  else relative = normalized;
  const rootResolved = resolve(root);
  const resolved = resolve(rootResolved, relative);
  if (resolved !== rootResolved && !resolved.startsWith(`${rootResolved}${sep}`)) throw outside(path);
  return resolved;
}

function mapValue(root: string, value: string): string {
  if (value === SANDBOX_VIRTUAL_ROOT || value.startsWith(`${SANDBOX_VIRTUAL_ROOT}/`)) return resolveInside(root, value);
  return value;
}

function mapEnv(root: string, env: Record<string, string> | undefined): Record<string, string> {
  const mapped: Record<string, string> = {};
  for (const [key, value] of Object.entries(env ?? {})) mapped[key] = mapValue(root, value);
  return mapped;
}

function mapArgs(root: string, args: readonly string[]): string[] {
  return args.map((arg) => (arg === SANDBOX_VIRTUAL_ROOT || arg.startsWith(`${SANDBOX_VIRTUAL_ROOT}/`) ? resolveInside(root, arg) : arg));
}

function killGroup(child: ReturnType<typeof spawn>): void {
  const pid = child.pid;
  if (pid !== undefined && process.platform !== 'win32') {
    try {
      process.kill(-pid, 'SIGKILL');
      return;
    } catch {
      // The group is already gone; fall through to the child itself.
    }
  }
  try {
    child.kill('SIGKILL');
  } catch {
    // The child already ended.
  }
}

// ───────────────────────────────────────────────────────────────────
// 3. PROVIDER
// ───────────────────────────────────────────────────────────────────

/**
 * Build a local fake sandbox provider rooted at `options.root`.
 *
 * @returns The provider plus the folder lookup tests use to inspect a live sandbox.
 */
export function createFakeSandboxProvider(options: FakeSandboxProviderOptions = {}): FakeSandboxProvider {
  const root = resolve(options.root ?? `${process.env.TMPDIR ?? '/tmp'}/skilled-bot-sandboxes`);
  const sandboxes = new Map<string, string>();

  return {
    name: 'fake',
    root,

    async create(_request: SandboxCreateRequest): Promise<SandboxCreated> {
      const id = `fake-${randomBytes(8).toString('hex')}`;
      const dir = resolve(root, id);
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      sandboxes.set(id, dir);
      return { id };
    },

    async upload(id: string, path: string, content: string | Uint8Array): Promise<void> {
      const dir = sandboxes.get(id);
      if (dir === undefined) throw new Error(`sandbox ${id} is not running`);
      const target = resolveInside(dir, path);
      mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
      writeFileSync(target, content);
    },

    async download(id: string, path: string): Promise<Uint8Array> {
      const dir = sandboxes.get(id);
      if (dir === undefined) throw new Error(`sandbox ${id} is not running`);
      return readFileSync(resolveInside(dir, path));
    },

    async exec(id: string, command: string, args: readonly string[] = [], execOptions: SandboxExecOptions = {}): Promise<SandboxExecResult> {
      const dir = sandboxes.get(id);
      if (dir === undefined) throw new Error(`sandbox ${id} is not running`);
      const cwd = execOptions.cwd === undefined ? dir : resolveInside(dir, execOptions.cwd);
      const env = mapEnv(dir, execOptions.env);
      const signal = execOptions.signal;
      if (signal?.aborted === true) return { exitCode: null, stdout: '', stderr: '', aborted: true };
      return await new Promise<SandboxExecResult>((resolveRun) => {
        let stdout = '';
        let stderr = '';
        let settled = false;
        let timedOut = false;
        let aborted = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let child: ReturnType<typeof spawn>;
        const finish = (result: SandboxExecResult): void => {
          if (settled) return;
          settled = true;
          if (timer !== undefined) clearTimeout(timer);
          signal?.removeEventListener('abort', onAbort);
          resolveRun(result);
        };
        const onAbort = (): void => {
          aborted = true;
          killGroup(child);
        };
        try {
          child = spawn(mapValue(dir, command), mapArgs(dir, args), {
            cwd,
            env,
            stdio: ['pipe', 'pipe', 'pipe'],
            detached: true,
          });
        } catch (error: unknown) {
          finish({ exitCode: 127, stdout: '', stderr: error instanceof Error ? error.message : String(error), aborted: false });
          return;
        }
        child.on('error', (error: Error) => {
          finish({ exitCode: 127, stdout, stderr: `${stderr}${error.message}`, ...(timedOut ? { timedOut: true } : {}), ...(aborted ? { aborted: true } : {}) });
        });
        child.stdout?.on('data', (chunk: Buffer) => {
          const text = chunk.toString('utf8');
          if (stdout.length < OUTPUT_CAP_BYTES) stdout += text;
          execOptions.onStdout?.(text);
        });
        child.stderr?.on('data', (chunk: Buffer) => {
          const text = chunk.toString('utf8');
          if (stderr.length < OUTPUT_CAP_BYTES) stderr += text;
          execOptions.onStderr?.(text);
        });
        child.stdin?.on('error', () => {});
        if (execOptions.input !== undefined) child.stdin?.write(execOptions.input);
        child.stdin?.end();
        child.on('close', (code: number | null, closeSignal: NodeJS.Signals | null) => {
          finish({
            exitCode: timedOut || aborted ? null : (code ?? (closeSignal === null ? 1 : 128)),
            stdout,
            stderr,
            ...(timedOut ? { timedOut: true } : {}),
            ...(aborted ? { aborted: true } : {}),
          });
        });
        if (signal !== undefined) {
          if (signal.aborted) onAbort();
          else signal.addEventListener('abort', onAbort, { once: true });
        }
        if (execOptions.timeoutMs !== undefined && execOptions.timeoutMs > 0) {
          timer = setTimeout(() => {
            timedOut = true;
            killGroup(child);
          }, execOptions.timeoutMs);
          timer.unref?.();
        }
        execOptions.onSpawn?.(child.pid as number);
      });
    },

    async destroy(id: string): Promise<void> {
      const dir = sandboxes.get(id);
      if (dir === undefined) return;
      rmSync(dir, { recursive: true, force: true });
      sandboxes.delete(id);
    },

    dirOf(id: string): string | null {
      return sandboxes.get(id) ?? null;
    },
  };
}
