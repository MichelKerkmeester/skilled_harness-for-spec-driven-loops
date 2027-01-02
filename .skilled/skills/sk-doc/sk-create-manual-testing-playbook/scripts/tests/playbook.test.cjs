#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Playbook Tool Tests
// ───────────────────────────────────────────────────────────────────
'use strict';

// Tests for playbook.cjs. Each rule of the tool gets one case that fails when
// the rule is removed. The suite builds small fixture packages in temporary
// repositories and runs the tool as a program, the way a writer runs it. The
// tool runs in place from the real scripts folder, with the real assets and
// the real validator beside it, because the skill always travels whole.
//
// Run from the scripts folder: node --test tests/playbook.test.cjs
// Set PLAYBOOK_TOOL_SRC to a full copy of the skill tree to watch a case fail
// against a mutated copy, which proves the case guards its rule.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const SRC = process.env.PLAYBOOK_TOOL_SRC || null;
const SCRIPTS_DIR = path.resolve(__dirname, '..');
const SKILL_DIR = path.resolve(__dirname, '..', '..');
const CATALOG_SCRIPTS_DIR = path.resolve(SKILL_DIR, '..', 'sk-create-skill', 'scripts');
const TMP = fs.realpathSync(os.tmpdir());
const ROOT_REL = 'skills/pkg-a/manual-testing-playbook/manual-testing-playbook.md';
const FIRST_REL = 'skills/pkg-a/manual-testing-playbook/cat-one/first.md';
const SECOND_REL = 'skills/pkg-a/manual-testing-playbook/cat-one/second.md';
const CATALOG_REL = 'skills/pkg-a/references/feature-catalog/features--one.md';

// ── the tool under test, in place or from a full skill tree copy ──

let toolDirCache = null;

function toolDir() {
  if (toolDirCache) return toolDirCache;
  if (SRC) {
    // PLAYBOOK_TOOL_SRC names a full copy of the skill tree for the mutation run.
    const root = fs.mkdtempSync(path.join(TMP, 'pb-tool-'));
    const dir = path.join(root, 'skill');
    fs.cpSync(SRC, dir, { recursive: true });
    toolDirCache = path.join(dir, 'scripts');
  } else {
    // The tool runs in place from the real scripts folder.
    toolDirCache = SCRIPTS_DIR;
  }
  return toolDirCache;
}

const toolPath = () => path.join(toolDir(), 'playbook.cjs');
const tool = require(toolPath());

// Copy the real catalog.py and its sibling modules into a fixture repository,
// so the facts and sync sides of the tool call the real catalog tool. The
// validator imports the shared sk-doc scripts, so those travel too.
const SHARED_SCRIPTS_DIR = path.resolve(SKILL_DIR, '..', 'shared', 'scripts');

function copyCatalogScripts(repo) {
  const target = path.join(repo, 'skills', 'sk-doc', 'sk-create-skill', 'scripts');
  fs.mkdirSync(target, { recursive: true });
  for (const name of fs.readdirSync(CATALOG_SCRIPTS_DIR)) {
    if (name.endsWith('.py')) fs.copyFileSync(path.join(CATALOG_SCRIPTS_DIR, name), path.join(target, name));
  }
  const sharedTarget = path.join(repo, 'skills', 'sk-doc', 'shared', 'scripts');
  fs.mkdirSync(sharedTarget, { recursive: true });
  for (const name of fs.readdirSync(SHARED_SCRIPTS_DIR)) {
    if (name.endsWith('.py')) fs.copyFileSync(path.join(SHARED_SCRIPTS_DIR, name), path.join(sharedTarget, name));
  }
}

// ── small helpers ──────────────────────────────────────────────────

function git(cwd, args) {
  const done = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (done.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${done.stderr}`);
  return done.stdout;
}

function buildRepo(files) {
  const repo = fs.mkdtempSync(path.join(TMP, 'pb-repo-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(repo, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  git(repo, ['init', '-q', '-b', 'main']);
  git(repo, ['add', '-A']);
  git(repo, ['-c', 'user.name=fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'fixture']);
  return { repo, skills: path.join(repo, 'skills') };
}

function run(repo, args, options = {}) {
  const full = [...args];
  if (!options.noRoots) full.push('--repo-root', repo.repo, '--skills-root', repo.skills);
  const done = spawnSync(process.execPath, [toolPath(), ...full], {
    cwd: options.cwd || repo.repo,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  return { code: done.status, out: done.stdout || '', err: done.stderr || '' };
}

const read = (repo, rel) => fs.readFileSync(path.join(repo.repo, rel), 'utf8');
const write = (repo, rel, text) => fs.writeFileSync(path.join(repo.repo, rel), text);

// ── fixture texts ──────────────────────────────────────────────────

const P1 = 'Do the first thing.';
const P2 = 'Do the second thing.';
const P3 = 'Do the third thing.';

// One scenario file that satisfies the package validator, so the only faults
// a case sees are the ones the case plants.
function scenarioText(spec) {
  const { id, name, description, prompt, probe = '', extra = '' } = spec;
  return `---
title: "${id} -- ${name}"
description: "${description}"
id: ${id}
version: 1.0.0.0
---

# ${id} -- ${name}

## 1. OVERVIEW

This scenario proves the fixture package can be executed by an operator.${probe}

## 2. SCENARIO CONTRACT

- Operator prompt: \`${prompt}\`
- Expected signals: the command exits zero and the result is observable.
- Pass/fail: PASS if the result is observable; FAIL if it is not.

## 3. TEST EXECUTION

### Exact Command Sequence

1. \`node --version\`

### Expected Signals

The command emits a version.

### Evidence

Capture the command transcript and the final operator verdict.

### Pass / Fail Criteria

- PASS if the signal is present.
- FAIL if the signal is absent.

### Failure Triage

1. Check that Node is available.

| Feature ID | Feature Name | Scenario Name / Objective | Exact Prompt | Exact Command Sequence | Expected Signals | Evidence | Pass/Fail Criteria | Failure Triage |
|---|---|---|---|---|---|---|---|---|
| ${id} | ${name} | Prove the fixture contract | \`${prompt}\` | \`node --version\` | Version output | Command transcript | PASS if present; FAIL otherwise | Check Node. |

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [Root playbook](../manual-testing-playbook.md) | Root directory page |
${extra}
## 5. SOURCE METADATA

- Group: cat-one
- Playbook ID: ${id}
- Canonical root source: \`manual-testing-playbook.md\`
`;
}

function entry(id, name, prompt, file) {
  return `### ${id} | ${name}

#### Description

Prompt: \`${prompt}\`

> **Feature File:** [${id}](${file})`;
}

function minimalEntry(id, name, file) {
  return `### ${id} | ${name}

> **Feature File:** [${id}](${file})`;
}

function rootText(body) {
  return `---
title: "Fixture playbook"
description: "A small package for the playbook tool tests."
version: 1.0.0.0
---

# Fixture playbook

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its outcome is saved with \`record-playbook-run.cjs\`.

${body}
`;
}

function category(count, entries) {
  return `## Category one

${count}

${entries}`;
}

function cleanRoot() {
  return rootText(category('This category covers 2 scenarios.',
    entry('FX-001', 'First scenario', P1, 'cat-one/first.md') + '\n\n' + entry('FX-002', 'Second scenario', P2, 'cat-one/second.md')));
}

function standardFiles(root = cleanRoot(), extra = {}) {
  const files = { [ROOT_REL]: root };
  files[FIRST_REL] = scenarioText({
    id: 'FX-001', name: 'First scenario', description: 'Checks the first thing.', prompt: P1, ...extra.first,
  });
  files[SECOND_REL] = scenarioText({
    id: 'FX-002', name: 'Second scenario', description: 'Checks the second thing.', prompt: P2, ...extra.second,
  });
  return files;
}

function secondPackageFiles() {
  return {
    'skills/pkg-b/manual-testing-playbook/manual-testing-playbook.md': rootText(category('This category covers 1 scenario.',
      entry('FX-001', 'Only scenario', P1, 'cat-one/only.md'))),
    'skills/pkg-b/manual-testing-playbook/cat-one/only.md': scenarioText({
      id: 'FX-001', name: 'Only scenario', description: 'Checks the only thing.', prompt: P1,
    }),
  };
}

const CATALOG_STUB = 'import sys\nprint("catalog-stub " + " ".join(sys.argv[1:]))\nsys.exit(0)\n';
const CATALOG_QUIET = '# Features one\n\n## First feature\n\nNo scenario names this feature yet.\n';

// ── check ──────────────────────────────────────────────────────────

test('check prints one line when a package is current', () => {
  const repo = buildRepo(standardFiles());
  const done = run(repo, ['check', 'pkg-a']);
  assert.equal(done.code, 0);
  assert.equal(done.out, 'check: all current (1 package)\n');
});

test('check names a wrong count with its file, line and repair command', () => {
  const repo = buildRepo(standardFiles(cleanRoot().replace('covers 2 scenarios', 'covers 5 scenarios')));
  const seen = run(repo, ['check', 'pkg-a']);
  assert.equal(seen.code, 1);
  assert.match(seen.out, /manual-testing-playbook\.md:\d+: count sentence says 5 scenarios but the category holds 2 fix: node \S*playbook\.cjs sync pkg-a --write/);
  assert.equal(run(repo, ['sync', 'pkg-a', '--write']).code, 0);
  assert.match(read(repo, ROOT_REL), /covers 2 scenarios/);
  assert.equal(run(repo, ['check', 'pkg-a']).code, 0);
});

test('sync makes a singular count agree with its category', () => {
  const files = { [ROOT_REL]: rootText(category('This category covers 2 scenarios.', entry('FX-001', 'First scenario', P1, 'cat-one/first.md'))) };
  files[FIRST_REL] = scenarioText({ id: 'FX-001', name: 'First scenario', description: 'Checks the first thing.', prompt: P1 });
  const repo = buildRepo(files);
  const seen = run(repo, ['check', 'pkg-a']);
  assert.equal(seen.code, 1);
  assert.match(seen.out, /count sentence says 2 scenarios but the category holds 1/);
  assert.equal(run(repo, ['sync', 'pkg-a', '--write']).code, 0);
  const text = read(repo, ROOT_REL);
  assert.match(text, /covers 1 scenario\./);
  assert.doesNotMatch(text, /covers 1 scenarios/);
  assert.equal(run(repo, ['check', 'pkg-a']).code, 0);
});

test('check names a prompt copy that differs from the contract prompt', () => {
  const root = cleanRoot().replace('Prompt: `' + P1 + '`', 'Prompt: `Do the wrong thing.`');
  const repo = buildRepo(standardFiles(root));
  const seen = run(repo, ['check', 'pkg-a']);
  assert.equal(seen.code, 1);
  assert.match(seen.out, /manual-testing-playbook\.md:\d+: prompt copy differs from the scenario contract prompt fix: node \S*playbook\.cjs sync pkg-a --write/);
  assert.equal(run(repo, ['sync', 'pkg-a', '--write']).code, 0);
  assert.ok(read(repo, ROOT_REL).includes('Prompt: `' + P1 + '`'));
  assert.equal(run(repo, ['check', 'pkg-a']).code, 0);
});

test('sync removes an entry whose file is gone', () => {
  const root = rootText(category('This category covers 2 scenarios.',
    entry('FX-001', 'First scenario', P1, 'cat-one/first.md') + '\n\n'
    + entry('FX-002', 'Second scenario', P2, 'cat-one/second.md') + '\n\n'
    + minimalEntry('FX-009', 'Gone scenario', 'cat-one/gone.md')));
  const repo = buildRepo(standardFiles(root));
  const seen = run(repo, ['check', 'pkg-a']);
  assert.equal(seen.code, 1);
  assert.match(seen.out, /INDEX_PHANTOM_FILE/);
  assert.match(seen.out, /fix: node \S*playbook\.cjs sync pkg-a --write/);
  assert.equal(run(repo, ['sync', 'pkg-a', '--write']).code, 0);
  const text = read(repo, ROOT_REL);
  assert.ok(!text.includes('FX-009'));
  assert.ok(!text.includes('gone.md'));
  assert.equal(run(repo, ['check', 'pkg-a']).code, 0);
});

test('sync gives a scenario no entry names the entry its neighbours have', () => {
  const root = rootText(category('This category covers 3 scenarios.',
    entry('FX-001', 'First scenario', P1, 'cat-one/first.md') + '\n\n' + entry('FX-002', 'Second scenario', P2, 'cat-one/second.md')));
  const files = standardFiles(root);
  files['skills/pkg-a/manual-testing-playbook/cat-one/third.md'] = scenarioText({
    id: 'FX-003', name: 'Third scenario', description: 'Checks the third thing.', prompt: P3,
  });
  const repo = buildRepo(files);
  const seen = run(repo, ['check', 'pkg-a']);
  assert.equal(seen.code, 1);
  assert.match(seen.out, /INDEX_ORPHAN_FILE/);
  assert.match(seen.out, /fix: node \S*playbook\.cjs sync pkg-a --write/);
  assert.equal(run(repo, ['sync', 'pkg-a', '--write']).code, 0);
  const text = read(repo, ROOT_REL);
  assert.ok(text.includes('### FX-003 | Third scenario'));
  assert.ok(text.includes('> **Feature File:** [FX-003](cat-one/third.md)'));
  assert.equal(run(repo, ['check', 'pkg-a']).code, 0);
});

test('check names a catalog mention no scenario answers and sync writes the back link', () => {
  const files = standardFiles();
  files[CATALOG_REL] = '# Features one\n\n## First feature\n\nThe contract lives in `manual-testing-playbook/cat-one/first.md`.\n';
  files['skills/sk-doc/sk-create-skill/scripts/catalog.py'] = CATALOG_STUB;
  const repo = buildRepo(files);
  const seen = run(repo, ['check', 'pkg-a']);
  assert.equal(seen.code, 1);
  assert.match(seen.out, /catalog names cat-one\/first\.md but the scenario names no catalog feature back fix: node \S*playbook\.cjs sync pkg-a --write/);
  assert.equal(run(repo, ['sync', 'pkg-a', '--write']).code, 0);
  const scenario = read(repo, FIRST_REL);
  assert.ok(scenario.includes('| [First feature](../../references/feature-catalog/features--one.md#first-feature) | Matching feature catalog entry |'));
  assert.equal(run(repo, ['check', 'pkg-a']).code, 0);
});

// ── sync guards ────────────────────────────────────────────────────

test('sync writes nothing while two files carry one ID', () => {
  const files = standardFiles();
  files['skills/pkg-a/manual-testing-playbook/cat-one/duplicate.md'] = scenarioText({
    id: 'FX-001', name: 'Duplicate scenario', description: 'Checks the duplicate.', prompt: P1,
  });
  const repo = buildRepo(files);
  const before = read(repo, ROOT_REL);
  const seen = run(repo, ['check', 'pkg-a']);
  assert.equal(seen.code, 1);
  assert.match(seen.out, /two files carry one ID FX-001/);
  const fixed = run(repo, ['sync', 'pkg-a', '--write']);
  assert.equal(fixed.code, 2);
  assert.match(fixed.err, /writes nothing while two files carry one ID/);
  assert.equal(read(repo, ROOT_REL), before);
  assert.ok(fs.existsSync(path.join(repo.repo, 'skills/pkg-a/manual-testing-playbook/cat-one/duplicate.md')));
});

test('sync refuses a root whose index markers are broken', () => {
  const root = cleanRoot().replace('## Category one', '<!-- playbook-index:start, written by playbook.cjs sync -->\n\n## Category one');
  const repo = buildRepo(standardFiles(root));
  const before = read(repo, ROOT_REL);
  const seen = run(repo, ['check', 'pkg-a']);
  assert.equal(seen.code, 1);
  assert.match(seen.out, /markers stand twice or only once/);
  const fixed = run(repo, ['sync', 'pkg-a', '--write']);
  assert.equal(fixed.code, 2);
  assert.match(fixed.err, /markers stand twice or only once/);
  assert.equal(read(repo, ROOT_REL), before);
});

test('an old root stays byte for byte the same and gains no block', () => {
  const repo = buildRepo(standardFiles());
  const before = read(repo, ROOT_REL);
  assert.ok(!before.includes('playbook-index:start'));
  const quiet = run(repo, ['sync', 'pkg-a']);
  assert.equal(quiet.code, 0);
  assert.equal(quiet.out, 'sync: pkg-a is current\n');
  assert.equal(run(repo, ['sync', 'pkg-a', '--write']).code, 0);
  assert.equal(read(repo, ROOT_REL), before);
});

test('sync without --write writes nothing and exits 1 when a part is not current', () => {
  const repo = buildRepo(standardFiles(cleanRoot().replace('covers 2 scenarios', 'covers 5 scenarios')));
  const before = read(repo, ROOT_REL);
  const done = run(repo, ['sync', 'pkg-a']);
  assert.equal(done.code, 1);
  assert.match(done.out, /sync: would repair \S*manual-testing-playbook\.md/);
  assert.equal(read(repo, ROOT_REL), before);
});

// ── the generated index block ──────────────────────────────────────

test('sync adds the generated index block only when --index approves it', () => {
  const repo = buildRepo(standardFiles());
  assert.equal(run(repo, ['sync', 'pkg-a', '--index', '--write']).code, 0);
  const text = read(repo, ROOT_REL);
  assert.ok(text.includes('<!-- playbook-index:start, written by playbook.cjs sync -->'));
  assert.ok(text.includes('<!-- playbook-index:end -->'));
  assert.ok(text.includes('| Category | ID | Name | What it checks | Style |'));
  assert.ok(text.includes('| cat-one | FX-001 | [First scenario](cat-one/first.md) | Checks the first thing. | single |'));
  assert.ok(text.includes('| cat-one | FX-002 | [Second scenario](cat-one/second.md) | Checks the second thing. | single |'));
  assert.ok(text.includes('Scenarios: 2 across 1 categories. Next free ID: FX-003.'));
  assert.equal(run(repo, ['check', 'pkg-a']).code, 0);
});

test('the index drops the filler a description opens with', () => {
  const files = standardFiles();
  const swap = (from, to) => { files[FIRST_REL] = files[FIRST_REL].replace(from, to); };
  swap('Checks the first thing.', 'This scenario validates the count for `FX-001`. It focuses on confirming `demo \\"x\\"` returns a count.');
  const second = 'skills/pkg-a/manual-testing-playbook/cat-one/second.md';
  files[second] = files[second].replace('Checks the second thing.', 'This scenario proves that a stop leaves nothing behind.');
  const repo = buildRepo(files);
  assert.equal(run(repo, ['sync', 'pkg-a', '--index', '--write']).code, 0);
  const text = read(repo, ROOT_REL);
  assert.ok(text.includes('| `demo "x"` returns a count. | single |'));
  assert.ok(text.includes('| A stop leaves nothing behind. | single |'));
  assert.equal(tool.shortenDescription('This scenario validates notion_move-page by moving a page.'), 'notion_move-page by moving a page.');
});

test('index rows follow the root order and new scenarios follow by ID', () => {
  const root = rootText(category('This category covers 3 scenarios.',
    entry('FX-002', 'Second scenario', P2, 'cat-one/second.md') + '\n\n' + entry('FX-001', 'First scenario', P1, 'cat-one/first.md')));
  const files = standardFiles(root);
  files['skills/pkg-a/manual-testing-playbook/cat-one/third.md'] = scenarioText({
    id: 'FX-003', name: 'Third scenario', description: 'Checks the third thing.', prompt: P3,
  });
  const repo = buildRepo(files);
  assert.equal(run(repo, ['sync', 'pkg-a', '--index', '--write']).code, 0);
  const text = read(repo, ROOT_REL);
  const block = text.slice(text.indexOf('<!-- playbook-index:start'), text.indexOf('<!-- playbook-index:end -->'));
  const ids = [...block.matchAll(/^\| cat-one \| (FX-\d+) \|/gm)].map((m) => m[1]);
  assert.deepEqual(ids, ['FX-002', 'FX-001', 'FX-003']);
  assert.equal(run(repo, ['check', 'pkg-a']).code, 0);
});

test('sync rewrites a generated block that is not current', () => {
  const stale = `<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| cat-one | FX-001 | [First scenario](cat-one/first.md) | Wrong text. | single |

Scenarios: 9 across 9 categories.
<!-- playbook-index:end -->`;
  const root = cleanRoot().replace('## Category one', stale + '\n\n## Category one');
  const repo = buildRepo(standardFiles(root));
  const seen = run(repo, ['check', 'pkg-a']);
  assert.equal(seen.code, 1);
  assert.match(seen.out, /the generated index block is not current/);
  assert.equal(run(repo, ['sync', 'pkg-a', '--write']).code, 0);
  const text = read(repo, ROOT_REL);
  assert.ok(text.includes('Scenarios: 2 across 1 categories. Next free ID: FX-003.'));
  assert.ok(!text.includes('Scenarios: 9'));
  assert.equal(run(repo, ['check', 'pkg-a']).code, 0);
});

test('a long description is shortened at a word and an empty one is a fault', () => {
  const long = 'word '.repeat(60).trim();
  const short = tool.shortenDescription(long);
  assert.ok(short.endsWith('…'));
  assert.ok(short.length <= 160);
  assert.ok(long.startsWith(short.slice(0, -1)));
  assert.equal(long[short.length - 1], ' ');
  assert.equal(tool.shortenDescription('Short description.'), 'Short description.');
  assert.equal(tool.shortenDescription('a | b'), 'a \\| b');

  const files = standardFiles();
  files[FIRST_REL] = scenarioText({ id: 'FX-001', name: 'First scenario', description: '', prompt: P1 });
  const repo = buildRepo(files);
  const seen = run(repo, ['check', 'pkg-a']);
  assert.equal(seen.code, 1);
  assert.match(seen.out, /description|frontmatter/i);
});

test('the next free ID continues the highest ID in use', () => {
  assert.equal(tool.nextFreeId([{ id: 'FX-001' }, { id: 'FX-007' }], ''), 'FX-008');
  assert.equal(tool.nextFreeId([{ id: 'FX-009' }], ''), 'FX-010');
  assert.equal(tool.nextFreeId([{ id: 'GIT-042' }, { id: 'GIT-047' }], ''), 'GIT-048');
  assert.equal(tool.nextFreeId([], 'See GIT-042 for the form.'), 'GIT-001');
});

// ── add ────────────────────────────────────────────────────────────

test('add writes a skeleton with the next free ID and repairs the root', () => {
  const repo = buildRepo(standardFiles());
  const done = run(repo, ['add', 'pkg-a', '--category', 'cat-one', '--name', 'Third scenario']);
  assert.equal(done.code, 0);
  assert.match(done.out, /with ID FX-003/);
  const text = read(repo, 'skills/pkg-a/manual-testing-playbook/cat-one/third-scenario.md');
  assert.ok(text.includes('FX-003'));
  assert.ok(text.includes('Third scenario'));
  const root = read(repo, ROOT_REL);
  assert.ok(root.includes('### FX-003 | Third scenario'));
  assert.ok(root.includes('> **Feature File:** [FX-003](cat-one/third-scenario.md)'));
  assert.match(root, /covers 3 scenarios/);
  // The real template carries slots the writer fills, so check names them.
  assert.equal(run(repo, ['check', 'pkg-a']).code, 1);
});

test('add refuses when the file is there already and writes nothing then', () => {
  const repo = buildRepo(standardFiles());
  assert.equal(run(repo, ['add', 'pkg-a', '--category', 'cat-one', '--name', 'Third scenario']).code, 0);
  const before = read(repo, ROOT_REL);
  const second = run(repo, ['add', 'pkg-a', '--category', 'cat-one', '--name', 'Third scenario']);
  assert.equal(second.code, 2);
  assert.match(second.err, /is there already/);
  assert.equal(read(repo, ROOT_REL), before);
});

test('add refuses a missing category, skill or style', () => {
  const repo = buildRepo(standardFiles());
  const badCategory = run(repo, ['add', 'pkg-a', '--category', 'nope', '--name', 'X scenario']);
  assert.equal(badCategory.code, 2);
  assert.match(badCategory.err, /no category folder/);
  const badSkill = run(repo, ['add', 'nope', '--category', 'cat-one', '--name', 'X scenario']);
  assert.equal(badSkill.code, 2);
  assert.match(badSkill.err, /no playbook package/);
  const badStyle = run(repo, ['add', 'pkg-a', '--category', 'cat-one', '--name', 'X scenario', '--style', 'nope']);
  assert.equal(badStyle.code, 2);
  assert.match(badStyle.err, /unknown style/);
  const dir = path.join(repo.repo, 'skills/pkg-a/manual-testing-playbook/cat-one');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['first.md', 'second.md']);
});

test('add selects the conversation style', () => {
  const repo = buildRepo(standardFiles());
  const done = run(repo, ['add', 'pkg-a', '--category', 'cat-one', '--name', 'Chat scenario', '--style', 'conversation']);
  assert.equal(done.code, 0);
  const text = read(repo, 'skills/pkg-a/manual-testing-playbook/cat-one/chat-scenario.md');
  assert.ok(text.includes('```json conversation'));
  assert.ok(text.includes('"turns"'));
  // The runtime slot stays for the writer, the way the asset template carries
  // it, and check names it among the faults that need a writer.
  const seen = run(repo, ['check', 'pkg-a']);
  assert.equal(seen.code, 1);
  assert.match(seen.out, /chat-scenario\.md:\d+: CONVERSATION_SCRIPT_INVALID: runtimes\[0\]: unsupported runtime: \{RUNTIME\}/);
});

test('add writes the catalog row when --feature names a catalog link', () => {
  const files = standardFiles();
  files[CATALOG_REL] = CATALOG_QUIET;
  const repo = buildRepo(files);
  const done = run(repo, ['add', 'pkg-a', '--category', 'cat-one', '--name', 'Third scenario',
    '--feature', '../references/feature-catalog/features--one.md#first-feature']);
  assert.equal(done.code, 0);
  const text = read(repo, 'skills/pkg-a/manual-testing-playbook/cat-one/third-scenario.md');
  assert.ok(text.includes('`../../references/feature-catalog/features--one.md#first-feature`'));
  const bad = run(repo, ['add', 'pkg-a', '--category', 'cat-one', '--name', 'Fourth scenario', '--feature', '../references/nope.md']);
  assert.equal(bad.code, 2);
  assert.match(bad.err, /catalog link does not resolve/);
});

// ── run and record ─────────────────────────────────────────────────


test('add reads the template of the skill and exits 2 naming the file when it is missing', () => {
  // The skill travels whole, so the template lives in the skill assets and a
  // missing template is a fault, never a silent fallback to an embedded copy.
  const source = fs.readFileSync(path.join(SCRIPTS_DIR, 'playbook.cjs'), 'utf8');
  assert.ok(!source.includes('EMBEDDED_SINGLE'), 'no embedded single template stands in the tool');
  assert.ok(!source.includes('EMBEDDED_CONVERSATION'), 'no embedded conversation template stands in the tool');
  assert.match(source, /template is not there/, 'the tool names the missing template file');
  // The real assets carry both snippet templates, so add finds them in place.
  const repo = buildRepo(standardFiles());
  const done = run(repo, ['add', 'pkg-a', '--category', 'cat-one', '--name', 'Third scenario']);
  assert.equal(done.code, 0);
  assert.match(done.out, /with ID FX-003/);
});

test('run and record pass their options on to the runner and the recorder', () => {
  const repo = buildRepo(standardFiles());
  const runHelp = run(repo, ['run', '--help'], { noRoots: true });
  assert.equal(runHelp.code, 0);
  assert.match(runHelp.out + runHelp.err, /run-conversation-scenario\.cjs/);
  assert.ok(!(runHelp.out + runHelp.err).includes('playbook.cjs <command>'));
  const runBad = run(repo, ['run', '--bogus'], { noRoots: true });
  assert.equal(runBad.code, 2);
  assert.match(runBad.out + runBad.err, /unknown argument: --bogus/);
  const recordHelp = run(repo, ['record', '--help'], { noRoots: true });
  assert.equal(recordHelp.code, 0);
  assert.match(recordHelp.out + recordHelp.err, /record-playbook-run\.cjs/);
  assert.equal(run(repo, ['record', '--bogus'], { noRoots: true }).code, 2);
});

// ── benchmark ──────────────────────────────────────────────────────

test('benchmark writes the behavior scaffold under the target names and refuses to overwrite', () => {
  const repo = buildRepo(standardFiles());
  const done = run(repo, ['benchmark', 'pkg-a', '--family', 'behavior']);
  assert.equal(done.code, 0);
  const dir = path.join(repo.repo, 'skills/pkg-a/behavior-benchmark');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['baselines', 'behavior-benchmark.md', 'scenarios']);
  const index = fs.readFileSync(path.join(dir, 'behavior-benchmark.md'), 'utf8');
  assert.ok(index.includes('## 1. OVERVIEW'), 'the real index template scaffold stands');
  assert.ok(index.includes('### Usage'));
  assert.ok(!index.includes('# Behavior Benchmark Index Template'), 'the template page itself is never written');
  const scenario = fs.readFileSync(path.join(dir, 'scenarios', 'scenario.md'), 'utf8');
  assert.ok(scenario.includes('## 1. OVERVIEW'), 'the real scenario template scaffold stands');
  const baseline = fs.readFileSync(path.join(dir, 'baselines', 'claude-baseline.md'), 'utf8');
  assert.ok(baseline.includes('# Claude Baseline for the {{MODE}} Behavior Benchmark'));
  const again = run(repo, ['benchmark', 'pkg-a', '--family', 'behavior']);
  assert.equal(again.code, 1);
  assert.match(again.err, /refusing to overwrite/);
});

test('benchmark refuses a family without templates and an unknown family', () => {
  const repo = buildRepo(standardFiles());
  // A full copy of the skill tree without one template shows a missing template honestly.
  // The copy keeps the .skilled layout and carries the whole sk-doc folder, because the
  // validator requires the shared scripts, the hook flags and node_modules at their real
  // relative positions.
  const treeRoot = fs.mkdtempSync(path.join(TMP, 'pb-no-template-'));
  const skDocCopy = path.join(treeRoot, '.skilled', 'skills', 'sk-doc');
  fs.cpSync(path.resolve(SKILL_DIR, '..'), skDocCopy, { recursive: true });
  fs.cpSync(path.resolve(SKILL_DIR, '..', '..', '..', 'hooks', 'shared'), path.join(treeRoot, '.skilled', 'hooks', 'shared'), { recursive: true });
  const skillCopy = path.join(skDocCopy, path.basename(SKILL_DIR));
  fs.rmSync(path.join(skillCopy, 'assets', 'benchmark', 'benchmark-report-template.md'));
  const missing = spawnSync(process.execPath,
    [path.join(skillCopy, 'scripts', 'playbook.cjs'), 'benchmark', 'pkg-a', '--family', 'mcp-promotion',
      '--repo-root', repo.repo, '--skills-root', repo.skills],
    { encoding: 'utf8' });
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /no template at .*benchmark-report-template\.md/);
  const unknown = run(repo, ['benchmark', 'pkg-a', '--family', 'nope']);
  assert.equal(unknown.code, 2);
  assert.match(unknown.err, /unknown family/);
});

test('benchmark writes the mcp promotion scaffold into a dated folder with the local date', () => {
  const repo = buildRepo(standardFiles());
  assert.equal(run(repo, ['benchmark', 'pkg-a', '--family', 'mcp-promotion']).code, 0);
  const parent = path.join(repo.repo, 'skills/pkg-a/mcp-server/benchmarks');
  const entries = fs.readdirSync(parent);
  assert.equal(entries.length, 1);
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const expected = `benchmark-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  assert.equal(entries[0], expected);
  const report = fs.readFileSync(path.join(parent, entries[0], 'benchmark-report.md'), 'utf8');
  assert.ok(report.includes('# {{SKILL_NAME}} {{BENCHMARK_TOPIC}} -- {{LONG_DATE}}'), 'the real report template scaffold stands');
  assert.ok(!report.includes('# Benchmark Report Template'), 'the template page itself is never written');
  const source = fs.readFileSync(path.join(parent, entries[0], 'source.md'), 'utf8');
  assert.ok(source.includes('# SOURCE: [BENCHMARK_TOPIC] ([PROMOTION_DATE_LONG])'));
});

// ── facts ──────────────────────────────────────────────────────────

test('facts exits 0 when nothing left the package', () => {
  const repo = buildRepo(standardFiles());
  copyCatalogScripts(repo.repo);
  git(repo.repo, ['add', '-A']);
  git(repo.repo, ['-c', 'user.name=fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'catalog tool']);
  const done = run(repo, ['facts', 'pkg-a', '--against', 'HEAD']);
  assert.equal(done.code, 0);
  assert.match(done.out, /no loss against HEAD/);
});

test('facts names a lost fact and accepts it with a reason', () => {
  const files = standardFiles();
  files[FIRST_REL] = scenarioText({
    id: 'FX-001', name: 'First scenario', description: 'Checks the first thing.', prompt: P1,
    probe: ' Run `fixture-probe --first` to begin.',
  });
  const repo = buildRepo(files);
  copyCatalogScripts(repo.repo);
  git(repo.repo, ['add', '-A']);
  git(repo.repo, ['-c', 'user.name=fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'catalog tool']);
  write(repo, FIRST_REL, read(repo, FIRST_REL).replace(' Run `fixture-probe --first` to begin.', ''));
  const seen = run(repo, ['facts', 'pkg-a', '--against', 'HEAD']);
  assert.equal(seen.code, 1);
  assert.match(seen.out, /lost span fixture-probe --first/);
  const accepted = path.join(repo.repo, 'accepted.txt');
  fs.writeFileSync(accepted, 'fixture-probe --first -- the probe was retired\n');
  const excused = run(repo, ['facts', 'pkg-a', '--against', 'HEAD', '--accepted', accepted]);
  assert.equal(excused.code, 0);
  assert.match(excused.out, /no loss against HEAD/);
});

test('facts calls catalog.py as a program when it stands', () => {
  const files = standardFiles();
  files[CATALOG_REL] = CATALOG_QUIET;
  files['skills/sk-doc/sk-create-skill/scripts/catalog.py'] = CATALOG_STUB;
  const repo = buildRepo(files);
  const done = run(repo, ['facts', 'pkg-a', '--against', 'HEAD']);
  assert.equal(done.code, 0);
  assert.match(done.out, /catalog-stub facts pkg-a --against HEAD/);
});

test('sync calls the catalog side as a program', () => {
  const files = standardFiles();
  files[CATALOG_REL] = CATALOG_QUIET;
  files['skills/sk-doc/sk-create-skill/scripts/catalog.py'] = CATALOG_STUB;
  const repo = buildRepo(files);
  const quiet = run(repo, ['sync', 'pkg-a']);
  assert.equal(quiet.code, 0);
  assert.match(quiet.out, /catalog-stub sync pkg-a/);
  assert.ok(!quiet.out.includes(' --write'));
  const written = run(repo, ['sync', 'pkg-a', '--write']);
  assert.equal(written.code, 0);
  assert.match(written.out, /catalog-stub sync pkg-a/);
  assert.match(written.out, /--write/);
});

test('sync and facts exit 2 naming catalog.py when it is missing for a package with a catalog', () => {
  const files = standardFiles();
  files[CATALOG_REL] = CATALOG_QUIET;
  const repo = buildRepo(files);
  const sync = run(repo, ['sync', 'pkg-a']);
  assert.equal(sync.code, 2);
  assert.match(sync.out + sync.err, /catalog\.py is not there/);
  assert.match(sync.out + sync.err, /sk-create-skill\/scripts\/catalog\.py/);
  const facts = run(repo, ['facts', 'pkg-a', '--against', 'HEAD']);
  assert.equal(facts.code, 2);
  assert.match(facts.err, /catalog\.py is not there/);
});

// ── drift ──────────────────────────────────────────────────────────

test('drift reports findings and stays report only without --strict', () => {
  const files = standardFiles(cleanRoot(), {
    second: { extra: '| [Gone anchor](../../references/feature-catalog/features--one.md#gone-anchor) | Matching feature catalog entry |' },
  });
  files[CATALOG_REL] = '# Features one\n\n## Lonely feature\n\nNothing names this feature.\n';
  files['skills/pkg-a/manual-testing-playbook/z_benchmark/reports/2026-07-10--live--fixture/results.csv'] =
    'scenario_id,runtime,verdict,reason,evidence\nFX-999,node,PASS,none,none\nFX-001,node,PASS,none,none\n';
  const repo = buildRepo(files);
  const seen = run(repo, ['drift', 'pkg-a']);
  assert.equal(seen.code, 0);
  assert.match(seen.out, /Lonely feature has no scenario/);
  assert.match(seen.out, /gone-anchor/);
  assert.match(seen.out, /expired report records FX-999/);
  assert.ok(!seen.out.includes('changed after its last recorded run'));
  assert.equal(run(repo, ['drift', 'pkg-a', '--strict']).code, 1);
});

test('drift is quiet when every feature has a scenario', () => {
  const files = standardFiles(cleanRoot(), {
    first: { extra: '| [First feature](../../references/feature-catalog/features--one.md#first-feature) | Matching feature catalog entry |' },
  });
  files[CATALOG_REL] = '# Features one\n\n## First feature\n\nThe contract lives in `manual-testing-playbook/cat-one/first.md`.\n';
  const repo = buildRepo(files);
  const seen = run(repo, ['drift', 'pkg-a']);
  assert.equal(seen.code, 0);
  assert.equal(seen.out, 'drift: no findings\n');
  assert.equal(run(repo, ['check', 'pkg-a']).code, 0);
});

// ── package selection and the working folder ───────────────────────

test('check --all checks every package and --json reports faults as data', () => {
  const repo = buildRepo({ ...standardFiles(), ...secondPackageFiles() });
  const all = run(repo, ['check', '--all']);
  assert.equal(all.code, 0);
  assert.equal(all.out, 'check: all current (2 packages)\n');
  const json = run(repo, ['check', '--all', '--json']);
  assert.equal(json.code, 0);
  assert.deepEqual(JSON.parse(json.out), []);
  const brokenRel = 'skills/pkg-b/manual-testing-playbook/manual-testing-playbook.md';
  write(repo, brokenRel, read(repo, brokenRel).replace('covers 1 scenario', 'covers 2 scenarios'));
  const broken = run(repo, ['check', '--all']);
  assert.equal(broken.code, 1);
  assert.match(broken.out, /pkg-b\/manual-testing-playbook\/manual-testing-playbook\.md:\d+: count sentence says 2 scenarios but the category holds 1/);
  const data = run(repo, ['check', '--all', '--json']);
  assert.equal(data.code, 1);
  const faults = JSON.parse(data.out);
  assert.ok(faults.length >= 1);
  assert.ok(faults.every((f) => 'file' in f && 'line' in f && 'fault' in f && 'fix' in f));
  assert.match(faults[0].fault, /count sentence/);
});

test('check --staged checks only the packages with staged files', () => {
  const repo = buildRepo({ ...standardFiles(), ...secondPackageFiles() });
  const quiet = run(repo, ['check', '--staged']);
  assert.equal(quiet.code, 0);
  assert.equal(quiet.out, 'check: no staged playbook files (0 packages)\n');
  write(repo, 'skills/pkg-a/manual-testing-playbook/notes.txt', 'staged note\n');
  git(repo.repo, ['add', 'skills/pkg-a/manual-testing-playbook/notes.txt']);
  const staged = run(repo, ['check', '--staged']);
  assert.equal(staged.code, 0);
  assert.equal(staged.out, 'check: all current (1 package)\n');
});

test('the tool reads the repository from the working folder', () => {
  const repo = buildRepo({
    '.skilled/skills/pkg-a/manual-testing-playbook/manual-testing-playbook.md': cleanRoot(),
    '.skilled/skills/pkg-a/manual-testing-playbook/cat-one/first.md': scenarioText({
      id: 'FX-001', name: 'First scenario', description: 'Checks the first thing.', prompt: P1,
    }),
    '.skilled/skills/pkg-a/manual-testing-playbook/cat-one/second.md': scenarioText({
      id: 'FX-002', name: 'Second scenario', description: 'Checks the second thing.', prompt: P2,
    }),
  });
  const done = run(repo, ['check', 'pkg-a'], { noRoots: true });
  assert.equal(done.code, 0);
  assert.equal(done.out, 'check: all current (1 package)\n');
});

// ── usage ──────────────────────────────────────────────────────────

test('unknown commands and options exit 2 and help names every command', () => {
  const repo = buildRepo(standardFiles());
  const bare = run(repo, [], { noRoots: true });
  assert.equal(bare.code, 2);
  assert.match(bare.err, /Usage: node playbook\.cjs/);
  const help = run(repo, ['--help'], { noRoots: true });
  assert.equal(help.code, 0);
  for (const name of ['check', 'sync', 'add', 'drift', 'run', 'record', 'benchmark', 'facts']) {
    assert.ok(help.out.includes(name), `help names ${name}`);
  }
  const unknown = run(repo, ['frobnicate'], { noRoots: true });
  assert.equal(unknown.code, 2);
  assert.match(unknown.err, /unknown command frobnicate/);
  const badOption = run(repo, ['check', 'pkg-a', '--bogus']);
  assert.equal(badOption.code, 2);
  assert.match(badOption.err, /unknown option --bogus/);
  const noSkill = run(repo, ['check']);
  assert.equal(noSkill.code, 2);
  assert.match(noSkill.err, /names no skill/);
  const missing = run(repo, ['check', 'nope']);
  assert.equal(missing.code, 1);
  assert.match(missing.out, /no playbook package for nope/);
  const missingSync = run(repo, ['sync', 'nope']);
  assert.equal(missingSync.code, 2);
  assert.match(missingSync.err, /no playbook package/);
});

// ── cross-package catalog mentions ─────────────────────────────────

test('check reads every package catalog and lands the fault in the scenario that is named', () => {
  const files = { ...standardFiles(), ...secondPackageFiles() };
  // The catalog of pkg-b names a scenario of pkg-a, resolved from the repository root.
  files['skills/pkg-b/references/feature-catalog/features--b.md'] =
    '# Features b\n\n## B feature\n\nSee `skills/pkg-a/manual-testing-playbook/cat-one/first.md`.\n';
  const repo = buildRepo(files);
  const seen = run(repo, ['check', 'pkg-a']);
  assert.equal(seen.code, 1);
  assert.match(seen.out, /pkg-b\/references\/feature-catalog\/features--b\.md:\d+: catalog names cat-one\/first\.md but the scenario names no catalog feature back fix: node \S*playbook\.cjs sync pkg-a --write/);
  // The package that owns the catalog does not carry the fault.
  const other = run(repo, ['check', 'pkg-b']);
  assert.equal(other.code, 0);
  assert.equal(other.out, 'check: all current (1 package)\n');
  // The sync of the scenario's package writes the row into the scenario that is named.
  assert.equal(run(repo, ['sync', 'pkg-a', '--write']).code, 0);
  const scenario = read(repo, FIRST_REL);
  assert.ok(scenario.includes('| [B feature](../../../pkg-b/references/feature-catalog/features--b.md#b-feature) | Matching feature catalog entry |'));
  assert.equal(run(repo, ['check', 'pkg-a']).code, 0);
});

test('a scenario that names the other package catalog back answers the mention', () => {
  const files = { ...standardFiles(), ...secondPackageFiles() };
  files['skills/pkg-b/references/feature-catalog/features--b.md'] =
    '# Features b\n\n## B feature\n\nSee `skills/pkg-a/manual-testing-playbook/cat-one/first.md`.\n';
  files[FIRST_REL] = scenarioText({
    id: 'FX-001', name: 'First scenario', description: 'Checks the first thing.', prompt: P1,
    extra: '| [B feature](../../../pkg-b/references/feature-catalog/features--b.md#b-feature) | Matching feature catalog entry |\n',
  });
  const repo = buildRepo(files);
  assert.equal(run(repo, ['check', 'pkg-a']).code, 0);
});

// ── the place a back link lands ────────────────────────────────────

function withCatalogMention(files) {
  files[CATALOG_REL] = '# Features one\n\n## First feature\n\nThe contract lives in `manual-testing-playbook/cat-one/first.md`.\n';
  files['skills/sk-doc/sk-create-skill/scripts/catalog.py'] = CATALOG_STUB;
  return files;
}

const SOURCES_BLOCK = '### Playbook Sources\n\n| File | Role |\n|---|---|\n| [Root playbook](../manual-testing-playbook.md) | Root directory page |\n';

test('sync matches the Playbook Sources heading without regard to case', () => {
  const files = withCatalogMention(standardFiles());
  // Section 4 as REFERENCES leaves the uppercase heading as the only place for the row.
  files[FIRST_REL] = scenarioText({ id: 'FX-001', name: 'First scenario', description: 'Checks the first thing.', prompt: P1 })
    .replace('## 4. SOURCE FILES', '## 4. REFERENCES')
    .replace('### Playbook Sources', '### PLAYBOOK SOURCES');
  const repo = buildRepo(files);
  assert.equal(run(repo, ['check', 'pkg-a']).code, 1);
  assert.equal(run(repo, ['sync', 'pkg-a', '--write']).code, 0);
  const scenario = read(repo, FIRST_REL);
  assert.ok(scenario.includes('### PLAYBOOK SOURCES\n\n| File | Role |\n|---|---|\n| [Root playbook](../manual-testing-playbook.md) | Root directory page |\n| [First feature](../../references/feature-catalog/features--one.md#first-feature) | Matching feature catalog entry |'));
  assert.equal(run(repo, ['check', 'pkg-a']).code, 0);
});

test('sync writes the template table under a SOURCE FILES section that has no Playbook Sources table', () => {
  const files = withCatalogMention(standardFiles());
  files[FIRST_REL] = scenarioText({ id: 'FX-001', name: 'First scenario', description: 'Checks the first thing.', prompt: P1 })
    .replace(SOURCES_BLOCK, '');
  const repo = buildRepo(files);
  assert.equal(run(repo, ['check', 'pkg-a']).code, 1);
  assert.equal(run(repo, ['sync', 'pkg-a', '--write']).code, 0);
  const scenario = read(repo, FIRST_REL);
  const at = scenario.indexOf('## 4. SOURCE FILES');
  const written = scenario.slice(at);
  assert.ok(written.includes('### Playbook Sources\n\n| File | Role |\n|---|---|\n| [First feature](../../references/feature-catalog/features--one.md#first-feature) | Matching feature catalog entry |'));
  assert.equal(run(repo, ['check', 'pkg-a']).code, 0);
});

test('sync writes the table under a Playbook Sources heading that has none', () => {
  const files = withCatalogMention(standardFiles());
  files[FIRST_REL] = scenarioText({ id: 'FX-001', name: 'First scenario', description: 'Checks the first thing.', prompt: P1 })
    .replace(SOURCES_BLOCK, '### Playbook Sources\n\nNo table stands here yet.\n');
  const repo = buildRepo(files);
  assert.equal(run(repo, ['sync', 'pkg-a', '--write']).code, 0);
  const scenario = read(repo, FIRST_REL);
  assert.ok(scenario.includes('### Playbook Sources\n\n| File | Role |\n|---|---|\n| [First feature](../../references/feature-catalog/features--one.md#first-feature) | Matching feature catalog entry |'));
  assert.equal(run(repo, ['check', 'pkg-a']).code, 0);
});

test('a scenario with no place at all stays a writer fault that says what to add', () => {
  const files = withCatalogMention(standardFiles());
  // Section 4 as REFERENCES satisfies the validator but offers no place for the row.
  files[FIRST_REL] = scenarioText({ id: 'FX-001', name: 'First scenario', description: 'Checks the first thing.', prompt: P1 })
    .replace('## 4. SOURCE FILES', '## 4. REFERENCES')
    .replace(SOURCES_BLOCK, '');
  const repo = buildRepo(files);
  const before = read(repo, FIRST_REL);
  const seen = run(repo, ['check', 'pkg-a']);
  assert.equal(seen.code, 1);
  assert.match(seen.out, /catalog names cat-one\/first\.md but the scenario names no catalog feature back fix: add a ### Playbook Sources table with the back-link row under the SOURCE FILES section of cat-one\/first\.md \(needs a writer\)/);
  assert.equal(run(repo, ['sync', 'pkg-a', '--write']).code, 0);
  assert.equal(read(repo, FIRST_REL), before);
  assert.equal(run(repo, ['check', 'pkg-a']).code, 1);
});

// ── rows that a link makes false ───────────────────────────────────

test('sync replaces a false no-catalog row and drops the false status line', () => {
  const files = withCatalogMention(standardFiles());
  files[FIRST_REL] = scenarioText({ id: 'FX-001', name: 'First scenario', description: 'Checks the first thing.', prompt: P1 })
    .replace('| [Root playbook](../manual-testing-playbook.md) | Root directory page |',
      '| [Root playbook](../manual-testing-playbook.md) | Root directory page |\n'
      + '| `references/feature-catalog/feature-catalog.md` | No dedicated feature catalog exists yet for `pkg-a`; use the live docs below as the implementation contract |')
    .replace('- Canonical root source: `manual-testing-playbook.md`',
      '- Canonical root source: `manual-testing-playbook.md`\n'
      + '- Feature catalog status: `references/feature-catalog/feature-catalog.md` exists under `.skilled/skills/pkg-a/`; this scenario does not currently cite a specific catalog entry.');
  const repo = buildRepo(files);
  assert.equal(run(repo, ['check', 'pkg-a']).code, 1);
  assert.equal(run(repo, ['sync', 'pkg-a', '--write']).code, 0);
  const scenario = read(repo, FIRST_REL);
  assert.ok(!scenario.includes('No dedicated feature catalog exists yet'));
  assert.ok(!scenario.includes('does not currently cite a specific catalog entry'));
  assert.ok(scenario.includes('| [First feature](../../references/feature-catalog/features--one.md#first-feature) | Matching feature catalog entry |'));
  assert.equal(run(repo, ['check', 'pkg-a']).code, 0);
});

// ── --path and --date ──────────────────────────────────────────────

test('every command takes --path as a second name of --skills-root and run and record keep their own options', () => {
  const repo = buildRepo(standardFiles());
  const viaPath = spawnSync(process.execPath, [toolPath(), 'check', 'pkg-a', '--repo-root', repo.repo, '--path', repo.skills],
    { cwd: repo.repo, encoding: 'utf8' });
  assert.equal(viaPath.status, 0);
  assert.equal(viaPath.stdout, 'check: all current (1 package)\n');
  // run and record pass their options through, so a --path of theirs is not stolen.
  const runPath = run(repo, ['run', '--path', 'x'], { noRoots: true });
  assert.equal(runPath.code, 2);
  assert.match(runPath.out + runPath.err, /unknown argument: --path/);
  const recordPath = run(repo, ['record', '--path', 'x'], { noRoots: true });
  assert.equal(recordPath.code, 2);
  assert.match(recordPath.out + recordPath.err, /unknown option: --path/);
});

test('benchmark takes --date for mcp-promotion and refuses a wrong date', () => {
  const repo = buildRepo(standardFiles());
  const dated = run(repo, ['benchmark', 'pkg-a', '--family', 'mcp-promotion', '--date', '2027-01-01']);
  assert.equal(dated.code, 0);
  assert.ok(fs.existsSync(path.join(repo.repo, 'skills/pkg-a/mcp-server/benchmarks/benchmark-2027-01-01/benchmark-report.md')));
  const badDay = run(repo, ['benchmark', 'pkg-a', '--family', 'mcp-promotion', '--date', '2027-02-30']);
  assert.equal(badDay.code, 2);
  assert.match(badDay.err, /--date must be a real YYYY-MM-DD date/);
  const badShape = run(repo, ['benchmark', 'pkg-a', '--family', 'mcp-promotion', '--date', 'tomorrow']);
  assert.equal(badShape.code, 2);
  const wrongFamily = run(repo, ['benchmark', 'pkg-a', '--family', 'behavior', '--date', '2027-01-01']);
  assert.equal(wrongFamily.code, 2);
  assert.match(wrongFamily.err, /--date belongs to the mcp-promotion family/);
});

// ── check --staged --new ───────────────────────────────────────────

test('check --staged --new passes an old fault in HEAD and names an added fault', () => {
  const repo = buildRepo(standardFiles(cleanRoot().replace('covers 2 scenarios', 'covers 5 scenarios')));
  write(repo, 'skills/pkg-a/manual-testing-playbook/notes.txt', 'staged note\n');
  git(repo.repo, ['add', 'skills/pkg-a/manual-testing-playbook/notes.txt']);
  const oldFault = run(repo, ['check', '--staged', '--new']);
  assert.equal(oldFault.code, 0);
  assert.match(oldFault.out, /no new faults in 1 package/);
  // A fault added on top of HEAD is named.
  write(repo, 'skills/pkg-a/manual-testing-playbook/manual-testing-playbook.md',
    read(repo, ROOT_REL).replace('covers 5 scenarios', 'covers 9 scenarios'));
  git(repo.repo, ['add', 'skills/pkg-a/manual-testing-playbook/manual-testing-playbook.md']);
  const added = run(repo, ['check', '--staged', '--new']);
  assert.equal(added.code, 1);
  assert.match(added.out, /manual-testing-playbook\.md:\d+: count sentence says 9 scenarios but the category holds 2/);
});

test('check --staged --new names a deleted scenario and ignores a fault only in the working tree', () => {
  const repo = buildRepo(standardFiles());
  fs.rmSync(path.join(repo.repo, SECOND_REL));
  git(repo.repo, ['add', '-A']);
  const deleted = run(repo, ['check', '--staged', '--new']);
  assert.equal(deleted.code, 1);
  assert.match(deleted.out, /second\.md/);
  // A fault that stands only in the working tree is not staged content and is not reported.
  const clean = buildRepo(standardFiles());
  write(clean, 'skills/pkg-a/manual-testing-playbook/notes.txt', 'staged note\n');
  git(clean.repo, ['add', 'skills/pkg-a/manual-testing-playbook/notes.txt']);
  write(clean, ROOT_REL, read(clean, ROOT_REL).replace('covers 2 scenarios', 'covers 7 scenarios'));
  const workingTreeOnly = run(clean, ['check', '--staged', '--new']);
  assert.equal(workingTreeOnly.code, 0);
  assert.match(workingTreeOnly.out, /no new faults in 1 package/);
});
