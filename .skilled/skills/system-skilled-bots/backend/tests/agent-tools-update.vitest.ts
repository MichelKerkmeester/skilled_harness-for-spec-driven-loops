// ───────────────────────────────────────────────────────────────────
// MODULE: Agent Tools Update Tests
// ───────────────────────────────────────────────────────────────────
//
// Runs docker/update-agent-tools.cjs against a local release page with
// small stand-in programs. No case uses the network or a real tool.

import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { cleanupTemp, tempDir } from './support.js';

const { updateAll } = createRequire(import.meta.url)('../../docker/update-agent-tools.cjs') as {
  updateAll: (options: { home: string; env: NodeJS.ProcessEnv; api: string; arch: string; names?: string[]; log: (line: string) => void }) => Promise<number>;
};

const ASSETS: Record<string, { repo: string; asset: string; binary: string }> = {
  claude: { repo: 'anthropics/claude-code', asset: 'claude-linux-x64.tar.gz', binary: 'claude' },
  codex: { repo: 'openai/codex', asset: 'codex-package-x86_64-unknown-linux-musl.tar.gz', binary: 'bin/codex' },
  opencode: { repo: 'anomalyco/opencode', asset: 'opencode-linux-x64.tar.gz', binary: 'opencode' },
};
const PI_BOLT = 'opensec-git/Pi-Bolt';
const PI_ASSETS: Record<string, { asset: string; binary: string }> = {
  x64: { asset: 'pi-bolt-linux-x64.tar.gz', binary: 'pi-bolt-linux-x64/pi-start' },
  arm64: { asset: 'pi-bolt-linux-arm64.tar.gz', binary: 'pi-bolt-linux-arm64/pi-start' },
};

let server: Server | null = null;
afterEach(async () => {
  await new Promise<void>((done) => { if (server === null) done(); else server.close(() => done()); });
  server = null;
  cleanupTemp();
});

function program(file: string, version: string): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `#!/bin/sh\necho "tool ${version}"\n`);
  chmodSync(file, 0o755);
}

interface World {
  home: string;
  lines: string[];
  release: (tool: string, version: string, change?: { answers?: string; digest?: string; arch?: string }) => void;
  update: (names?: string[], arch?: string) => Promise<number>;
}

async function toolWorld(): Promise<World> {
  const base = tempDir('agent-tools-');
  const home = join(base, 'home');
  const image = join(base, 'image');
  mkdirSync(home);
  for (const name of Object.keys(ASSETS)) program(join(image, name), '1.0.0');
  program(join(image, 'pi'), '1.0.0');
  const pages = new Map<string, unknown>();
  const files = new Map<string, Buffer>();
  const published = new Map<string, Array<{ name: string; browser_download_url: string; digest: string }>>();
  server = createServer((request, response) => {
    const file = files.get(request.url ?? '');
    const page = pages.get(request.url ?? '');
    if (file !== undefined) response.end(file);
    else if (page !== undefined) response.end(JSON.stringify(page));
    else { response.statusCode = 404; response.end(); }
  });
  await new Promise<void>((done) => { server?.listen(0, '127.0.0.1', () => done()); });
  const api = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const publish = (repo: string, tag: string, name: string, content: Buffer, digest?: string): void => {
    files.set(`/${name}`, content);
    // One release per repo, so a new file joins the assets already there.
    // The Pi-Bolt release then carries its installer and a release file together.
    const assets = [
      ...(published.get(repo) ?? []).filter((entry) => entry.name !== name),
      { name, browser_download_url: `${api}/${name}`, digest: digest ?? `sha256:${createHash('sha256').update(content).digest('hex')}` },
    ];
    published.set(repo, assets);
    if (repo !== PI_BOLT) {
      pages.set(`/repos/${repo}/releases/latest`, { tag_name: tag, assets });
      return;
    }
    // Pi-Bolt shares its page with phone apps. None of the others may be taken,
    // although each stands before the right one and most have a higher version.
    pages.set(`/repos/${repo}/releases?per_page=100`, [
      { tag_name: 'android-v9.0.0', assets: [] },
      { tag_name: 'pi-bolt-v8.0.0', draft: true, assets: [] },
      { tag_name: 'pi-bolt-v7.0.0', prerelease: true, assets: [] },
      { tag_name: 'pi-bolt-v0.9.0', assets: [] },
      { tag_name: tag, draft: false, prerelease: false, assets },
    ]);
  };
  const installer = '#!/bin/sh\nmkdir -p "$HOME/.local/bin"\nprintf \'#!/bin/sh\\necho "Pi-Bolt %s"\\n\' "${PIBOLT_VERSION#pi-bolt-v}" > "$HOME/.local/bin/pi-bolt"\nchmod 755 "$HOME/.local/bin/pi-bolt"\n';
  publish(PI_BOLT, 'pi-bolt-v1.0.0', 'install.sh', Buffer.from(installer));
  const world: World = {
    home,
    lines: [],
    release: (tool, version, change = {}) => {
      let repo: string;
      let binary: string;
      let asset: string;
      let tag: string;
      if (tool === 'pi') {
        const known = PI_ASSETS[change.arch ?? 'x64'];
        if (known === undefined) throw new Error(`unknown arch ${change.arch ?? 'x64'}`);
        repo = PI_BOLT;
        binary = known.binary;
        asset = known.asset;
        tag = `pi-bolt-v${version}`;
      } else {
        const known = ASSETS[tool];
        if (known === undefined) throw new Error(`unknown tool ${tool}`);
        repo = known.repo;
        binary = known.binary;
        asset = known.asset;
        tag = `v${version}`;
      }
      const folder = join(base, `pack-${tool}-${change.arch ?? 'x64'}`);
      rmSync(folder, { recursive: true, force: true });
      program(join(folder, binary), change.answers ?? version);
      const packed = spawnSync('tar', ['-czf', '-', '-C', folder, '.'], { maxBuffer: 1024 * 1024 });
      publish(repo, tag, asset, packed.stdout, change.digest);
    },
    update: (names, arch) => {
      world.lines = [];
      return updateAll({
        home,
        env: { PATH: `${join(home, '.local', 'bin')}:${image}:${process.env.PATH ?? ''}`, HOME: home },
        api,
        arch: arch ?? 'x64',
        ...(names === undefined ? {} : { names }),
        log: (line) => world.lines.push(line),
      });
    },
  };
  for (const name of Object.keys(ASSETS)) world.release(name, '1.0.0');
  return world;
}

const linkOf = (world: World, tool: string): string => join(world.home, '.local', 'bin', tool);

describe('the daily update of the agent tools', () => {
  it('leaves the tools of the image alone while they are the newest', async () => {
    const world = await toolWorld();
    expect(await world.update(), world.lines.join('\n')).toBe(0);
    expect(world.lines).toContain('agent-tools: codex 1.0.0 is the newest');
    expect(world.lines).toContain('agent-tools: pi-bolt moved from none to 1.0.0');
    expect(existsSync(linkOf(world, 'codex'))).toBe(false);
  });

  it('installs a newer release beside the running one and keeps what was replaced lately', async () => {
    const world = await toolWorld();
    const root = join(world.home, '.local', 'share', 'agent-tools', 'codex');
    const threeDaysAgo = new Date(Date.now() - 3 * 86_400_000);
    for (const version of ['1.2.0', '1.10.0', '2.0.0']) {
      world.release('codex', version);
      expect(await world.update(), world.lines.join('\n')).toBe(0);
      expect(realpathSync(linkOf(world, 'codex'))).toContain(`/codex/${version}/bin/codex`);
    }
    expect(world.lines).toContain('agent-tools: codex moved from 1.10.0 to 2.0.0');
    // A bot in another container can still run 1.2.0, although two newer ones came within the hour.
    expect(readdirSync(root).sort()).toEqual(['1.10.0', '1.2.0', '2.0.0']);
    utimesSync(join(root, '1.2.0'), threeDaysAgo, threeDaysAgo);
    world.release('codex', '2.1.0');
    expect(await world.update()).toBe(0);
    expect(readdirSync(root).sort()).toEqual(['1.10.0', '2.0.0', '2.1.0']);
  });

  it('leaves a release that stands there and the download of another updater alone', async () => {
    const world = await toolWorld();
    const root = join(world.home, '.local', 'share', 'agent-tools', 'codex');
    world.release('codex', '2.0.0');
    expect(await world.update(['codex'])).toBe(0);
    const program = join(root, '2.0.0', 'bin', 'codex');
    const before = statSync(program).ino;
    const twoHoursAgo = new Date(Date.now() - 2 * 3_600_000);
    mkdirSync(join(root, '.new-running'));
    mkdirSync(join(root, '.new-cut'));
    utimesSync(join(root, '.new-cut'), twoHoursAgo, twoHoursAgo);
    // The way back to the fixed versions removes the links only.
    rmSync(linkOf(world, 'codex'));
    expect(await world.update(['codex'])).toBe(0);
    expect(realpathSync(linkOf(world, 'codex'))).toBe(realpathSync(program));
    expect(statSync(program).ino).toBe(before);
    expect(readdirSync(root).sort()).toEqual(['.new-running', '2.0.0']);
  });

  it('updates only the named tools and refuses an unknown name', async () => {
    const world = await toolWorld();
    world.release('claude', '2.0.0');
    world.release('codex', '2.0.0');
    expect(await world.update(['codex'])).toBe(0);
    expect(world.lines).toEqual(['agent-tools: codex moved from 1.0.0 to 2.0.0']);
    expect(await world.update(['codex', 'vim'])).toBe(2);
    expect(world.lines.join('\n')).toContain('no tool is named vim');
  });

  it('puts the build of Pi-Bolt back when its own update leaves an older one, and still points a dangling pi at it', async () => {
    const world = await toolWorld();
    const file = linkOf(world, 'pi-bolt');
    const state = join(world.home, 'build');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(state, '2.0.0');
    writeFileSync(file, `#!/bin/sh
case "$*" in
  *--self) echo 1.0.0 > '${state}' ;;
  *--rollback) echo 2.0.0 > '${state}' ;;
  *) echo "9.9.9 (Pi-Bolt $(cat '${state}'), linux-x64, JIT off)" ;;
esac
`);
    chmodSync(file, 0o755);
    symlinkSync(join(world.home, 'gone'), linkOf(world, 'pi'));
    expect(await world.update()).toBe(1);
    expect(world.lines.join('\n')).toContain('the older version 1.0.0');
    expect(readFileSync(state, 'utf8').trim()).toBe('2.0.0');
    expect(realpathSync(linkOf(world, 'pi'))).toBe(realpathSync(file));
  });

  it('takes the highest Pi-Bolt release between those of the phone apps and keeps the release it replaces', async () => {
    const world = await toolWorld();
    const root = join(world.home, '.local', 'share', 'agent-tools', 'pi');
    world.release('pi', '2.0.0');
    expect(await world.update(['pi']), world.lines.join('\n')).toBe(0);
    world.release('pi', '3.0.0');
    expect(await world.update(['pi']), world.lines.join('\n')).toBe(0);
    expect(world.lines).toContain('agent-tools: pi moved from 2.0.0 to 3.0.0');
    expect(realpathSync(linkOf(world, 'pi'))).toContain('/pi/3.0.0/pi-bolt-linux-x64/pi-start');
    expect(readdirSync(root).sort()).toEqual(['2.0.0', '3.0.0']);
  });

  it('uses the arm64 program path of pi with arch arm64', async () => {
    const world = await toolWorld();
    world.release('pi', '2.0.0', { arch: 'arm64' });
    expect(await world.update(['pi'], 'arm64'), world.lines.join('\n')).toBe(0);
    expect(realpathSync(linkOf(world, 'pi'))).toContain('/pi/2.0.0/pi-bolt-linux-arm64/pi-start');
  });

  it('leaves agent-tools/pi absent without names and points pi at pi-bolt', async () => {
    const world = await toolWorld();
    world.release('pi', '2.0.0');
    expect(await world.update(), world.lines.join('\n')).toBe(0);
    expect(existsSync(join(world.home, '.local', 'share', 'agent-tools', 'pi'))).toBe(false);
    expect(realpathSync(linkOf(world, 'pi'))).toBe(realpathSync(linkOf(world, 'pi-bolt')));
  });

  it('moves a real file named pi aside and says so', async () => {
    const world = await toolWorld();
    const file = linkOf(world, 'pi');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, 'mine\n');
    expect(await world.update(), world.lines.join('\n')).toBe(0);
    expect(realpathSync(file)).toBe(realpathSync(linkOf(world, 'pi-bolt')));
    const aside = readdirSync(dirname(file)).filter((name) => name.startsWith('pi.before-pi-bolt-'));
    expect(aside).toHaveLength(1);
    expect(readFileSync(join(dirname(file), String(aside[0])), 'utf8')).toBe('mine\n');
    expect(world.lines.filter((line) => line.includes('was moved to'))).toHaveLength(1);
  });

  it.each([
    { fault: 'a wrong checksum', change: { digest: `sha256:${'0'.repeat(64)}` }, words: 'does not match its checksum' },
    { fault: 'a program of another version', change: { answers: '9.9.9' }, words: 'does not answer with version 3.0.0' },
  ])('keeps the old version on $fault and still updates the others', async ({ change, words }) => {
    const world = await toolWorld();
    world.release('claude', '2.0.0');
    expect(await world.update()).toBe(0);
    world.release('claude', '3.0.0', change);
    world.release('opencode', '2.0.0');
    expect(await world.update()).toBe(1);
    expect(world.lines.join('\n')).toContain(words);
    expect(readFileSync(realpathSync(linkOf(world, 'claude')), 'utf8')).toContain('2.0.0');
    expect(readFileSync(realpathSync(linkOf(world, 'opencode')), 'utf8')).toContain('2.0.0');
    expect(readdirSync(join(world.home, '.local', 'share', 'agent-tools', 'claude'))).toEqual(['2.0.0']);
  });
});
