// ───────────────────────────────────────────────────────────────────
// MODULE: Pi Cache Optimizer Hash-Verified Edits Tests
// ───────────────────────────────────────────────────────────────────

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { createJiti } from 'jiti';

import {
  annotateContent,
  annotateLine,
  annotateRead,
  applyEditsToLines,
  buildEditSummary,
  detectConfusedEditArgs,
  isAnnotatedLine,
  editLinesSchema,
  lineHash,
  validateEdits,
} from '#extension';

import type { HashEdit } from '#extension';

import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

// ───────────────────────────────────────────────────────────────────
// 2. LINE HASHING AND READ ANNOTATION
// ───────────────────────────────────────────────────────────────────

describe('line hashing', () => {
  test('lineHash is an 8-char hex digest, stable for identical content', () => {
    const hash = lineHash('line one');
    assert.match(hash, /^[0-9a-f]{8}$/);
    assert.equal(lineHash('line one'), hash);
    assert.notEqual(lineHash('line two'), hash);
  });

  test('lineHash ignores trailing whitespace only', () => {
    assert.equal(lineHash('line one  \t'), lineHash('line one'));
    assert.notEqual(lineHash('line one'), lineHash('line onex'));
  });
});

describe('read annotation', () => {
  const sample = ['line one', 'line two', 'line three'];

  test('annotateContent prefixes every content line with number and hash', () => {
    const annotated = annotateContent(sample.join('\n'));
    const lines = annotated.split('\n');
    assert.equal(lines.length, sample.length);
    lines.forEach((line, i) => {
      assert.match(line, /^\s{4}\d+:[0-9a-f]{8}\u2192/);
      assert.equal(line.slice(6), `${lineHash(sample[i]!)}\u2192${sample[i]}`);
      assert.equal(line.slice(0, 5), String(i + 1).padStart(5, ' '));
    });
  });

  test('annotateContent honors a read offset for the first line number', () => {
    const annotated = annotateContent('x\ny', 41);
    const lines = annotated.split('\n');
    assert.ok(lines[0]!.startsWith('   41:'));
    assert.ok(lines[1]!.startsWith('   42:'));
  });

  test('annotateContent numbers lines that look like read notices', () => {
    const content = 'a\n\n[Showing lines 1-50 of 200]\nb';
    const expected = content.split('\n').map((line, i) => annotateLine(i + 1, line));
    assert.deepEqual(annotateContent(content).split('\n'), expected);
  });

  test('annotateContent numbers a saved annotated line like any other', () => {
    const saved = annotateLine(7, 'kept');
    assert.equal(annotateContent(saved), annotateLine(1, saved));
    assert.ok(isAnnotatedLine(saved));
    assert.ok(!isAnnotatedLine('plain content'));
  });
});

describe('read line count', () => {
  const rows = Array.from({ length: 200 }, (_, i) => `row ${i + 1}`);
  const longFile = rows.join('\n');
  const ownNotice = '[edit_lines: pass line_count=99 for this file.]';
  const piNotice = '[Showing lines 1-2 of 200. Use offset=3 to continue.]';

  // `text` is what Pi 1.11.0's read tool returns for `file`. Without it the
  // read returned the whole file.
  const cases: {
    name: string;
    file: string;
    text?: string;
    startLine?: number;
    shownLines?: number;
  }[] = [
    { name: 'full read without a final newline', file: 'a\nb' },
    { name: 'full read with a final newline', file: 'a\nb\n' },
    { name: 'empty file', file: '' },
    { name: 'offset read to the end', file: 'a\nb\nc\nd\n', text: 'c\nd\n', startLine: 3 },
    {
      name: 'read cut at the line cap',
      file: longFile,
      text: `${rows.slice(0, 50).join('\n')}\n\n` +
        '[Showing lines 1-50 of 200. Use offset=51 to continue.]',
      shownLines: 50,
    },
    {
      name: 'read cut at the byte cap',
      file: longFile,
      text: `${rows.slice(40, 90).join('\n')}\n\n` +
        '[Showing lines 41-90 of 200 (50.0KB limit). Use offset=91 to continue.]',
      startLine: 41,
      shownLines: 50,
    },
    {
      name: 'limit read that stops early',
      file: longFile,
      text: `${rows.slice(9, 20).join('\n')}\n\n` +
        '[180 more lines in file. Use offset=21 to continue.]',
      startLine: 10,
      shownLines: 11,
    },
    { name: 'file ending in text like a Pi notice', file: `a\nb\n\n${piNotice}` },
    { name: 'file ending in text like the count notice', file: `a\nb\n\n${ownNotice}` },
    { name: 'file with the count notice inside', file: `a\n${ownNotice}\nb` },
  ];

  for (const { name, file, text = file, startLine, shownLines } of cases) {
    test(`${name} states the file's count`, () => {
      const total = file.split('\n').length;
      const annotated = annotateRead(text, file, startLine, shownLines);
      assert.ok(annotated.endsWith(`\n\n[edit_lines: pass line_count=${total} for this file.]`));
      // Each numbered line has to be that line of the file.
      const numbered = annotated.split('\n').filter((line) => isAnnotatedLine(line));
      assert.ok(numbered.length > 0);
      for (const line of numbered) {
        const lineNumber = Number(line.slice(0, 5));
        assert.equal(line, annotateLine(lineNumber, file.split('\n')[lineNumber - 1]!));
      }
    });
  }

  test('file lines that look like notices are numbered as content', () => {
    const file = `a\n\n${piNotice}\n${ownNotice}\nb`;
    const lines = annotateRead(file, file).split('\n').slice(0, 5);
    assert.deepEqual(lines, file.split('\n').map((line, i) => annotateLine(i + 1, line)));
  });

  test('a read that does not show the file as it is now states no count', () => {
    const more = '[1 more lines in file. Use offset=3 to continue.]';
    const tooLong = "[Line 1 is 61.0KB, exceeds 50.0KB limit. Use bash: sed -n '1p' big.txt]";
    const reads: { text: string; file: string | undefined; shownLines?: number }[] = [
      { text: 'a\nb', file: undefined },
      // A line inserted after the read: the new count would hide the shift.
      { text: 'a\nb', file: 'new\na\nb' },
      { text: 'a\nb', file: 'a\nb\nnew' },
      { text: `a\nb\n\n${more}`, file: 'new\na\nb\nc', shownLines: 2 },
      // The changed line is file text in brackets, not a notice Pi added.
      { text: 'a\nb\n\n[footer]', file: 'a\nb\n\n[changed]' },
      { text: 'a\nb\n\n[footer]', file: 'a\nb\n\nnew\n[footer]' },
      { text: `a\nb\n\n${piNotice}`, file: 'a\nb\n\n[changed]' },
      { text: `a\n${piNotice}\nc`, file: 'x\ny\nz' },
      { text: 'Read image file shot.png [image/png]', file: '\u0089PNG' },
      { text: tooLong, file: 'x'.repeat(61_000), shownLines: 0 },
    ];
    for (const { text, file, shownLines = Infinity } of reads) {
      const annotated = annotateRead(text, file, 1, shownLines);
      // The shown lines keep their own numbers and Pi's notice stays as it was.
      const expected = text.split('\n')
        .map((line, i) => (i < shownLines ? annotateLine(i + 1, line) : line));
      assert.deepEqual(annotated.split('\n'), expected);
    }
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. HASH-VERIFIED EDIT VALIDATION
// ───────────────────────────────────────────────────────────────────

describe('hash-verified edit validation', () => {
  const lines = ['zero', 'one', 'two', 'three'];

  function editFor(from: number, to: number, newText = 'replacement'): HashEdit {
    return {
      from,
      from_hash: lineHash(lines[from - 1]!),
      to,
      to_hash: lineHash(lines[to - 1]!),
      new_text: newText,
    };
  }

  test('refuses an identical line that shifted into the target position', () => {
    // The failure a content hash cannot see on its own: line 3 is one of two
    // identical closing braces, a line is inserted above, and the OTHER brace
    // now sits at line 3 hashing exactly the same.
    const before = ['section A', '}', '}', 'section B'];
    const edit: HashEdit = {
      from: 3,
      from_hash: lineHash(before[2]!),
      to: 3,
      to_hash: lineHash(before[2]!),
      new_text: 'REPLACED',
    };
    const after = ['section A', 'inserted', '}', '}', 'section B'];
    assert.equal(lineHash(after[2]!), edit.from_hash, 'precondition: the hash still matches');
    const error = validateEdits(after, [edit], before.length);
    assert.ok(error, 'the shifted line must be refused, not silently edited');
    assert.match(error!, /5 lines but the read saw 4/);
  });

  test('explains a short count that omits the final empty line after a newline', () => {
    const newlineTerminatedLines = ['one', 'two', ''];
    const error = validateEdits(newlineTerminatedLines, [], 2);
    assert.ok(error);
    assert.match(error, /final empty line at line 3 follows the file's final newline/i);
    assert.match(error, /the read numbers it too/i);
    assert.match(
      error,
      /retry with the file's count \(3\) only if the read's last numbered line was 3; otherwise use 'read' again/i,
    );
    assert.doesNotMatch(error, /inserted or removed/i);
  });

  test('keeps the generic count mismatch for files without a final newline', () => {
    const linesWithoutFinalNewline = ['one', 'two', 'three'];
    const error = validateEdits(linesWithoutFinalNewline, [], 2);
    assert.ok(error);
    assert.match(error, /3 lines but the read saw 2/);
    assert.match(error, /inserted or removed/i);
  });

  test('requires the line count so a moved line cannot be edited blind', () => {
    const error = validateEdits(lines, [editFor(2, 2)], undefined);
    assert.ok(error);
    assert.match(error!, /line_count is required/);
  });

  test('refuses an edit whose interior drifted, not just its endpoints', () => {
    const wide = ['a', 'b', 'c', 'd'];
    const edit: HashEdit = {
      from: 1,
      from_hash: lineHash('a'),
      to: 4,
      to_hash: lineHash('d'),
      new_text: 'x',
      line_hashes: [lineHash('a'), lineHash('b'), lineHash('c'), lineHash('d')],
    };
    const drifted = ['a', 'b', 'CHANGED', 'd'];
    const error = validateEdits(drifted, [edit], drifted.length);
    assert.ok(error, 'interior drift must refuse');
    assert.match(error!, /line 3 hash mismatch/);
  });

  test('accepts interior drift when the caller omits line_hashes', () => {
    // Interior hashes are opt-in: without them only the endpoints and the line count are checked.
    const wide = ['a', 'b', 'c', 'd'];
    const edit: HashEdit = {
      from: 1,
      from_hash: lineHash('a'),
      to: 4,
      to_hash: lineHash('d'),
      new_text: 'x',
    };
    const drifted = ['a', 'b', 'CHANGED', 'd'];
    assert.equal(validateEdits(drifted, [edit], wide.length), null);
  });

  test('refuses a line_hashes list that does not cover the whole range', () => {
    const wide = ['a', 'b', 'c', 'd'];
    const edit: HashEdit = {
      from: 1,
      from_hash: lineHash('a'),
      to: 4,
      to_hash: lineHash('d'),
      new_text: 'x',
      line_hashes: [lineHash('a'), lineHash('b')],
    };
    const drifted = ['a', 'b', 'CHANGED', 'd'];
    const error = validateEdits(drifted, [edit], drifted.length);
    assert.ok(error, 'a short list must refuse');
    assert.match(error!, /holds 2 hashes but lines 1\.\.4 span 4/);
    assert.equal(validateEdits(wide, [{ ...edit, from: 2, from_hash: lineHash('b'), to: 2, to_hash: lineHash('b'), line_hashes: [] }], wide.length), null);
  });

  test('accepts an edit whose endpoint hashes still match', () => {
    assert.equal(validateEdits(lines, [editFor(2, 3)], lines.length), null);
    assert.equal(validateEdits(lines, [editFor(2, 2)], lines.length), null);
  });

  test('refuses an edit whose from endpoint drifted', () => {
    const edit = editFor(2, 3);
    edit.from_hash = lineHash('something else');
    const error = validateEdits(lines, [edit], lines.length);
    assert.ok(error);
    assert.match(error!, /line 2 hash mismatch/);
  });

  test('refuses an edit whose to endpoint drifted', () => {
    const edit = editFor(1, 4);
    edit.to_hash = lineHash('drifted');
    const error = validateEdits(lines, [edit], lines.length);
    assert.ok(error);
    assert.match(error!, /line 4 hash mismatch/);
  });

  test('refusal names the drifted line, claimed hash, actual hash, and current content', () => {
    const edit = editFor(2, 3);
    edit.from_hash = 'deadbeef';
    const error = validateEdits(lines, [edit], lines.length)!;
    assert.match(error, /line 2/);
    assert.match(error, /claimed "deadbeef"/);
    assert.match(error, new RegExp(`actual "${lineHash('one')}"`));
    assert.match(error, /Current line: "one"/);
  });

  test('a near-miss hash still refuses — no fuzzy fallback', () => {
    const driftedLines = ['one', 'two!', 'three'];
    const edit: HashEdit = {
      from: 2,
      from_hash: lineHash('two'), // actual line is 'two!'
      to: 2,
      to_hash: lineHash('two!'),
      new_text: 'TWO',
    };
    const error = validateEdits(driftedLines, [edit], driftedLines.length);
    assert.ok(error);
    assert.match(error!, /line 2 hash mismatch/);
    assert.match(error!, new RegExp(`claimed "${lineHash('two')}"`));
    assert.match(error!, new RegExp(`actual "${lineHash('two!')}"`));
  });

  test('refuses out-of-range and inverted ranges', () => {
    // Range checks fire before hashes are consulted, so the hash fields are
    // placeholders and never matter for these refusals.
    const stub = (from: number, to: number): HashEdit => ({
      from,
      from_hash: '00000000',
      to,
      to_hash: '00000000',
      new_text: 'x',
    });
    assert.ok(validateEdits(lines, [stub(0, 2)], lines.length));
    assert.ok(validateEdits(lines, [stub(5, 5)], lines.length));
    assert.ok(validateEdits(lines, [stub(3, 2)], lines.length));
  });

  test('refuses overlapping edits', () => {
    assert.ok(validateEdits(lines, [editFor(1, 2), editFor(2, 3)], lines.length));
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. EDIT APPLICATION
// ───────────────────────────────────────────────────────────────────

describe('edit application', () => {
  test('an unchanged target applies normally', () => {
    const lines = ['a', 'b', 'c', 'd'];
    const edits: HashEdit[] = [
      { from: 2, from_hash: lineHash('b'), to: 3, to_hash: lineHash('c'), new_text: 'B\nC' },
    ];
    assert.deepEqual(applyEditsToLines(lines, edits), ['a', 'B', 'C', 'd']);
  });

  test('multiple edits keep their line numbers via reverse-order application', () => {
    const lines = ['a', 'b', 'c', 'd'];
    const edits: HashEdit[] = [
      { from: 1, from_hash: lineHash('a'), to: 1, to_hash: lineHash('a'), new_text: 'A' },
      { from: 4, from_hash: lineHash('d'), to: 4, to_hash: lineHash('d'), new_text: 'D' },
    ];
    assert.deepEqual(applyEditsToLines(lines, edits), ['A', 'b', 'c', 'D']);
  });

  test('buildEditSummary reports counts', () => {
    const edits: HashEdit[] = [
      { from: 2, from_hash: 'a', to: 3, to_hash: 'b', new_text: 'x\ny' },
    ];
    assert.equal(
      buildEditSummary(edits, 'target.txt'),
      'Successfully applied 1 edit to target.txt (2 lines replaced, 2 lines added).',
    );
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. ARGUMENT DISAMBIGUATION
// ───────────────────────────────────────────────────────────────────

describe('edit_lines argument disambiguation', () => {
  test('detects the sibling edit tool vocabulary', () => {
    const error = detectConfusedEditArgs({ path: 'x.ts', oldText: 'a', newText: 'b' });
    assert.ok(error);
    assert.match(error!, /edit_lines/);
    assert.match(error!, /oldText/);
  });

  test('does not flag a valid edits array', () => {
    assert.equal(detectConfusedEditArgs({ path: 'x.ts', edits: [] }), null);
    assert.equal(detectConfusedEditArgs(null), null);
  });
});

// ───────────────────────────────────────────────────────────────────
// 6. REGISTERED HOOK AND TOOL (END TO END)
// ───────────────────────────────────────────────────────────────────

/**
 * Register the real extension against a fake host and capture the hash-verified
 * editing hook and tool.
 *
 * A fresh module instance per capture keeps extension state isolated between
 * tests; interopDefault: false exposes the raw default export instead of
 * jiti's interop wrapper. The annotation hook is registered before the
 * retry-loop guard's tool_result handler, so the first captured tool_result
 * handler is the annotation hook.
 */
async function captureHashVerifiedEditing() {
  type Hook = (event: any, ctx: any) => unknown;
  const hooksByName = new Map<string, Hook[]>();
  let registeredTool: {
    name: string;
    description: string;
    promptGuidelines?: string[];
    execute: (
      toolCallId: string,
      params: Record<string, unknown>,
      signal: AbortSignal | undefined,
      onUpdate: unknown,
      ctx: { cwd?: string },
    ) => Promise<{ content: { type: string; text?: string }[]; isError?: boolean }>;
  } | undefined;
  const jiti = createJiti(join(process.cwd(), 'tests', 'hash-verified-edits.test.ts'), {
    interopDefault: false,
    moduleCache: false,
  });
  const freshModule = await jiti.import<typeof import('../index.ts')>(
    join(process.cwd(), 'index.ts'),
  );
  const pi = {
    on(type: string, hook: Hook) {
      const list = hooksByName.get(type) ?? [];
      list.push(hook);
      hooksByName.set(type, list);
    },
    registerCommand() {},
    registerTool(tool: unknown) {
      registeredTool = tool as typeof registeredTool;
    },
  } as unknown as ExtensionAPI;
  freshModule.default(pi);
  const toolResultHandlers = hooksByName.get('tool_result') ?? [];
  assert.ok(toolResultHandlers.length >= 1, 'tool_result handler registered');
  assert.ok(registeredTool, 'edit_lines tool registered');
  return { annotationHook: toolResultHandlers[0]!, editLinesTool: registeredTool! };
}

describe('read annotation hook', () => {
  test('annotates a read result with per-line hashes', async () => {
    const { annotationHook } = await captureHashVerifiedEditing();
    const result = await annotationHook(
      {
        toolName: 'read',
        isError: false,
        input: {},
        content: [{ type: 'text', text: 'hello\nworld' }],
        details: undefined,
      },
      {},
    );
    const text =
      (result as { content: { type: string; text?: string }[] }).content[0]?.text ?? '';
    assert.match(text, /^\s{4}1:[0-9a-f]{8}\u2192hello\n\s{4}2:[0-9a-f]{8}\u2192world$/);
    assert.equal(text.split('\n')[0]!.slice(6, 14), lineHash('hello'));
  });

  /** Run one read through the hook. `text` is what Pi 1.11.0 returns for `input`. */
  async function hookText(
    hook: (event: any, ctx: any) => unknown,
    text: string,
    options: { cwd?: string; input?: Record<string, unknown>; toolCallId?: string } = {},
  ): Promise<string> {
    const { cwd, input = { path: 'target.txt' }, toolCallId = 'call-1' } = options;
    const event = {
      toolName: 'read', toolCallId, isError: false, input, details: undefined,
      content: [{ type: 'text', text }],
    };
    const result = await hook(event, { cwd }) as { content: { text?: string }[] } | undefined;
    return result?.content[0]?.text ?? text;
  }

  test('a second copy of the hook leaves a finished read alone', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'pi-hash-read-'));
    try {
      const target = join(tempDir, 'target.txt');
      await writeFile(target, 'a\nb', 'utf8');
      const first = (await captureHashVerifiedEditing()).annotationHook;
      const second = (await captureHashVerifiedEditing()).annotationHook;
      const once = await hookText(first, 'a\nb', { cwd: tempDir });
      assert.ok(once.endsWith('line_count=2 for this file.]'));
      assert.equal(await hookText(second, once, { cwd: tempDir }), once);
      // The file moves on between the two copies.
      await writeFile(target, 'new', 'utf8');
      assert.equal(await hookText(second, once, { cwd: tempDir }), once);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  test('a file that is a saved annotated read is numbered when it just changed', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'pi-hash-read-'));
    try {
      const { annotationHook } = await captureHashVerifiedEditing();
      await writeFile(join(tempDir, 'target.txt'), 'a\nb', 'utf8');
      const saved = await hookText(annotationHook, 'a\nb', { cwd: tempDir, toolCallId: 'call-2' });
      const annotated = await hookText(annotationHook, saved, { cwd: tempDir, toolCallId: 'call-3' });
      assert.equal(annotated, annotateContent(saved));
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  test('a negative limit numbers the lines Pi takes from the end', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'pi-hash-read-'));
    try {
      await writeFile(join(tempDir, 'target.txt'), 'a\nb\nc\nd', 'utf8');
      const { annotationHook } = await captureHashVerifiedEditing();
      const count = '\n\n[edit_lines: pass line_count=4 for this file.]';
      const reads = [
        // Lines 1 to 3 of 4, and Pi's notice counts from where the slice ended.
        { input: { limit: -1 }, shown: 'a\nb\nc', notice: '[5 more lines in file. Use offset=0 to continue.]', start: 1 },
        { input: { limit: -1.5 }, shown: 'a\nb\nc', notice: '[5.5 more lines in file. Use offset=-0.5 to continue.]', start: 1 },
        { input: { offset: 2, limit: -2 }, shown: 'b\nc', notice: '[5 more lines in file. Use offset=0 to continue.]', start: 2 },
      ];
      for (const [index, { input, shown, notice, start }] of reads.entries()) {
        const annotated = await hookText(annotationHook, `${shown}\n\n${notice}`, {
          cwd: tempDir, input: { path: 'target.txt', ...input }, toolCallId: `negative-${index}`,
        });
        assert.equal(annotated, `${annotateContent(shown, start)}\n\n${notice}${count}`);
      }
      // These ranges hold no line, so there is nothing to number.
      const empty = [
        { input: { offset: 4, limit: -1 }, text: '\n\n[2 more lines in file. Use offset=3 to continue.]' },
        { input: { offset: 2, limit: -1.5 }, text: '\n\n[4.5 more lines in file. Use offset=0.5 to continue.]' },
      ];
      for (const { input, text } of empty) {
        const options = { cwd: tempDir, input: { path: 'target.txt', ...input } };
        assert.equal(await hookText(annotationHook, text, options), text);
      }
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  test('states the count of the file on disk', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'pi-hash-read-'));
    try {
      await writeFile(join(tempDir, 'target.txt'), 'one\ntwo\nthree\n', 'utf8');
      const { annotationHook } = await captureHashVerifiedEditing();
      // Pi reads from line 2 for an offset of 2.5.
      const result = await annotationHook(
        {
          toolName: 'read',
          isError: false,
          input: { path: 'target.txt', offset: 2.5 },
          content: [{ type: 'text', text: 'two\nthree\n' }],
          details: undefined,
        },
        { cwd: tempDir },
      );
      const text =
        (result as { content: { type: string; text?: string }[] }).content[0]?.text ?? '';
      assert.ok(text.startsWith('    2:'));
      assert.ok(text.endsWith('\n\n[edit_lines: pass line_count=4 for this file.]'));
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  test('takes the shown lines from the range and the details, not from the text', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'pi-hash-range-'));
    try {
      const { annotationHook } = await captureHashVerifiedEditing();
      const more = '[2 more lines in file. Use offset=3 to continue.]';
      const cut = '[Showing lines 1-2 of 4. Use offset=3 to continue.]';
      const truncation = { truncated: true, outputLines: 2 };
      const reads = [
        { file: 'a\nb\nc\nd', text: `a\nb\n\n${more}`, input: { limit: 2 }, shown: 2 },
        // Pi shows lines 1 to 3 for this fractional range.
        {
          file: 'a\nb\nc\nd\ne',
          text: `a\nb\nc\n\n${more}`,
          input: { offset: 1.5, limit: 2.5 },
          shown: 3,
        },
        { file: 'a\nb\nc\nd', text: `a\nb\n\n${cut}`, input: {}, details: { truncation }, shown: 2 },
        // The same text as file content: the read stopped nowhere, so all four lines are shown.
        { file: `a\nb\n\n${more}`, text: `a\nb\n\n${more}`, input: { limit: 9 }, shown: 4 },
        { file: 'a\nb\nc\nd', text: '\n\n[4 more lines in file. Use offset=1 to continue.]', input: { limit: 0 }, shown: 0 },
      ];
      for (const { file, text, input, details, shown } of reads) {
        await writeFile(join(tempDir, 'target.txt'), file, 'utf8');
        const result = await annotationHook(
          {
            toolName: 'read',
            isError: false,
            input: { path: 'target.txt', ...input },
            content: [{ type: 'text', text }],
            details,
          },
          { cwd: tempDir },
        ) as { content: { text?: string }[] } | undefined;
        const annotated = result?.content[0]?.text ?? text;
        assert.equal(annotated.split('\n').filter((line) => isAnnotatedLine(line)).length, shown);
        const count = `[edit_lines: pass line_count=${file.split('\n').length} for this file.]`;
        assert.equal(annotated.endsWith(count), shown > 0);
      }
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  test('passes through error results and non-read tools', async () => {
    const { annotationHook } = await captureHashVerifiedEditing();
    const errorResult = await annotationHook(
      { toolName: 'read', isError: true, content: [{ type: 'text', text: 'boom' }] },
      {},
    );
    assert.equal(errorResult, undefined);
    const grepResult = await annotationHook(
      { toolName: 'grep', isError: false, content: [{ type: 'text', text: 'x' }] },
      {},
    );
    assert.equal(grepResult, undefined);
  });
});

describe('edit_lines tool end to end', () => {
  test('tool text says to copy line_count and never to count', async () => {
    const { editLinesTool } = await captureHashVerifiedEditing();
    const schemaText = editLinesSchema.properties.line_count.description;
    const guidelines = (editLinesTool.promptGuidelines ?? []).join('\n');
    const confused = detectConfusedEditArgs({ path: 'a', oldText: 'x', newText: 'y' }) ?? '';
    for (const text of [schemaText, guidelines]) {
      assert.match(text, /required/i);
      assert.match(text, /copy/i);
      assert.doesNotMatch(text, /count it/i);
    }
    // The examples are what a model imitates, so each must carry the field.
    for (const text of [editLinesTool.description, confused]) {
      assert.match(text, /"path": "lib\/foo\.ex", "line_count": \d+, "edits"/);
    }
  });

  test('refuses a call that leaves line_count out', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'pi-hash-edit-nocount-'));
    try {
      const file = join(tempDir, 'target.txt');
      await writeFile(file, 'one\ntwo', 'utf8');
      const { editLinesTool } = await captureHashVerifiedEditing();
      const hash = lineHash('two');
      const result = await editLinesTool.execute(
        'c1',
        {
          path: file,
          edits: [{ from: 2, from_hash: hash, to: 2, to_hash: hash, new_text: 'TWO' }],
        },
        undefined,
        undefined,
        { cwd: tempDir },
      );
      assert.equal(result.isError, true);
      assert.match(result.content[0]?.text ?? '', /line_count is required/);
      assert.equal(await readFile(file, 'utf8'), 'one\ntwo');
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  test('applies an edit against an unchanged target', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'pi-hash-edit-ok-'));
    try {
      const file = join(tempDir, 'target.txt');
      await writeFile(file, 'one\ntwo\nthree', 'utf8');
      const { editLinesTool } = await captureHashVerifiedEditing();
      const result = await editLinesTool.execute(
        'c1',
        {
          path: file,
          line_count: 3,
          edits: [
            {
              from: 2,
              from_hash: lineHash('two'),
              to: 2,
              to_hash: lineHash('two'),
              new_text: 'TWO',
            },
          ],
        },
        undefined,
        undefined,
        { cwd: tempDir },
      );
      assert.equal(result.isError, undefined);
      const text = result.content.map((c) => c.text ?? '').join('\n');
      assert.match(text, /Successfully applied 1 edit/);
      assert.equal(await readFile(file, 'utf8'), 'one\nTWO\nthree');
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  test('refuses when the target drifted between read and write', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'pi-hash-edit-drift-'));
    try {
      const file = join(tempDir, 'target.txt');
      await writeFile(file, 'one\ntwo\nthree', 'utf8');
      // The model "read" the file and built hashes for line 2 = 'two'.
      const { editLinesTool } = await captureHashVerifiedEditing();
      // The file drifts before the edit applies.
      await writeFile(file, 'one\ntwo!\nthree', 'utf8');
      const result = await editLinesTool.execute(
        'c1',
        {
          path: file,
          line_count: 3,
          edits: [
            {
              from: 2,
              from_hash: lineHash('two'),
              to: 2,
              to_hash: lineHash('two'),
              new_text: 'TWO',
            },
          ],
        },
        undefined,
        undefined,
        { cwd: tempDir },
      );
      assert.equal(result.isError, true);
      const text = result.content.map((c) => c.text ?? '').join('\n');
      // The refusal names what drifted: line, claimed vs actual hash, content.
      assert.match(text, /line 2 hash mismatch/);
      assert.match(text, new RegExp(`claimed "${lineHash('two')}"`));
      assert.match(text, new RegExp(`actual "${lineHash('two!')}"`));
      assert.match(text, /Current line: "two!"/);
      // The drifted file is untouched.
      assert.equal(await readFile(file, 'utf8'), 'one\ntwo!\nthree');
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  test('a near-miss hash still refuses through the tool — no fuzzy fallback', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'pi-hash-edit-near-'));
    try {
      const file = join(tempDir, 'target.txt');
      await writeFile(file, 'one\ntwo!\nthree', 'utf8');
      const { editLinesTool } = await captureHashVerifiedEditing();
      const result = await editLinesTool.execute(
        'c1',
        {
          path: file,
          line_count: 3,
          edits: [
            {
              from: 2,
              from_hash: lineHash('two'), // near miss: actual is 'two!'
              to: 2,
              to_hash: lineHash('two!'),
              new_text: 'TWO',
            },
          ],
        },
        undefined,
        undefined,
        { cwd: tempDir },
      );
      assert.equal(result.isError, true);
      const text = result.content.map((c) => c.text ?? '').join('\n');
      assert.match(text, /line 2 hash mismatch/);
      assert.equal(await readFile(file, 'utf8'), 'one\ntwo!\nthree');
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  test('corrects a confused edit-vocabulary call', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'pi-hash-edit-confused-'));
    try {
      const file = join(tempDir, 'target.txt');
      await writeFile(file, 'one\ntwo\nthree', 'utf8');
      const { editLinesTool } = await captureHashVerifiedEditing();
      const result = await editLinesTool.execute(
        'c1',
        { path: file, oldText: 'two', newText: 'TWO' },
        undefined,
        undefined,
        { cwd: tempDir },
      );
      assert.equal(result.isError, true);
      const text = result.content.map((c) => c.text ?? '').join('\n');
      assert.match(text, /edit_lines received `oldText`\/`newText`/);
      assert.equal(await readFile(file, 'utf8'), 'one\ntwo\nthree');
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
