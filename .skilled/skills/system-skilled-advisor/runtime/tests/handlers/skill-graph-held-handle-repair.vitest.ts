// ───────────────────────────────────────────────────────────────
// MODULE: Skill Graph Held Handle Repair Tests
// ───────────────────────────────────────────────────────────────
// A daemon keeps the database open for its whole life. When the file is
// damaged, emptied or deleted under that handle, the rebuild and scan commands
// must repair the file on disk, and no status may call a corrupt file healthy.

import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { handleAdvisorRebuild, rebuildAdvisorIndex } from '../../handlers/advisor-rebuild.js';
import { readAdvisorStatus } from '../../handlers/advisor-status.js';
import { handleSkillGraphScan } from '../../handlers/skill-graph/scan.js';
import { handleSkillGraphStatus } from '../../handlers/skill-graph/status.js';
import { runWithCallerContext, type CallerContext } from '../../lib/caller-context.js';
import * as sqliteIntegrity from '../../lib/freshness/sqlite-integrity.js';
import { closeDb, DB_FILENAME, getDb, indexSkillMetadata } from '../../lib/skill-graph/skill-graph-db.js';
import { dependsOn } from '../../lib/skill-graph/skill-graph-queries.js';

vi.mock('../../lib/freshness/sqlite-integrity.js', { spy: true });

type HandlerResponse = { content: Array<{ text: string }> };

const GARBAGE = Buffer.from('corrupt');

const TRUSTED: CallerContext = {
  sessionId: 'held-handle-session',
  transport: 'stdio',
  connectedAt: '2026-04-28T00:00:00.000Z',
  callerPid: 4242,
  trusted: true,
  metadata: { source: 'vitest', trusted: true },
};

function parseData(response: HandlerResponse): Record<string, unknown> {
  return (JSON.parse(response.content[0].text) as { data: Record<string, unknown> }).data;
}

describe('repair while this process holds the database open', () => {
  let workspace: string;
  let skillsRoot: string;
  let dbPath: string;

  function writeSkill(skillId: string, dependencies: string[] = []): void {
    const skillDir = join(skillsRoot, skillId);
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(join(skillDir, 'SKILL.md'), `---\nname: ${skillId}\ndescription: test skill\n---\n`, 'utf8');
    writeFileSync(join(skillDir, 'graph-metadata.json'), JSON.stringify({
      schema_version: 1,
      skill_id: skillId,
      family: 'system',
      category: 'test',
      domains: ['test'],
      intent_signals: [skillId],
      derived: {},
      edges: {
        depends_on: dependencies.map((target) => ({ target, weight: 0.8, context: 'test' })),
      },
    }), 'utf8');
  }

  function idsOnDisk(): string[] {
    const disk = new Database(dbPath, { readonly: true, fileMustExist: true });
    try {
      return disk.prepare('SELECT id FROM skill_nodes ORDER BY id').pluck().all() as string[];
    } finally {
      disk.close();
    }
  }

  function quarantinedFiles(): string[] {
    return readdirSync(dirname(dbPath)).filter((name) => name.endsWith('.corrupt'));
  }

  function expectRepairedOnDisk(): void {
    // Asserted while the handle is still open, so the bytes a second process
    // would read are checked and not what this handle caches.
    expect(sqliteIntegrity.checkSqliteIntegrity(dbPath)).toEqual({ ok: true });
    expect(idsOnDisk()).toEqual(['alpha', 'beta']);
    const status = readAdvisorStatus({ workspaceRoot: workspace, checkArtifactIntegrity: true });
    expect(status).toMatchObject({ freshness: 'live', trustState: { state: 'live' }, indexStaleness: { state: 'fresh' } });
    expect(status.errors).toBeUndefined();
  }

  const damages = {
    corrupt: () => writeFileSync(dbPath, GARBAGE),
    deleted: () => rmSync(dbPath),
    emptied: () => writeFileSync(dbPath, ''),
  };

  const commands: Record<string, () => Promise<Record<string, unknown>>> = {
    advisor_rebuild: async () => parseData(await runWithCallerContext(
      TRUSTED,
      () => handleAdvisorRebuild({ workspaceRoot: workspace }, TRUSTED),
    )),
    'advisor_rebuild with force': async () => parseData(await runWithCallerContext(
      TRUSTED,
      () => handleAdvisorRebuild({ workspaceRoot: workspace, force: true }, TRUSTED),
    )),
    skill_graph_scan: async () => parseData(await runWithCallerContext(TRUSTED, () => handleSkillGraphScan({}, TRUSTED))),
  };

  beforeEach(async () => {
    closeDb();
    workspace = mkdtempSync(join(tmpdir(), 'skill-graph-held-handle-'));
    skillsRoot = join(workspace, '.skilled', 'skills');
    dbPath = join(skillsRoot, 'system-skilled-advisor', 'runtime', 'database', DB_FILENAME);
    vi.stubEnv('SYSTEM_SKILLED_ADVISOR_DB_DIR', dirname(dbPath));
    vi.spyOn(process, 'cwd').mockReturnValue(workspace);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    writeSkill('alpha', ['beta']);
    writeSkill('beta');
    // The first scan opens the handle that every case below keeps open.
    await commands.skill_graph_scan();
    expectRepairedOnDisk();
  });

  afterEach(() => {
    closeDb();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    // A module spy survives restoreAllMocks, so a stubbed verdict is reset here.
    vi.mocked(sqliteIntegrity.checkSqliteIntegrity).mockReset();
    rmSync(workspace, { recursive: true, force: true });
  });

  for (const [commandName, runCommand] of Object.entries(commands)) {
    it(`${commandName} sets a corrupted file aside and rebuilds it on disk`, async () => {
      // Prepares the query statements on the handle that is about to close.
      expect(dependsOn('alpha')).toHaveLength(1);
      damages.corrupt();

      const data = await runCommand();

      expect(quarantinedFiles()).toHaveLength(1);
      expect(readFileSync(join(dirname(dbPath), quarantinedFiles()[0]))).toEqual(GARBAGE);
      if (commandName !== 'skill_graph_scan') {
        expect(data).toMatchObject({ rebuilt: true, freshnessBefore: 'stale', freshnessAfter: 'live' });
      }
      expectRepairedOnDisk();
      expect(dependsOn('alpha').map((relation) => relation.node.id)).toEqual(['beta']);
    });

    it.each(['deleted', 'emptied'] as const)(`${commandName} fills a %s file again on disk`, async (damage) => {
      damages[damage]();

      await runCommand();

      expect(quarantinedFiles()).toEqual([]);
      expectRepairedOnDisk();
    });
  }

  it.each(['corrupt', 'deleted', 'emptied'] as const)('repairs a %s file whose write-ahead log still holds unsaved pages', (damage) => {
    getDb().prepare("INSERT INTO skill_graph_metadata (key, value) VALUES ('unsaved', '1')").run();
    damages[damage]();

    indexSkillMetadata(skillsRoot);
    expect(sqliteIntegrity.checkSqliteIntegrity(dbPath)).toEqual({ ok: true });

    // A closed database has folded its log back into the file, so this reads
    // the main file alone.
    closeDb();
    expect(existsSync(`${dbPath}-wal`)).toBe(false);
    expect(sqliteIntegrity.checkSqliteIntegrity(dbPath)).toEqual({ ok: true });
    expect(idsOnDisk()).toEqual(['alpha', 'beta']);
  });

  it('keeps the open handle when the check fails on a lock instead of corruption', () => {
    const heldHandle = getDb();
    vi.mocked(sqliteIntegrity.checkSqliteIntegrity).mockReturnValue({
      ok: false,
      reason: 'SQLITE_CHECK_FAILED: database is locked',
    });

    indexSkillMetadata(skillsRoot);

    expect(getDb()).toBe(heldHandle);
    expect(quarantinedFiles()).toEqual([]);
  });

  it('keeps the open handle when the database directory cannot be read', () => {
    const heldHandle = getDb();
    chmodSync(dirname(dbPath), 0o000);
    try {
      // One skill folder, because a walk of the root would enter the unreadable directory.
      indexSkillMetadata(join(skillsRoot, 'alpha'));
      expect(heldHandle.open).toBe(true);
    } finally {
      chmodSync(dirname(dbPath), 0o755);
    }
    expect(getDb()).toBe(heldHandle);
  });

  it('repairs an emptied file that a second connection still holds', async () => {
    const secondConnection = new Database(dbPath, { readonly: true, fileMustExist: true });
    try {
      secondConnection.prepare('SELECT count(*) FROM skill_nodes').get();
      damages.emptied();

      await commands.skill_graph_scan();

      expectRepairedOnDisk();
    } finally {
      secondConnection.close();
    }
  });

  it('never reports a live state after a rebuild that left the file corrupt', () => {
    damages.corrupt();

    const result = rebuildAdvisorIndex({ workspaceRoot: workspace }, {
      indexSkills: () => ({
        scannedFiles: 0,
        indexedFiles: 0,
        skippedFiles: 0,
        indexedNodes: 0,
        indexedEdges: 0,
        rejectedEdges: 0,
        deletedNodes: 0,
        warnings: [],
      }),
    });

    expect(result).toMatchObject({ rebuilt: true, freshnessAfter: 'stale' });
  });

  it('skill_graph_status reports the file on disk and not the handle it holds', async () => {
    damages.corrupt();
    expect(parseData(await handleSkillGraphStatus())).toMatchObject({ dbStatus: 'corrupt', requiredAction: 'advisor_rebuild' });
    expect(readFileSync(dbPath)).toEqual(GARBAGE);

    damages.deleted();
    expect(parseData(await handleSkillGraphStatus())).toMatchObject({ dbStatus: 'absent', requiredAction: 'advisor_rebuild' });
    expect(existsSync(dbPath)).toBe(false);

    await commands.advisor_rebuild();
    expect(parseData(await handleSkillGraphStatus())).toMatchObject({ dbStatus: 'ready', totalSkills: 2 });
  });
});
