// ───────────────────────────────────────────────────────────────────
// MODULE: Session Stop Hook Tests
// ───────────────────────────────────────────────────────────────────

import { execFileSync, spawnSync } from 'node:child_process';
import fs, { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  autoRecordDecisions,
  collectTailSpecFolders,
  composeStopMessage,
  decisionCaptureNudge,
  resolveStopProjectDir,
} from '../hooks/claude/session-stop.js';

describe('Claude session-stop transcript tail', () => {
  let tempDir: string | null = null;

  afterEach(() => {
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
      tempDir = null;
    }
  });

  function writeTail(text: string): string {
    tempDir = mkdtempSync(join(tmpdir(), 'speckit-stop-hook-'));
    const transcriptPath = join(tempDir, 'transcript.jsonl');
    writeFileSync(transcriptPath, text, 'utf-8');
    return transcriptPath;
  }

  it('normalizes every path of one packet to the same folder', () => {
    const transcriptPath = writeTail([
      '.opencode/specs/system-spec-kit/024-compact-code-graph/029-review-remediation/tasks.md',
      'specs/system-spec-kit/024-compact-code-graph/029-review-remediation/checklist.md',
    ].join('\n'));

    const tail = collectTailSpecFolders(transcriptPath, 50 * 1024);

    expect(tail.ioFailed).toBe(false);
    expect([...new Set(tail.folders)]).toEqual([
      'specs/system-spec-kit/024-compact-code-graph/029-review-remediation',
    ]);
  });

  it('stops a path at a JSON newline escape instead of falling back to the parent packet', () => {
    const transcriptPath = writeTail(JSON.stringify({
      type: 'assistant',
      message: { content: [{ type: 'text', text: 'see specs/system-speckit/007-parent/001-child\nnext line' }] },
    }));

    expect(collectTailSpecFolders(transcriptPath, 50 * 1024).folders).toEqual([
      'specs/system-speckit/007-parent/001-child',
    ]);
  });

  it('reads only the requested number of bytes from the end', () => {
    const earlier = 'specs/system-spec-kit/024-compact-code-graph/029-review-remediation';
    const later = 'specs/system-spec-kit/024-compact-code-graph/021-cross-runtime-instruction-parity';
    const transcriptPath = writeTail([
      `${earlier}/tasks.md`,
      'x'.repeat(256),
      `${later}/implementation-summary.md`,
    ].join('\n'));

    expect(collectTailSpecFolders(transcriptPath, 192).folders).toEqual([later]);
    expect(collectTailSpecFolders(transcriptPath, 512).folders).toEqual([earlier, later]);
  });
});

describe('Claude session-stop decision capture nudge', () => {
  const realCorePath = resolve(
    import.meta.dirname,
    '../../../../hooks/decision-capture/lib/capture-core.mjs',
  );
  const coreTargetRelative = join('.skilled', 'hooks', 'decision-capture', 'lib', 'capture-core.mjs');
  let projectDir: string | null = null;

  function makeProjectDirWithCore(): string {
    const root = mkdtempSync(join(tmpdir(), 'speckit-stop-nudge-'));
    const coreTarget = join(root, coreTargetRelative);
    mkdirSync(dirname(coreTarget), { recursive: true });
    fs.copyFileSync(realCorePath, coreTarget);
    return root;
  }

  afterEach(() => {
    if (projectDir) {
      rmSync(projectDir, { recursive: true, force: true });
      projectDir = null;
    }
  });

  it('reports queued answers once, then stays quiet until the pending count rises again', async () => {
    projectDir = makeProjectDirWithCore();
    // The core keeps a queue per project and still reads the shared root-level one,
    // so a seed written to the root folder would pass through the legacy path
    // instead of proving the project folder is the one that gets read.
    const captureCore = (await import(pathToFileURL(realCorePath).href)) as {
      queueDir(projectRoot: string): string;
    };
    const queuePath = captureCore.queueDir(projectDir);
    // A temp folder inside a git checkout would resolve to that checkout's live queue.
    expect(queuePath.startsWith(fs.realpathSync(projectDir))).toBe(true);
    mkdirSync(queuePath, { recursive: true });
    writeFileSync(
      join(queuePath, `${Buffer.from('s1').toString('hex')}.jsonl`),
      [
        JSON.stringify({ key: 'claude:s1:tool-1:0', answer: 'first' }),
        JSON.stringify({ key: 'claude:s1:tool-1:1', answer: 'second' }),
      ].join('\n') + '\n',
      'utf-8',
    );

    const message = await decisionCaptureNudge(projectDir, 's1');
    expect(message).toMatch(/^2 operator answer\(s\)/);
    expect(await decisionCaptureNudge(projectDir, 's1')).toBeNull();
  });

  it('counts answers a save left in the shared root folder before queues were per project', async () => {
    projectDir = makeProjectDirWithCore();
    const legacyDir = join(projectDir, '.skilled', 'skills', '.state', 'decision-capture');
    mkdirSync(legacyDir, { recursive: true });
    writeFileSync(
      join(legacyDir, `${Buffer.from('s3').toString('hex')}.jsonl`),
      JSON.stringify({ key: 'claude:s3:tool-1:0', answer: 'only' }) + '\n',
      'utf-8',
    );

    expect(await decisionCaptureNudge(projectDir, 's3')).toMatch(/^1 operator answer\(s\)/);
  });

  it('stays quiet when the session queued no answers', async () => {
    projectDir = makeProjectDirWithCore();
    expect(await decisionCaptureNudge(projectDir, 's2')).toBeNull();
  });

  it('stays quiet instead of throwing when the capture core is unavailable', async () => {
    projectDir = mkdtempSync(join(tmpdir(), 'speckit-stop-nudge-'));
    await expect(decisionCaptureNudge(projectDir, 's1')).resolves.toBeNull();
  });
});

describe('Claude session-stop auto-record of queued answers', () => {
  const realCorePath = resolve(
    import.meta.dirname,
    '../../../../hooks/decision-capture/lib/capture-core.mjs',
  );
  const coreTargetRelative = join('.skilled', 'hooks', 'decision-capture', 'lib', 'capture-core.mjs');
  // The save lock lives in the CLI build, which the hook loads from the project's
  // own `.skilled` tree. That build is a bundle with relative and package imports,
  // so it cannot be copied into a temp project; a re-export keeps its own
  // resolution intact while the hook still finds it at the expected path.
  const realLockModulePath = resolve(
    import.meta.dirname,
    '../cli/dist/continuity/generate-context.js',
  );
  const lockModuleRelative = join(
    '.skilled', 'skills', 'system-spec-kit', 'runtime', 'cli', 'dist', 'continuity', 'generate-context.js',
  );
  // The spec-gate core imports built modules by relative path, so the temp project
  // re-exports it the same way it re-exports the save lock.
  const realGatePath = resolve(import.meta.dirname, '../hooks/lib/spec-gate/spec-gate-core.mjs');
  const gateTargetRelative = join(
    '.skilled', 'skills', 'system-spec-kit', 'runtime', 'hooks', 'lib', 'spec-gate', 'spec-gate-core.mjs',
  );
  const builtHookPath = resolve(import.meta.dirname, '../dist/hooks/claude/session-stop.js');
  const packet = 'specs/demo-track/001-demo-packet';
  let projectDir: string | null = null;
  let linkedWorktreeDir: string | null = null;

  function createLinkedWorktree(mainRoot: string, worktreeRoot: string): void {
    execFileSync('git', ['init', '--quiet', '-b', 'main'], { cwd: mainRoot });
    execFileSync('git', ['config', 'user.name', 'Spec Gate Test'], { cwd: mainRoot });
    execFileSync('git', ['config', 'user.email', 'spec-gate-test@example.invalid'], { cwd: mainRoot });
    execFileSync('git', ['add', '--force', '--all'], { cwd: mainRoot });
    execFileSync('git', ['commit', '--quiet', '-m', 'test fixture'], { cwd: mainRoot });
    execFileSync('git', ['worktree', 'add', '--quiet', '--detach', worktreeRoot, 'HEAD'], {
      cwd: mainRoot,
    });
  }

  type CaptureCore = {
    queueDir(projectRoot: string): string;
    pendingRecords(projectRoot: string, sessionId: string): unknown[];
  };

  type SpecGateCore = {
    resolveGuardPaths(projectDir: string): { stateDir: string };
    writeGateStateAtomic(stateDir: string, sessionID: string, state: Record<string, unknown>): boolean;
  };

  async function loadCore(): Promise<CaptureCore> {
    return (await import(pathToFileURL(realCorePath).href)) as CaptureCore;
  }

  async function bindSession(root: string, sessionId: string, folder: string): Promise<void> {
    const gate = (await import(pathToFileURL(realGatePath).href)) as SpecGateCore;
    const wrote = gate.writeGateStateAtomic(gate.resolveGuardPaths(root).stateDir, sessionId, {
      status: 'satisfied',
      boundSpecFolder: { path: folder, source: 'prior_answer' },
      validatedResolvedPath: join(root, folder),
      answeredAtMs: Date.now(),
    });
    expect(wrote).toBe(true);
  }

  function queuedRecord(sessionId: string, index: number, answer: string) {
    return {
      key: `claude:${sessionId}:toolu_demo:${index}`,
      kind: 'tool',
      runtime: 'claude',
      session_id: sessionId,
      tool_use_id: 'toolu_demo',
      question_index: index,
      question: `Which option for item ${index}?`,
      header: `Item ${index}`,
      options: ['Alpha', 'Beta'],
      answer,
    };
  }

  // The session is bound to the first packet unless a test says otherwise, as a
  // session that worked in one packet would be.
  async function makeProject(
    packets: string[],
    sessionId: string,
    answers: string[],
    boundTo: string | null = packets[0] ?? null,
  ) {
    const root = mkdtempSync(join(tmpdir(), 'speckit-stop-autorecord-'));
    const coreTarget = join(root, coreTargetRelative);
    mkdirSync(dirname(coreTarget), { recursive: true });
    fs.copyFileSync(realCorePath, coreTarget);
    const lockTarget = join(root, lockModuleRelative);
    mkdirSync(dirname(lockTarget), { recursive: true });
    writeFileSync(
      lockTarget,
      `export { acquireCanonicalSaveLock, releaseCanonicalSaveLock } from '${pathToFileURL(realLockModulePath).href}';\n`,
      'utf-8',
    );
    const gateTarget = join(root, gateTargetRelative);
    mkdirSync(dirname(gateTarget), { recursive: true });
    writeFileSync(gateTarget, `export * from '${pathToFileURL(realGatePath).href}';\n`, 'utf-8');
    if (boundTo) await bindSession(root, sessionId, boundTo);
    for (const folder of packets) {
      mkdirSync(join(root, folder), { recursive: true });
      writeFileSync(
        join(root, folder, 'spec.md'),
        '# Feature Specification: Demo\n\n<!-- SPECKIT_LEVEL: 2 -->\n',
        'utf-8',
      );
    }
    const core = await loadCore();
    const queuePath = core.queueDir(root);
    expect(queuePath.startsWith(fs.realpathSync(root))).toBe(true);
    mkdirSync(queuePath, { recursive: true });
    writeFileSync(
      join(queuePath, `${Buffer.from(sessionId).toString('hex')}.jsonl`),
      answers.map((answer, index) => JSON.stringify(queuedRecord(sessionId, index, answer))).join('\n') + '\n',
      'utf-8',
    );
    return root;
  }

  function writeTranscript(root: string, mentioned: string[]): string {
    const transcriptPath = join(root, 'transcript.jsonl');
    const lines = mentioned.map((folder) => JSON.stringify({
      type: 'assistant',
      message: { content: [{ type: 'text', text: `Edited ${folder}/spec.md` }] },
    }));
    writeFileSync(transcriptPath, lines.join('\n') + '\n', 'utf-8');
    return transcriptPath;
  }

  function recordText(root: string, folder: string): string | null {
    const recordPath = join(root, folder, 'decision-record.md');
    return fs.existsSync(recordPath) ? fs.readFileSync(recordPath, 'utf-8') : null;
  }

  afterEach(() => {
    if (linkedWorktreeDir) {
      rmSync(linkedWorktreeDir, { recursive: true, force: true });
      linkedWorktreeDir = null;
    }
    if (projectDir) {
      rmSync(projectDir, { recursive: true, force: true });
      projectDir = null;
    }
  });

  it('resolves a payload cwd to its linked worktree before using the configured project directory', () => {
    const fixtureRoot = mkdtempSync(join(tmpdir(), 'speckit-stop-worktree-'));
    const mainRoot = join(fixtureRoot, 'main');
    const worktreeRoot = join(fixtureRoot, 'worktree');
    const nestedCwd = join(worktreeRoot, 'nested', 'session');
    const outsideGitCwd = join(fixtureRoot, 'outside-git');
    mkdirSync(mainRoot, { recursive: true });
    mkdirSync(outsideGitCwd, { recursive: true });
    writeFileSync(join(mainRoot, 'fixture.txt'), 'fixture\n', 'utf-8');

    try {
      createLinkedWorktree(mainRoot, worktreeRoot);
      mkdirSync(nestedCwd, { recursive: true });

      const resolved = resolveStopProjectDir(
        { cwd: nestedCwd },
        { CLAUDE_PROJECT_DIR: mainRoot },
      );

      expect(fs.realpathSync(resolved)).toBe(fs.realpathSync(worktreeRoot));
      expect(resolveStopProjectDir({ cwd: outsideGitCwd }, { CLAUDE_PROJECT_DIR: mainRoot }))
        .toBe(outsideGitCwd);
      expect(resolveStopProjectDir({}, { CLAUDE_PROJECT_DIR: mainRoot })).toBe(mainRoot);
      expect(resolveStopProjectDir({}, {})).toBe(process.cwd());
    } finally {
      rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it('records queued answers in the linked worktree packet selected by payload cwd', async () => {
    projectDir = await makeProject([packet], 'worktree-bound', ['Alpha'], null);
    linkedWorktreeDir = `${projectDir}-worktree`;
    createLinkedWorktree(projectDir, linkedWorktreeDir);
    await bindSession(linkedWorktreeDir, 'worktree-bound', packet);
    const transcriptPath = writeTranscript(linkedWorktreeDir, [packet]);

    const resolvedRoot = resolveStopProjectDir(
      { cwd: linkedWorktreeDir },
      { CLAUDE_PROJECT_DIR: projectDir },
    );
    const result = await autoRecordDecisions(
      resolvedRoot,
      'worktree-bound',
      transcriptPath,
      { env: {} },
    );

    expect(result).toMatchObject({ status: 'recorded', count: 1, folder: packet });
    expect(recordText(linkedWorktreeDir, packet)).toContain('Recorded automatically: Alpha');
    expect(recordText(projectDir, packet)).toBeNull();
  });

  it('records queued answers into the one packet the transcript names, then reports nothing pending', async () => {
    projectDir = await makeProject([packet], 'bound', ['Alpha', 'Beta']);
    const transcriptPath = writeTranscript(projectDir, [packet, packet]);

    const result = await autoRecordDecisions(projectDir, 'bound', transcriptPath, { env: {} });

    expect(result).toMatchObject({ status: 'recorded', count: 2, folder: packet });
    const text = recordText(projectDir, packet) ?? '';
    expect(text).toContain('<!-- source: claude:bound:toolu_demo:0 -->');
    expect(text).toContain('<!-- source: claude:bound:toolu_demo:1 -->');
    expect(text).toContain('Which option for item 1?');
    expect(text).toContain('Recorded automatically: Beta');
    expect(text).toContain('Not linked to a requirement yet.');
    expect(text).toContain('Not stated.');
    const core = await loadCore();
    expect(core.pendingRecords(projectDir, 'bound')).toHaveLength(0);
    expect(await decisionCaptureNudge(projectDir, 'bound')).toBeNull();
  });

  // A stop that follows a blocked stop carries the other flag value. Neither may start
  // a save, and both must still record what the operator answered.
  it.each([false, true])('writes no state file and still records answers when stop_hook_active is %s', async (active) => {
    const sessionId = `flag-${active}`;
    projectDir = await makeProject([packet], sessionId, ['Alpha']);
    const transcriptPath = writeTranscript(projectDir, [packet]);
    const stateRoot = join(projectDir, 'hook-tmp');
    mkdirSync(stateRoot, { recursive: true });
    const { AI_SESSION_CHILD: _child, ...env } = process.env;

    const result = spawnSync(process.execPath, [builtHookPath], {
      cwd: projectDir,
      encoding: 'utf-8',
      env: { ...env, HOME: stateRoot, TMPDIR: stateRoot },
      input: JSON.stringify({
        session_id: sessionId,
        transcript_path: transcriptPath,
        cwd: projectDir,
        hook_event_name: 'Stop',
        stop_hook_active: active,
        last_assistant_message: 'The change is finished and every check passes.',
      }),
    });

    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).systemMessage).toContain(`Recorded 1 answer(s) automatically in ${packet}`);
    expect(recordText(projectDir, packet)).toContain('Recorded automatically: Alpha');
    const written = fs.readdirSync(stateRoot, { recursive: true, encoding: 'utf-8' });
    expect(written.filter((entry) => entry.endsWith('.json'))).toEqual([]);
  });

  it('reports the rows it wrote when the consumed log cannot be appended', async () => {
    projectDir = await makeProject([packet], 'unconsumed', ['Alpha', 'Beta']);
    const transcriptPath = writeTranscript(projectDir, [packet]);
    const core = await loadCore();
    mkdirSync(join(core.queueDir(projectDir), 'consumed.jsonl'), { recursive: true });

    const result = await autoRecordDecisions(projectDir, 'unconsumed', transcriptPath, { env: {} });

    expect(result).toMatchObject({
      status: 'failed',
      count: 2,
      folder: packet,
      reason: 'consumed_not_recorded',
    });
    const text = recordText(projectDir, packet) ?? '';
    expect(text).toContain('<!-- source: claude:unconsumed:toolu_demo:0 -->');
    expect(text).toContain('Recorded automatically: Beta');
  });

  it('leaves the answers pending while a save holds the packet lock', async () => {
    projectDir = await makeProject([packet], 'locked', ['Alpha']);
    const transcriptPath = writeTranscript(projectDir, [packet]);
    const lockDir = join(projectDir, packet, '.canonical-save.lock');
    mkdirSync(lockDir, { recursive: true });
    writeFileSync(join(lockDir, 'owner'), `${process.pid}\n${new Date().toISOString()}\n`, 'utf-8');

    const result = await autoRecordDecisions(projectDir, 'locked', transcriptPath, { env: {} });

    expect(result).toMatchObject({ status: 'skipped', reason: 'save_in_progress' });
    expect(recordText(projectDir, packet)).toBeNull();
    const core = await loadCore();
    expect(core.pendingRecords(projectDir, 'locked')).toHaveLength(1);
  });

  it('writes nothing and leaves the nudge when the transcript names two packets', async () => {
    const other = 'specs/demo-track/002-other-packet';
    projectDir = await makeProject([packet, other], 'split', ['Alpha']);
    const transcriptPath = writeTranscript(projectDir, [packet, other]);

    const result = await autoRecordDecisions(projectDir, 'split', transcriptPath, { env: {} });

    expect(result).toMatchObject({ status: 'skipped', reason: 'not_one_packet' });
    expect(recordText(projectDir, packet)).toBeNull();
    expect(recordText(projectDir, other)).toBeNull();
    expect(await decisionCaptureNudge(projectDir, 'split')).toMatch(/^1 operator answer\(s\)/);
  });

  it('counts a second packet named at the end of a sentence', async () => {
    const other = 'specs/demo-track/002-other-packet';
    projectDir = await makeProject([packet, other], 'dotted', ['Alpha']);
    const transcriptPath = join(projectDir, 'transcript.jsonl');
    writeFileSync(transcriptPath, JSON.stringify({
      type: 'assistant',
      message: { content: [{ type: 'text', text: `Edited ${packet}/spec.md, not ${other}.` }] },
    }) + '\n', 'utf-8');

    const result = await autoRecordDecisions(projectDir, 'dotted', transcriptPath, { env: {} });

    expect(result).toMatchObject({ status: 'skipped', reason: 'not_one_packet' });
    expect(recordText(projectDir, packet)).toBeNull();
  });

  it('writes nothing when the transcript names no packet', async () => {
    projectDir = await makeProject([packet], 'none', ['Alpha']);
    const transcriptPath = writeTranscript(projectDir, []);

    const result = await autoRecordDecisions(projectDir, 'none', transcriptPath, { env: {} });

    expect(result).toMatchObject({ status: 'skipped', reason: 'not_one_packet' });
    expect(recordText(projectDir, packet)).toBeNull();
  });

  it('writes nothing when the one named folder has no spec.md', async () => {
    projectDir = await makeProject([], 'nospec', ['Alpha']);
    const transcriptPath = writeTranscript(projectDir, [packet]);

    const result = await autoRecordDecisions(projectDir, 'nospec', transcriptPath, { env: {} });

    expect(result).toMatchObject({ status: 'skipped', reason: 'no_spec' });
    expect(recordText(projectDir, packet)).toBeNull();
  });

  it('leaves the answers queued when the one named packet is not the one the session is bound to', async () => {
    const other = 'specs/demo-track/002-other-packet';
    projectDir = await makeProject([packet, other], 'elsewhere', ['Alpha'], packet);
    const transcriptPath = writeTranscript(projectDir, [other]);

    const result = await autoRecordDecisions(projectDir, 'elsewhere', transcriptPath, { env: {} });

    expect(result).toMatchObject({ status: 'skipped', folder: other, reason: 'not_bound_packet' });
    expect(recordText(projectDir, other)).toBeNull();
    expect(recordText(projectDir, packet)).toBeNull();
    expect(await decisionCaptureNudge(projectDir, 'elsewhere')).toMatch(/^1 operator answer\(s\)/);
  });

  it('records through a symlinked project root when the session was bound by bare folder name', async () => {
    projectDir = await makeProject([packet], 'linked', ['Alpha'], null);
    const linkedRoot = `${projectDir}-link`;
    fs.symlinkSync(projectDir, linkedRoot, 'dir');
    try {
      // The gate stores the folder's real path, whichever path the session reached it by.
      const gate = (await import(pathToFileURL(realGatePath).href)) as SpecGateCore;
      expect(gate.writeGateStateAtomic(gate.resolveGuardPaths(linkedRoot).stateDir, 'linked', {
        status: 'satisfied',
        boundSpecFolder: { path: '001-demo-packet', source: 'prior_answer' },
        validatedResolvedPath: fs.realpathSync(join(projectDir, packet)),
        answeredAtMs: Date.now(),
      })).toBe(true);
      const transcriptPath = writeTranscript(projectDir, [packet]);

      const result = await autoRecordDecisions(linkedRoot, 'linked', transcriptPath, { env: {} });

      expect(result).toMatchObject({ status: 'recorded', count: 1, folder: packet });
      expect(recordText(projectDir, packet)).toContain('Recorded automatically: Alpha');
    } finally {
      fs.unlinkSync(linkedRoot);
    }
  });

  it('leaves the answers queued when the spec gate never bound the session', async () => {
    projectDir = await makeProject([packet], 'unbound', ['Alpha'], null);
    const transcriptPath = writeTranscript(projectDir, [packet]);

    const result = await autoRecordDecisions(projectDir, 'unbound', transcriptPath, { env: {} });

    expect(result).toMatchObject({ status: 'skipped', reason: 'not_bound_packet' });
    expect(recordText(projectDir, packet)).toBeNull();
  });

  it('never records inside a dispatched child session', async () => {
    projectDir = await makeProject([packet], 'child', ['Alpha']);
    const transcriptPath = writeTranscript(projectDir, [packet]);

    const result = await autoRecordDecisions(projectDir, 'child', transcriptPath, { env: { AI_SESSION_CHILD: '1' } });

    expect(result).toMatchObject({ status: 'skipped', reason: 'child_session' });
    expect(recordText(projectDir, packet)).toBeNull();
  });

  it('never records when decision capture is switched off', async () => {
    projectDir = await makeProject([packet], 'off', ['Alpha']);
    const transcriptPath = writeTranscript(projectDir, [packet]);

    const result = await autoRecordDecisions(projectDir, 'off', transcriptPath, {
      env: { SYSTEM_DECISION_CAPTURE_DISABLED: '1' },
    });

    expect(result).toMatchObject({ status: 'skipped', reason: 'disabled' });
    expect(recordText(projectDir, packet)).toBeNull();
  });

  it('keeps the answers pending and the nudge when the write fails', async () => {
    projectDir = await makeProject([packet], 'broken', ['Alpha', 'Beta']);
    const transcriptPath = writeTranscript(projectDir, [packet]);
    mkdirSync(join(projectDir, packet, 'decision-record.md'));

    const result = await autoRecordDecisions(projectDir, 'broken', transcriptPath, { env: {} });

    expect(result).toMatchObject({ status: 'failed' });
    const core = await loadCore();
    expect(core.pendingRecords(projectDir, 'broken')).toHaveLength(2);
    expect(await decisionCaptureNudge(projectDir, 'broken')).toMatch(/^2 operator answer\(s\)/);
  });
});

describe('Claude session-stop outcome message', () => {
  it('tells the operator what the automatic record wrote, and stays quiet when nothing happened', () => {
    const message = composeStopMessage(
      { status: 'recorded', count: 2, folder: 'specs/demo-track/001-demo-packet' },
      null,
    );

    expect(message).toContain(
      'Recorded 2 answer(s) automatically in specs/demo-track/001-demo-packet/decision-record.md.',
    );
    expect(message).toContain('Add a reason to each "Recorded automatically" row.');
    expect(composeStopMessage({ status: 'skipped', count: 0, reason: 'nothing_pending' }, null)).toBeNull();
  });
});
