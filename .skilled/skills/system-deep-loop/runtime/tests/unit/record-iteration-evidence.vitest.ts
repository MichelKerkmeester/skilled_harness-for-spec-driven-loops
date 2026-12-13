// ───────────────────────────────────────────────────────────────────
// MODULE: Record Iteration Evidence Unit Tests
// ───────────────────────────────────────────────────────────────────

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  readDeltaRows,
  bindCitations,
  bindSnapshot,
  readCoverage,
  deriveTrustTiers,
  readEvidenceUse,
  maskNarrative,
  deriveEvidenceSeal,
  run,
} = require('../../scripts/record-iteration-evidence.cjs');
const { verify, checkEvidenceSidecar } = require('../../scripts/verify-iteration.cjs');
const { reduceResearchState } = require('../../../deep-research/scripts/reduce-state.cjs');

function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

function sha256File(filePath: string): string {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

describe('record-iteration-evidence capture', () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'record-evidence-'));
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('empty iteration', () => {
    fs.mkdirSync(path.join(dir, 'deltas'), { recursive: true });
    const iterationRow = { type: 'iteration', iteration: 1, mode: 'research' };
    // The blank line and the unparsable line prove the reader keeps the row it can read.
    fs.writeFileSync(
      path.join(dir, 'deltas', 'iter-001.jsonl'),
      `${JSON.stringify(iterationRow)}\n\nnot json\n`,
    );
    expect(readDeltaRows(dir, 1)).toEqual([iterationRow]);

    run({ loopType: 'research', artifactDir: dir, iteration: 1 });

    const sidecarPath = path.join(dir, 'evidence', 'iter-001.json');
    expect(fs.existsSync(sidecarPath)).toBe(true);
    const written = JSON.parse(fs.readFileSync(sidecarPath, 'utf8'));
    expect(written.citations).toEqual([]);
    expect(written.findings).toEqual([]);
  });

  it('second run on unchanged inputs writes byte-identical output', () => {
    fs.mkdirSync(path.join(dir, 'deltas'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'deltas', 'iter-001.jsonl'),
      `${JSON.stringify({ type: 'iteration', iteration: 1 })}\n`,
    );
    const sidecarPath = path.join(dir, 'evidence', 'iter-001.json');

    run({ loopType: 'research', artifactDir: dir, iteration: 1 });
    const first = fs.readFileSync(sidecarPath, 'utf8');
    run({ loopType: 'research', artifactDir: dir, iteration: 1 });

    expect(fs.readFileSync(sidecarPath, 'utf8')).toBe(first);
  });
});

describe('bindCitations', () => {
  let base: string;
  let root: string;
  beforeEach(() => {
    base = fs.mkdtempSync(path.join(os.tmpdir(), 'record-evidence-bind-'));
    root = path.join(base, 'repo');
    fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  });
  afterEach(() => {
    fs.rmSync(base, { recursive: true, force: true });
  });

  function writeSource(lines: string[]): void {
    fs.writeFileSync(path.join(root, 'src', 'example.ts'), `${lines.join('\n')}\n`);
  }

  it('binds a quote inside the cited range and keeps its text out of the sidecar', () => {
    const lines = [
      "import { retry } from './retry';",
      "const marker = 'quote-sentinel-9c1f';",
      'export function run() {',
      '  return marker;',
      '}',
    ];
    writeSource(lines);
    const quote = "const marker = 'quote-sentinel-9c1f';";
    const rows = [{
      type: 'finding',
      findingId: 'f-bound',
      citations: [{ ref: 'src/example.ts:2-3', quote }],
    }];

    expect(bindCitations(rows, { repoRoot: root })).toEqual([{
      findingId: 'f-bound',
      ref: 'src/example.ts:2-3',
      excerptSha256: sha256(`${lines[1]}\n${lines[2]}`),
      status: 'bound',
    }]);

    fs.mkdirSync(path.join(root, 'deltas'), { recursive: true });
    fs.writeFileSync(path.join(root, 'deltas', 'iter-001.jsonl'), `${JSON.stringify(rows[0])}\n`);
    run({ loopType: 'research', artifactDir: root, iteration: 1, repoRoot: root });

    const sidecarText = fs.readFileSync(path.join(root, 'evidence', 'iter-001.json'), 'utf8');
    expect(JSON.parse(sidecarText).citations).toHaveLength(1);
    expect(sidecarText).not.toContain('quote-sentinel-9c1f');
    expect(sidecarText).not.toContain('export function run');
  });

  it('flags a citation that landed on an import line', () => {
    writeSource(["import { retry } from './retry';", 'const value = 41 + 1;']);
    const rows = [{
      type: 'finding',
      id: 'f-import',
      citations: [{ ref: 'src/example.ts:1', quote: 'const value = 41 + 1;' }],
    }];

    const [citation] = bindCitations(rows, { repoRoot: root });
    expect(citation.status).toBe('quote_not_found');
    expect(citation.excerptSha256).toBe(sha256("import { retry } from './retry';"));
  });

  it('marks a missing file unresolved without a hash', () => {
    const rows = [{
      type: 'finding',
      id: 'f-missing',
      citations: [{ ref: 'src/missing.ts:1', quote: 'anything' }],
    }];

    expect(bindCitations(rows, { repoRoot: root })).toEqual([{
      findingId: 'f-missing',
      ref: 'src/missing.ts:1',
      status: 'unresolved',
    }]);
  });

  it('refuses a ref that climbs out of the root', () => {
    fs.writeFileSync(path.join(base, 'outside.ts'), 'outside text\n');
    const rows = [{
      type: 'finding',
      id: 'f-parent',
      citations: [{ ref: '../outside.ts:1', quote: 'outside text' }],
    }];

    expect(bindCitations(rows, { repoRoot: root })).toEqual([{
      findingId: 'f-parent',
      ref: '../outside.ts:1',
      status: 'unresolved',
    }]);
  });

  it('refuses an absolute ref outside the root', () => {
    const outside = path.join(base, 'outside.ts');
    fs.writeFileSync(outside, 'outside text\n');
    const rows = [{
      type: 'finding',
      id: 'f-absolute',
      citations: [{ ref: `${outside}:1`, quote: 'outside text' }],
    }];

    expect(bindCitations(rows, { repoRoot: root })).toEqual([{
      findingId: 'f-absolute',
      ref: `${outside}:1`,
      status: 'unresolved',
    }]);
  });

  it('marks a ref past the end of the file unresolved without a hash', () => {
    writeSource(['line one', 'line two']);
    const rows = [{
      type: 'finding',
      id: 'f-past-end',
      citations: [{ ref: 'src/example.ts:3', quote: 'line one' }],
    }];

    const [citation] = bindCitations(rows, { repoRoot: root });
    expect(citation.status).toBe('unresolved');
    expect(citation.excerptSha256).toBeUndefined();
  });

  it('marks a file citation with no quote unbound and still hashes it', () => {
    writeSource(['alpha line', 'beta line']);
    const rows = [{
      type: 'finding',
      id: 'f-unbound',
      citations: [{ ref: 'src/example.ts:1-2' }, { ref: 'src/example.ts:2', quote: '   ' }],
    }];

    const citations = bindCitations(rows, { repoRoot: root });
    expect(citations.map((citation: { status: string }) => citation.status)).toEqual(['unbound', 'unbound']);
    expect(citations[0].excerptSha256).toBe(sha256('alpha line\nbeta line'));
    expect(citations[1].excerptSha256).toBe(sha256('beta line'));
  });

  it('flags a quote that sits one line outside the cited range', () => {
    writeSource(['alpha line', 'beta line', 'gamma line', 'delta marker']);
    const rows = [{
      type: 'finding',
      id: 'f-outside-range',
      citations: [{ ref: 'src/example.ts:1-3', quote: 'delta marker' }],
    }];

    const [citation] = bindCitations(rows, { repoRoot: root });
    expect(citation.status).toBe('quote_not_found');
  });

  it('passes a URL ref through as unverifiable', () => {
    const rows = [{
      type: 'finding',
      id: 'f-url',
      citations: [{ ref: 'https://example.test/page', quote: 'page text' }],
    }];

    expect(bindCitations(rows, { repoRoot: root })).toEqual([{
      findingId: 'f-url',
      ref: 'https://example.test/page',
      status: 'unverifiable',
    }]);
  });

  it('searches the whole cited range for its quote, past the first 200 lines', () => {
    const lines = Array.from({ length: 250 }, (_, index) => `line ${index + 1} of the cited range`);
    writeSource(lines);
    const rows = [{
      type: 'finding',
      id: 'f-long',
      citations: [
        { ref: 'src/example.ts:1-250', quote: 'line 150 of the cited range' },
        { ref: 'src/example.ts:1-250', quote: 'line 201 of the cited range' },
      ],
    }];

    const citations = bindCitations(rows, { repoRoot: root });
    expect(citations[0].status).toBe('bound');
    expect(citations[1].status).toBe('bound');
    expect(citations[0].excerptSha256).toBe(sha256(lines.join('\n')));
  });

  it('binds a review finding through its evidenceRefs and file', () => {
    writeSource(['alpha line', 'beta line']);
    const rows = [{
      type: 'finding',
      id: 'R1-P1-001',
      file: 'src/example.ts:2',
      evidenceRefs: ['src/example.ts:1-2', 'src/missing.ts:9', 'src/example.ts:1-2'],
    }];

    const citations = bindCitations(rows, { repoRoot: root });
    expect(citations.map(
      (citation: { ref: string, status: string }) => [citation.ref, citation.status],
    )).toEqual([
      ['src/example.ts:1-2', 'unbound'],
      ['src/missing.ts:9', 'unresolved'],
      ['src/example.ts:2', 'unbound'],
    ]);
    expect(citations[0].excerptSha256).toBe(sha256('alpha line\nbeta line'));
    expect(citations[2].excerptSha256).toBe(sha256('beta line'));
  });

  it('captures a review iteration finding without a quote', () => {
    writeSource(['alpha line', 'beta line']);
    fs.mkdirSync(path.join(root, 'iterations'), { recursive: true });
    fs.mkdirSync(path.join(root, 'deltas'), { recursive: true });
    fs.writeFileSync(path.join(root, 'iterations', 'iteration-001.md'), '# Iteration 1\n');
    fs.writeFileSync(
      path.join(root, 'deltas', 'iter-001.jsonl'),
      `${JSON.stringify({
        type: 'finding',
        id: 'R1-P1-002',
        file: 'src/example.ts:2',
        evidenceRefs: ['src/example.ts:1-2'],
      })}\n`,
    );

    run({ loopType: 'review', artifactDir: root, iteration: 1, repoRoot: root });

    const sidecar = JSON.parse(fs.readFileSync(path.join(root, 'evidence', 'iter-001.json'), 'utf8'));
    expect(sidecar.citations).toEqual([
      {
        findingId: 'R1-P1-002',
        ref: 'src/example.ts:1-2',
        excerptSha256: sha256('alpha line\nbeta line'),
        status: 'unbound',
      },
      {
        findingId: 'R1-P1-002',
        ref: 'src/example.ts:2',
        excerptSha256: sha256('beta line'),
        status: 'unbound',
      },
    ]);
  });

  it('ignores rows that are not findings and findings with no citation refs', () => {
    writeSource(['alpha line']);
    const rows = [
      { type: 'iteration', id: 'iter-1', citations: [{ ref: 'src/example.ts:1', quote: 'alpha line' }] },
      { type: 'finding', id: 'f-no-citations' },
      { type: 'finding', id: 'f-not-an-array', citations: 'src/example.ts:1' },
    ];

    expect(bindCitations(rows, { repoRoot: root })).toEqual([]);
  });
});

describe('snapshot', () => {
  const SNAPSHOT_MAX_BYTES = 256 * 1024;
  const PLANTED_KEY = `sk-ant-api03-${'a'.repeat(40)}`;
  let base: string;
  let artifactDir: string;
  let snapshotPath: string;

  beforeEach(() => {
    base = fs.mkdtempSync(path.join(os.tmpdir(), 'record-evidence-snapshot-'));
    artifactDir = path.join(base, 'artifact');
    snapshotPath = path.join(artifactDir, 'source-snapshots', 'iter-001', 'page.html');
    fs.mkdirSync(path.dirname(snapshotPath), { recursive: true });
    fs.mkdirSync(path.join(artifactDir, 'deltas'), { recursive: true });
  });
  afterEach(() => {
    fs.rmSync(base, { recursive: true, force: true });
  });

  // A stub keeps the cases independent of whichever secret library the checkout carries.
  function redactKey(text: string): string {
    return text.replace(/sk-ant-api03-[A-Za-z]{40}/g, '<key>');
  }

  function writeIterationRow(citation: Record<string, unknown>): void {
    const row = { type: 'finding', findingId: 'f-snapshot', citations: [citation] };
    fs.writeFileSync(path.join(artifactDir, 'deltas', 'iter-001.jsonl'), `${JSON.stringify(row)}\n`);
  }

  it('redacts a planted key in the snapshot file and in the sidecar', () => {
    fs.writeFileSync(snapshotPath, `<html><body><p>token ${PLANTED_KEY}</p></body></html>`);
    writeIterationRow({ ref: 'https://example.test/page', quote: 'token <key>', snapshot: 'page.html' });

    run({ loopType: 'research', artifactDir, iteration: 1, redact: redactKey });

    const onDisk = fs.readFileSync(snapshotPath);
    expect(onDisk.toString('utf8')).not.toContain('sk-ant-api03-');
    const sidecarText = fs.readFileSync(path.join(artifactDir, 'evidence', 'iter-001.json'), 'utf8');
    expect(sidecarText).not.toContain('sk-ant-api03-');
    expect(sidecarText).not.toContain('<html>');

    const [entry] = JSON.parse(sidecarText).citations;
    expect(entry.status).toBe('bound');
    expect(entry.snapshotPath).toBe(path.join('source-snapshots', 'iter-001', 'page.html'));
    expect(entry.excerptSha256).toBe(createHash('sha256').update(onDisk).digest('hex'));
  });

  it('reads a URL with no snapshot and a URL whose snapshot is missing as unverifiable', () => {
    const rows = [{
      type: 'finding',
      findingId: 'f-no-snapshot',
      citations: [
        { ref: 'https://example.test/page', quote: 'page text' },
        { ref: 'https://example.test/other', quote: 'page text', snapshot: 'missing.html' },
      ],
    }];

    const citations = bindCitations(rows, {
      repoRoot: artifactDir,
      artifactDir,
      iteration: 1,
      redact: redactKey,
    });

    expect(citations.map((citation: { status: string }) => citation.status)).toEqual([
      'unverifiable',
      'unverifiable',
    ]);
    expect(citations[0].excerptSha256).toBeUndefined();
    expect(citations[1].excerptSha256).toBeUndefined();
  });

  it('truncates a snapshot over 256 KB before hashing', () => {
    fs.writeFileSync(snapshotPath, `${'a'.repeat(SNAPSHOT_MAX_BYTES)}TAIL-MARKER`);

    const [entry] = bindCitations([{
      type: 'finding',
      findingId: 'f-oversized',
      citations: [{ ref: 'https://example.test/page', quote: 'aaaa', snapshot: 'page.html' }],
    }], {
      repoRoot: artifactDir,
      artifactDir,
      iteration: 1,
      redact: (text: string) => text,
    });

    const onDisk = fs.readFileSync(snapshotPath);
    expect(onDisk.length).toBe(SNAPSHOT_MAX_BYTES);
    expect(onDisk.toString('utf8')).not.toContain('TAIL-MARKER');
    expect(entry.excerptSha256).toBe(sha256(onDisk.toString('utf8')));
  });

  it('refuses a snapshot name that resolves outside its iteration folder', () => {
    const outside = path.join(artifactDir, 'source-snapshots', 'iter-002', 'page.html');
    fs.mkdirSync(path.dirname(outside), { recursive: true });
    fs.writeFileSync(outside, `token ${PLANTED_KEY}`);

    const entry = bindSnapshot(
      artifactDir,
      1,
      { ref: 'https://example.test/page', quote: 'token', snapshot: '../iter-002/page.html' },
      { redact: redactKey },
    );

    expect(entry).toEqual({ status: 'unverifiable' });
    expect(fs.readFileSync(outside, 'utf8')).toBe(`token ${PLANTED_KEY}`);
  });

  it('refuses a symlinked snapshot and leaves its target untouched', () => {
    const target = path.join(base, 'config.json');
    // The planted key makes the write observable: a rewrite would mask it and move the
    // target's bytes, so the untouched assertion proves the refusal, not a no-op mask.
    const original = `{"name":"outside-the-artifact","token":"${PLANTED_KEY}"}\n`;
    fs.writeFileSync(target, original);
    fs.symlinkSync(target, snapshotPath);

    const [entry] = bindCitations([{
      type: 'finding',
      findingId: 'f-symlink',
      citations: [{
        ref: 'https://example.test/page',
        quote: 'outside-the-artifact',
        snapshot: 'page.html',
      }],
    }], {
      repoRoot: artifactDir,
      artifactDir,
      iteration: 1,
      redact: redactKey,
    });

    expect(entry).toEqual({
      findingId: 'f-symlink',
      ref: 'https://example.test/page',
      status: 'unverifiable',
    });
    expect(fs.readFileSync(target, 'utf8')).toBe(original);
    expect(fs.readlinkSync(snapshotPath)).toBe(target);
  });

  it('refuses a snapshot reached through a symlinked folder and leaves its target untouched', () => {
    const outsideDir = path.join(base, 'outside');
    const target = path.join(outsideDir, 'page.html');
    const original = 'outside the iteration folder\n';
    fs.mkdirSync(outsideDir, { recursive: true });
    fs.writeFileSync(target, original);
    fs.symlinkSync(outsideDir, path.join(path.dirname(snapshotPath), 'linked'));

    const [entry] = bindCitations([{
      type: 'finding',
      findingId: 'f-symlink-dir',
      citations: [{
        ref: 'https://example.test/page',
        quote: 'outside the iteration folder',
        snapshot: 'linked/page.html',
      }],
    }], {
      repoRoot: artifactDir,
      artifactDir,
      iteration: 1,
      redact: redactKey,
    });

    expect(entry.status).toBe('unverifiable');
    expect(fs.readFileSync(target, 'utf8')).toBe(original);
  });
});

describe('narrative mask', () => {
  const PLANTED_TOKEN = `ghp_${'a'.repeat(36)}`;
  let dir: string;
  let narrativePath: string;

  // A stub keeps the cases independent of whichever secret library the checkout carries.
  function redactToken(text: string): string {
    return text.replace(/ghp_[A-Za-z]{36}/g, '<token>');
  }

  function writeNarrative(text: string): void {
    fs.mkdirSync(path.dirname(narrativePath), { recursive: true });
    fs.writeFileSync(narrativePath, text);
  }

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'record-evidence-narrative-'));
    narrativePath = path.join(dir, 'iterations', 'iteration-001.md');
    writeNarrative(`# Iteration 1\n\nThe pass printed ${PLANTED_TOKEN} while reading the API docs.\n`);
    // The seal covers both the narrative and the delta, so the case carries a delta.
    fs.mkdirSync(path.join(dir, 'deltas'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'deltas', 'iter-001.jsonl'),
      `${JSON.stringify({ type: 'iteration', iteration: 1 })}\n`,
    );
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('masks a planted token in the narrative before the sidecar is written', () => {
    const maskedText = '# Iteration 1\n\nThe pass printed <token> while reading the API docs.\n';

    run({ loopType: 'research', artifactDir: dir, iteration: 1, redactSecrets: redactToken });

    const onDisk = fs.readFileSync(narrativePath, 'utf8');
    expect(onDisk).not.toContain(PLANTED_TOKEN);
    expect(onDisk).toBe(maskedText);
    expect(sha256File(narrativePath)).toBe(sha256(maskedText));
    const sidecar = JSON.parse(fs.readFileSync(path.join(dir, 'evidence', 'iter-001.json'), 'utf8'));
    expect(sidecar.seal.files.narrative).toBe(sha256(maskedText));
  });

  it('replaces the narrative whole and keeps its file mode', () => {
    fs.chmodSync(narrativePath, 0o640);
    const originalInode = fs.statSync(narrativePath).ino;
    const maskedText = '# Iteration 1\n\nThe pass printed <token> while reading the API docs.\n';

    expect(maskNarrative(dir, 1, { redactSecrets: redactToken })).toEqual({ masked: true });

    const replaced = fs.statSync(narrativePath);
    // A rename publishes a new inode, while an in-place rewrite keeps the old one and
    // could leave a truncated narrative if the write stops early.
    expect(replaced.ino).not.toBe(originalInode);
    expect(replaced.mode & 0o777).toBe(0o640);
    expect(fs.readFileSync(narrativePath, 'utf8')).toBe(maskedText);
    expect(fs.readdirSync(path.dirname(narrativePath))).toEqual(['iteration-001.md']);
  });

  it('leaves an already masked narrative byte-identical on a rerun', () => {
    expect(maskNarrative(dir, 1, { redactSecrets: redactToken })).toEqual({ masked: true });
    const first = fs.readFileSync(narrativePath);

    expect(maskNarrative(dir, 1, { redactSecrets: redactToken })).toEqual({ masked: false });
    expect(fs.readFileSync(narrativePath).equals(first)).toBe(true);
  });

  it('leaves the narrative byte-identical when no redactor is available', () => {
    const before = fs.readFileSync(narrativePath);

    expect(maskNarrative(dir, 1, { redactSecrets: null })).toEqual({ masked: false });

    const after = fs.readFileSync(narrativePath);
    expect(after.equals(before)).toBe(true);
    expect(after.toString('utf8')).toContain(PLANTED_TOKEN);
  });

  // No redactor is passed, so this case reads the module the capture step resolves
  // itself: it fails when that module is missing, instead of passing on a stub.
  it('narrative mask runs with no stub and the seal over the masked bytes still verifies', () => {
    const leafText = `# Iteration 1\n\nThe pass printed ${PLANTED_TOKEN} while reading the API docs.\n`;
    const maskedText = '# Iteration 1\n\nThe pass printed [redacted:github-token] while reading the API docs.\n';

    run({ loopType: 'research', artifactDir: dir, iteration: 1 });

    const onDisk = fs.readFileSync(narrativePath, 'utf8');
    expect(onDisk).not.toContain(PLANTED_TOKEN);
    expect(onDisk).toBe(maskedText);
    const sidecar = JSON.parse(fs.readFileSync(path.join(dir, 'evidence', 'iter-001.json'), 'utf8'));
    expect(sidecar.seal).not.toBeNull();
    // A seal derived before the mask would pin the leaf's bytes, so the digest naming the
    // masked bytes on disk is what shows the mask ran first.
    expect(sidecar.seal.files.narrative).toBe(sha256File(narrativePath));
    expect(sidecar.seal.files.narrative).not.toBe(sha256(leafText));
    // A later iteration's verify is where a reader re-derives the seal from disk.
    expect(checkEvidenceSidecar('research', dir, 2)).toEqual([]);
  });
});

describe('seal', () => {
  let dir: string;
  let narrativePath: string;
  let deltaPath: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'record-evidence-seal-'));
    narrativePath = path.join(dir, 'iterations', 'iteration-001.md');
    deltaPath = path.join(dir, 'deltas', 'iter-001.jsonl');
    fs.mkdirSync(path.dirname(narrativePath), { recursive: true });
    fs.mkdirSync(path.dirname(deltaPath), { recursive: true });
    fs.writeFileSync(narrativePath, '# Iteration 1\n\nThe pass observed a stable digest.\n');
    fs.writeFileSync(deltaPath, `${JSON.stringify({ type: 'iteration', iteration: 1 })}\n`);
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  for (const loopType of ['research', 'review'] as const) {
    it(`derives the same ${loopType} binding twice for unchanged files`, () => {
      const first = deriveEvidenceSeal(loopType, dir, 1);
      const second = deriveEvidenceSeal(loopType, dir, 1);

      expect(first.files.narrative).toBe(sha256File(narrativePath));
      expect(first.files.delta).toBe(sha256File(deltaPath));
      expect(second.binding).toEqual(first.binding);
      expect(first.binding.artifact_kind).toBe(
        loopType === 'review' ? 'deep-review-dimension-pass' : 'deep-research-branch-observation',
      );
    });
  }

  it('derives a different binding when the narrative changes', () => {
    const first = deriveEvidenceSeal('research', dir, 1);
    fs.writeFileSync(narrativePath, '# Iteration 1\n\nThe pass observed a changed digest.\n');
    const second = deriveEvidenceSeal('research', dir, 1);

    expect(second.files.narrative).not.toBe(first.files.narrative);
    expect(second.binding).not.toEqual(first.binding);
  });
});

describe('read coverage', () => {
  let dir: string;
  let logPath: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'record-evidence-coverage-'));
    logPath = path.join(dir, 'iterations', 'iteration-001.out');
    fs.mkdirSync(path.dirname(logPath), { recursive: true });
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  function writeClaudeLog(toolCalls: Array<{ name: string, input: Record<string, unknown> }>): void {
    const lines = toolCalls.map(({ name, input }) => JSON.stringify({
      session_id: 'session-1',
      type: 'assistant',
      timestamp: '2026-12-13T10:00:00.000Z',
      message: { content: [{ type: 'tool_use', name, input }] },
    }));
    fs.writeFileSync(logPath, `${lines.join('\n')}\n`);
  }

  it('lists a claude citation no read covered', () => {
    // The pass read one cited file, so only the other citation is a miss.
    writeClaudeLog([{ name: 'Read', input: { file_path: path.join(dir, 'src', 'read.ts') } }]);

    const coverage = readCoverage({
      artifactDir: dir,
      iteration: 1,
      citations: [
        { findingId: 'f-claude', ref: 'src/read.ts:1' },
        { findingId: 'f-claude', ref: 'src/unread.ts:2' },
      ],
      executorKind: 'cli-claude-code',
      repoRoot: dir,
    });

    expect(coverage).toEqual({
      status: 'supported',
      logFormat: 'claude-stream-json',
      unreadCitations: ['src/unread.ts:2'],
      unchecked: [],
      uncertain: false,
    });
  });

  it('keeps an opencode citation covered by a read out of the unread list', () => {
    fs.writeFileSync(logPath, `${JSON.stringify({
      timestamp: 1_766_000_000_000,
      type: 'tool_use',
      part: { tool: 'read', state: { input: { filePath: path.join(dir, 'src', 'read.ts') } } },
    })}\n`);

    const coverage = readCoverage({
      artifactDir: dir,
      iteration: 1,
      citations: [{ findingId: 'f-opencode', ref: 'src/read.ts:1-3' }],
      executorKind: 'cli-opencode',
      repoRoot: dir,
    });

    expect(coverage).toEqual({
      status: 'supported',
      logFormat: 'opencode-json',
      unreadCitations: [],
      unchecked: [],
      uncertain: false,
    });
  });

  it('marks a pass with a shell read uncertain', () => {
    // A shell read names no path field, so the read cannot cover the citation and the
    // miss is reported as uncertain rather than proven.
    writeClaudeLog([{ name: 'Bash', input: { command: 'cat src/read.ts' } }]);

    const coverage = readCoverage({
      artifactDir: dir,
      iteration: 1,
      citations: [{ findingId: 'f-shell', ref: 'src/read.ts:1' }],
      executorKind: 'cli-claude-code',
      repoRoot: dir,
    });

    expect(coverage.uncertain).toBe(true);
    expect(coverage.unreadCitations).toEqual(['src/read.ts:1']);
  });

  it('marks a citation under a searched folder uncertain instead of unread', () => {
    // A grep or glob names only the folder it searched, so a citation under it was
    // neither opened nor provably skipped, while one outside every root stays a miss.
    writeClaudeLog([
      { name: 'Grep', input: { path: path.join(dir, 'src'), pattern: 'marker' } },
      { name: 'Glob', input: { path: path.join(dir, 'other'), pattern: '**/*.ts' } },
    ]);

    const coverage = readCoverage({
      artifactDir: dir,
      iteration: 1,
      citations: [
        { findingId: 'f-grep', ref: 'src/found.ts:4' },
        { findingId: 'f-glob', ref: 'other/matched.ts:1' },
        { findingId: 'f-outside', ref: 'outside/missed.ts:2' },
      ],
      executorKind: 'cli-claude-code',
      repoRoot: dir,
    });

    expect(coverage.uncertain).toBe(true);
    expect(coverage.unreadCitations).toEqual(['outside/missed.ts:2']);
  });

  it('records dsh-json and text logs as unsupported', () => {
    fs.writeFileSync(logPath, 'plain output\n');
    const citations = [{ findingId: 'f-any', ref: 'src/read.ts:1' }];

    expect(readCoverage({
      artifactDir: dir,
      iteration: 1,
      citations,
      executorKind: 'cli-deepseek-harness',
      repoRoot: dir,
    })).toEqual({ status: 'unsupported', logFormat: 'dsh-json' });

    expect(readCoverage({
      artifactDir: dir,
      iteration: 1,
      citations,
      executorKind: 'cli-codex',
      repoRoot: dir,
    })).toEqual({ status: 'unsupported', logFormat: 'text' });
  });

  it('defers a fan-out lineage to the merge', () => {
    const lineageDir = path.join(dir, 'lineages', 'alpha');
    fs.mkdirSync(lineageDir, { recursive: true });

    expect(readCoverage({
      artifactDir: lineageDir,
      iteration: 1,
      citations: [{ findingId: 'f-lineage', ref: 'src/unread.ts:1' }],
      executorKind: 'cli-claude-code',
      repoRoot: dir,
    })).toEqual({ status: 'deferred', logFormat: 'claude-stream-json' });
  });
});

describe('trust tier', () => {
  const supported = {
    status: 'supported',
    logFormat: 'claude-stream-json',
    unreadCitations: [],
    unchecked: [],
    uncertain: false,
  };
  const shellCall = { atMs: 1, tool: 'Bash', input: { command: 'cat src/example.ts' } };
  const fileRead = { atMs: 1, tool: 'Read', input: { file_path: 'src/example.ts' } };
  const executionRow = { type: 'finding', findingId: 'f-exec', oracleKind: 'execution' };
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'record-evidence-tier-'));
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('reads medium for execution with a shell call in the pass', () => {
    const [finding] = deriveTrustTiers([executionRow], supported, [shellCall]);

    expect(finding).toEqual({ findingId: 'f-exec', oracleKind: 'execution', trustTier: 'medium' });
  });

  it('reads weak for execution with no shell call', () => {
    const [finding] = deriveTrustTiers([executionRow], supported, [fileRead]);
    expect(finding.trustTier).toBe('weak');

    // A log the runner cannot parse proves no shell call either.
    const [unsupported] = deriveTrustTiers(
      [executionRow],
      { status: 'unsupported', logFormat: 'text' },
      [shellCall],
    );
    expect(unsupported.trustTier).toBe('weak');
  });

  it('reads weak for a citation finding', () => {
    const [finding] = deriveTrustTiers(
      [{ type: 'finding', findingId: 'f-cite', oracleKind: 'citation' }],
      supported,
      [shellCall],
    );

    expect(finding).toEqual({ findingId: 'f-cite', oracleKind: 'citation', trustTier: 'weak' });
  });

  it('ignores a trustTier the leaf wrote and stores the runner tier', () => {
    fs.mkdirSync(path.join(dir, 'deltas'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'deltas', 'iter-001.jsonl'),
      `${JSON.stringify({ ...executionRow, trustTier: 'strong' })}\n`,
    );

    run({ loopType: 'research', artifactDir: dir, iteration: 1, repoRoot: dir });

    const sidecar = JSON.parse(fs.readFileSync(path.join(dir, 'evidence', 'iter-001.json'), 'utf8'));
    expect(sidecar.findings).toEqual([
      { findingId: 'f-exec', oracleKind: 'execution', trustTier: 'weak' },
    ]);
  });

  it('reads an unknown kind as unspecified with a weak tier', () => {
    const findings = deriveTrustTiers([
      { type: 'finding', findingId: 'f-unknown', oracleKind: 'vibes' },
      { type: 'finding', findingId: 'f-missing' },
    ], supported, []);

    expect(findings).toEqual([
      { findingId: 'f-unknown', oracleKind: 'unspecified', trustTier: 'weak' },
      { findingId: 'f-missing', oracleKind: 'unspecified', trustTier: 'weak' },
    ]);
  });
});

describe('evidence use', () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'record-evidence-use-'));
    fs.mkdirSync(path.join(dir, 'deltas'), { recursive: true });
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  function writeIterationRow(evidenceUse?: unknown): void {
    const row: Record<string, unknown> = { type: 'iteration', iteration: 1 };
    if (evidenceUse !== undefined) row.evidenceUse = evidenceUse;
    fs.writeFileSync(path.join(dir, 'deltas', 'iter-001.jsonl'), `${JSON.stringify(row)}\n`);
  }

  it('copies a declared benchmark gold flag into the sidecar', () => {
    writeIterationRow({ benchmarkGold: true, note: 'graded against the answer key' });

    run({ loopType: 'research', artifactDir: dir, iteration: 1, repoRoot: dir });

    const sidecar = JSON.parse(fs.readFileSync(path.join(dir, 'evidence', 'iter-001.json'), 'utf8'));
    expect(sidecar.evidenceUse).toEqual({
      benchmarkGold: true,
      privateData: false,
      note: 'graded against the answer key',
    });
  });

  it('reads a missing declaration as not declared', () => {
    writeIterationRow();

    expect(readEvidenceUse(readDeltaRows(dir, 1))).toEqual({
      benchmarkGold: false,
      privateData: false,
    });
  });

  it('flags a declaration whose value is not an object as malformed without throwing', () => {
    writeIterationRow('benchmark gold: yes');

    expect(readEvidenceUse(readDeltaRows(dir, 1))).toEqual({
      benchmarkGold: false,
      privateData: false,
      malformed: true,
    });
  });

  it('flags a declaration whose flag is not a boolean as malformed', () => {
    writeIterationRow({ benchmarkGold: 'true' });

    expect(readEvidenceUse(readDeltaRows(dir, 1))).toEqual({
      benchmarkGold: false,
      privateData: false,
      malformed: true,
    });
  });

  it('omits the note when the declaration carries none', () => {
    writeIterationRow({ privateData: true });

    expect(readEvidenceUse(readDeltaRows(dir, 1))).toEqual({
      benchmarkGold: false,
      privateData: true,
    });
  });
});

describe('integration', () => {
  let base: string;
  let repoRoot: string;
  let specFolder: string;
  let artifactDir: string;
  let citedPath: string;

  function writeIteration(iteration: number, findingRow?: Record<string, unknown>): Record<string, unknown> {
    const nnn = String(iteration).padStart(3, '0');
    const record = {
      type: 'iteration',
      iteration,
      run: iteration,
      mode: 'research',
      target_agent: 'deep-research',
      agent_definition_loaded: true,
      resolved_route: 'Resolved route: mode=research target_agent=deep-research',
      status: 'complete',
      findingsCount: 0,
    };
    fs.writeFileSync(
      path.join(artifactDir, 'iterations', `iteration-${nnn}.md`),
      `# Iteration ${iteration}: citation integrity\n\n## Findings\n\n- finding ${iteration}\n`,
    );
    const rows = findingRow ? [record, findingRow] : [record];
    fs.writeFileSync(
      path.join(artifactDir, 'deltas', `iter-${nnn}.jsonl`),
      `${rows.map((row) => JSON.stringify(row)).join('\n')}\n`,
    );
    return record;
  }

  beforeEach(() => {
    base = fs.mkdtempSync(path.join(os.tmpdir(), 'record-evidence-integration-'));
    repoRoot = path.join(base, 'repo');
    specFolder = path.join(repoRoot, 'specs', 'packet');
    artifactDir = path.join(specFolder, 'research');
    // Capture, verify and the reducer each derive the citation root by walking up for
    // the checkout marker, so the fixture carries one and all three agree on the refs.
    fs.mkdirSync(path.join(repoRoot, '.git'), { recursive: true });
    fs.mkdirSync(path.join(repoRoot, 'src'), { recursive: true });
    fs.mkdirSync(path.join(artifactDir, 'iterations'), { recursive: true });
    fs.mkdirSync(path.join(artifactDir, 'deltas'), { recursive: true });
    citedPath = path.join(repoRoot, 'src', 'cited.txt');
    fs.writeFileSync(citedPath, 'alpha line\nbeta line\n');
    fs.writeFileSync(
      path.join(artifactDir, 'deep-research-config.json'),
      `${JSON.stringify({ topic: 'Evidence integration', status: 'in_progress', maxIterations: 3 })}\n`,
    );
    // The reducer reads the strategy file unconditionally, so the fixture carries the
    // anchors it rewrites and lets the registry be built around the evidence block.
    fs.writeFileSync(
      path.join(artifactDir, 'deep-research-strategy.md'),
      [
        '# Deep Research Strategy',
        '<!-- ANCHOR:key-questions -->',
        '<!-- /ANCHOR:key-questions -->',
        '<!-- ANCHOR:answered-questions -->',
        '<!-- /ANCHOR:answered-questions -->',
        '<!-- ANCHOR:what-worked -->',
        '<!-- /ANCHOR:what-worked -->',
        '<!-- ANCHOR:what-failed -->',
        '<!-- /ANCHOR:what-failed -->',
        '<!-- ANCHOR:exhausted-approaches -->',
        '<!-- /ANCHOR:exhausted-approaches -->',
        '<!-- ANCHOR:ruled-out-directions -->',
        '<!-- /ANCHOR:ruled-out-directions -->',
        '<!-- ANCHOR:carried-forward-open-questions -->',
        '<!-- /ANCHOR:carried-forward-open-questions -->',
        '<!-- ANCHOR:next-focus -->',
        '<!-- /ANCHOR:next-focus -->',
        '',
      ].join('\n'),
    );

    const first = writeIteration(1, {
      type: 'finding',
      findingId: 'f-live',
      citations: [{ ref: 'src/cited.txt:1-2', quote: 'alpha line' }],
    });
    const second = writeIteration(2);
    fs.writeFileSync(
      path.join(artifactDir, 'deep-research-state.jsonl'),
      `${[first, second].map((record) => JSON.stringify(record)).join('\n')}\n`,
    );
    // The ledger-backing gate needs a ledger behind the log; this fixture proves the
    // sidecar checks, so the gate is disabled the way the verify fixtures disable it.
    process.env.DEEP_LOOP_LEDGER_BACKING_GATE = '0';
  });
  afterEach(() => {
    delete process.env.DEEP_LOOP_LEDGER_BACKING_GATE;
    fs.rmSync(base, { recursive: true, force: true });
  });

  it('warns on drift and a seal mismatch after capture, then lists the drift in the registry', () => {
    const baseline = verify('research', artifactDir, 2);
    expect(baseline.ok).toBe(true);
    expect(baseline.warnings).toBeUndefined();

    run({ loopType: 'research', artifactDir, iteration: 1, repoRoot, redactSecrets: null });
    const sidecar = JSON.parse(fs.readFileSync(path.join(artifactDir, 'evidence', 'iter-001.json'), 'utf8'));
    expect(sidecar.seal).not.toBeNull();

    // An accepted iteration's bytes are what later steps pin, so both the cited file and
    // the narrative move after capture and the warning set has to name each one.
    fs.writeFileSync(citedPath, 'alpha line\nrewritten after capture\n');
    fs.appendFileSync(path.join(artifactDir, 'iterations', 'iteration-001.md'), '\nAppended after capture.\n');

    const after = verify('research', artifactDir, 2);
    expect(after.ok).toBe(baseline.ok);
    const codes = (after.warnings ?? []).map((warning: { code?: string }) => warning.code);
    expect(codes).toContain('citation_drift');
    expect(codes).toContain('evidence_seal_mismatch');

    const { registry } = reduceResearchState(specFolder, { write: false });
    expect(registry.evidenceIntegrity?.citations).toContainEqual({
      iteration: 1,
      findingId: 'f-live',
      ref: 'src/cited.txt:1-2',
      status: 'drifted',
    });
  });
});
