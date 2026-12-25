// ───────────────────────────────────────────────────────────────────
// MODULE: Upgrade Legacy Spec Folders — core C
// ───────────────────────────────────────────────────────────────────

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { PACKET, DIRTY_PACKET, sandbox, runUpgrade, manifest, upgradeManifestPath, resetSandbox, commitChanges, writeLegacyPacket, prepareDirtyManifest, setupSandbox, teardownSandbox } from './helpers/upgrade-legacy-harness';

beforeAll(setupSandbox, 180_000);
afterAll(teardownSandbox, 180_000);

describe('upgrade-legacy', () => {
  afterEach(resetSandbox, 180_000);

  it('dirty-tree-writes-manifest', () => {
    writeLegacyPacket();
    const manifestFile = upgradeManifestPath();
    fs.rmSync(manifestFile, { force: true });
    commitChanges('committed legacy packet', [PACKET]);
    const cleanStatus = execFileSync('git', ['-c', 'core.fsmonitor=false', 'status', '--porcelain', '--untracked-files=all'], {
      cwd: sandbox,
      encoding: 'utf8',
    });
    expect(cleanStatus).toBe('');

    expect(fs.existsSync(manifestFile)).toBe(false);
    const cleanApply = runUpgrade(['--apply', '--roots', 'specs/system-spec-kit/001-legacy-packet']);
    expect(cleanApply.status, cleanApply.stdout + cleanApply.stderr).toBe(0);
    expect(fs.existsSync(manifestFile)).toBe(false);

    writeLegacyPacket(DIRTY_PACKET);
    commitChanges('committed second legacy packet', [DIRTY_PACKET]);
    const dirtySpec = path.join(sandbox, DIRTY_PACKET, 'spec.md');
    const dirtyPlan = path.join(sandbox, DIRTY_PACKET, 'plan.md');
    fs.appendFileSync(dirtySpec, '\nUncommitted legacy edit.\n');
    fs.appendFileSync(dirtyPlan, '\nUncommitted plan edit.\n');
    const originalSpec = fs.readFileSync(dirtySpec);
    const originalPlan = fs.readFileSync(dirtyPlan);
    const dirtyApply = runUpgrade(['--apply', '--roots', 'specs/system-spec-kit']);
    expect(dirtyApply.status, dirtyApply.stdout + dirtyApply.stderr).toBe(0);
    expect(fs.readFileSync(dirtySpec)).not.toEqual(originalSpec);
    expect(fs.readFileSync(dirtyPlan)).not.toEqual(originalPlan);
    expect(fs.existsSync(manifestFile), dirtyApply.stdout + dirtyApply.stderr).toBe(true);

    const body = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
    expect(body.schema).toBe(1);
    expect(body.headSha).toBe(execFileSync('git', ['-C', sandbox, 'rev-parse', '--verify', 'HEAD'], { encoding: 'utf8' }).trim());
    expect(Number.isNaN(Date.parse(body.recordedAt))).toBe(false);
    expect(body.baselineMap[DIRTY_PACKET]).toBeNull();
    expect(body.recordedBaselineMap[DIRTY_PACKET].length).toBeGreaterThan(0);
    expect(body.beforeImages).toEqual(expect.arrayContaining([
      expect.objectContaining({
        path: `${DIRTY_PACKET}/spec.md`,
        beforeImage: expect.objectContaining({
          kind: 'file-bytes',
          sha256: expect.stringMatching(/^[0-9a-f]{64}$/u),
        }),
      }),
    ]));
    const readBeforeImage = (relative: string) => {
      const image = body.beforeImages.find((entry: { path: string }) => entry.path === relative);
      return fs.readFileSync(path.join(path.dirname(manifestFile), image.beforeImage.sidecar));
    };
    expect(readBeforeImage(`${DIRTY_PACKET}/spec.md`)).toEqual(originalSpec);
    expect(readBeforeImage(`${DIRTY_PACKET}/plan.md`)).toEqual(originalPlan);
  }, 180_000);

  it('manifest-before-image-restores', () => {
    prepareDirtyManifest();
    const body = JSON.parse(fs.readFileSync(upgradeManifestPath(), 'utf8'));
    const relative = `${DIRTY_PACKET}/spec.md`;
    const image = body.beforeImages.find((entry: { path: string }) => entry.path === relative);
    expect(image, JSON.stringify(body.beforeImages)).toBeDefined();
    expect(image.beforeImage.kind).toBe('file-bytes');

    const file = path.join(sandbox, relative);
    const current = fs.readFileSync(file);
    const restored = fs.readFileSync(path.join(path.dirname(upgradeManifestPath()), image.beforeImage.sidecar));
    expect(crypto.createHash('sha256').update(restored).digest('hex')).toBe(image.beforeImage.sha256);
    expect(current).not.toEqual(restored);
    try {
      fs.writeFileSync(file, restored);
      expect(fs.readFileSync(file)).toEqual(restored);
    } finally {
      fs.writeFileSync(file, current);
    }
  }, 180_000);

  it('keeps before-image bytes out of the manifest in sidecar files', () => {
    const folder = 'specs/bulk-dirty/001-packet';
    writeLegacyPacket(folder);
    const payloads = 24;
    for (let index = 0; index < payloads; index += 1) {
      fs.writeFileSync(
        path.join(sandbox, folder, `payload-${index}.bin`),
        Buffer.alloc(1024 * 1024, index % 251),
      );
    }
    commitChanges('committed bulk packet', [folder]);
    const originals = new Map<string, Buffer>();
    for (let index = 0; index < payloads; index += 1) {
      const relative = `${folder}/payload-${index}.bin`;
      const file = path.join(sandbox, relative);
      fs.appendFileSync(file, 'dirty\n');
      originals.set(relative, fs.readFileSync(file));
    }

    const result = runUpgrade(['--apply', '--roots', folder]);
    expect(result.status, result.stdout + result.stderr).toBe(0);

    const manifestFile = upgradeManifestPath();
    const body = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
    const fileImages = body.beforeImages.filter(
      (entry: { beforeImage: { kind: string } }) => entry.beforeImage.kind === 'file-bytes',
    );
    expect(fileImages.length).toBe(payloads);
    // One JSON string holding the whole corpus is the shape that breaks a
    // large tree, so the manifest holds paths and hashes while the sidecars
    // hold the bytes.
    expect(fs.statSync(manifestFile).size).toBeLessThan(256 * 1024);
    for (const entry of fileImages) {
      expect(entry.beforeImage.content).toBeUndefined();
      expect(entry.beforeImage.sha256).toMatch(/^[0-9a-f]{64}$/u);
      const sidecar = path.join(path.dirname(manifestFile), entry.beforeImage.sidecar);
      const saved = fs.readFileSync(sidecar);
      expect(crypto.createHash('sha256').update(saved).digest('hex')).toBe(entry.beforeImage.sha256);
      expect(saved).toEqual(originals.get(entry.path));
    }
  }, 180_000);

  // A record that was replaced or removed leaves its sidecars behind, so the
  // next manifest write drops what it does not reference and keeps the rest as
  // a restorable recovery record.
  it('prunes orphan before-image sidecars but keeps the ones the manifest references', () => {
    prepareDirtyManifest();
    const manifestFile = upgradeManifestPath();
    const sidecarDir = path.join(path.dirname(manifestFile), 'upgrade-legacy.before-images');
    expect(fs.readdirSync(sidecarDir).length).toBeGreaterThan(0);
    fs.rmSync(manifestFile, { force: true });
    const orphan = path.join(sidecarDir, `${'f'.repeat(64)}.bin`);
    fs.writeFileSync(orphan, 'orphan bytes\n');

    fs.appendFileSync(path.join(sandbox, DIRTY_PACKET, 'spec.md'), '\nFresh mistake [x](./prune-missing.md).\n');
    const second = runUpgrade(['--apply', '--roots', DIRTY_PACKET]);
    expect(second.status, second.stdout + second.stderr).toBe(0);

    const body = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
    const referenced = new Set<string>();
    for (const entry of body.beforeImages) {
      if (entry.beforeImage.kind === 'file-bytes' && typeof entry.beforeImage.sidecar === 'string') {
        referenced.add(path.basename(entry.beforeImage.sidecar));
      }
    }
    expect(referenced.size).toBeGreaterThan(0);
    const remaining = fs.readdirSync(sidecarDir)
      .filter((name) => fs.lstatSync(path.join(sidecarDir, name)).isFile());
    expect(new Set(remaining)).toEqual(referenced);
    expect(fs.existsSync(orphan)).toBe(false);
  }, 180_000);
});
