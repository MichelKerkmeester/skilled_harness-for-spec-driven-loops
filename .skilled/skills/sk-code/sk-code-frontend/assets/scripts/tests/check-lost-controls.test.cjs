// ───────────────────────────────────────────────────────────────────
// MODULE: Lost Controls Detector Tests
// ───────────────────────────────────────────────────────────────────
'use strict';

// Each test builds a throwaway git repo, runs the script the way a user
// would, then reads its exit code and output.

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const SCRIPT = path.resolve(__dirname, '..', 'check-lost-controls.cjs');

function git(cwd, args) {
  const full = ['-c', 'user.name=test', '-c', 'user.email=test@test',
    '-c', 'core.hooksPath=/dev/null', ...args];
  const result = spawnSync('git', full, { cwd, encoding: 'utf8' });
  assert.strictEqual(result.status, 0, `git ${args[0]} failed: ${result.stderr}`);
  return result.stdout;
}

function buildRepo(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lost-controls-'));
  git(dir, ['init']);
  for (const [name, content] of Object.entries(files)) {
    const filePath = path.join(dir, name);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content);
  }
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-m', 'base']);
  return dir;
}

function runScript(cwd, args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: 'utf8' });
}

function cleanup(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

test('a removed link exits 2 and names it', () => {
  const dir = buildRepo({
    'page.html': '<a href="/home">Home</a>\n<a href="/about">About</a>\n',
  });
  fs.writeFileSync(path.join(dir, 'page.html'), '<a href="/home">Home</a>\n');
  const result = runScript(dir, ['--base', 'HEAD']);
  cleanup(dir);
  assert.strictEqual(result.status, 2);
  assert.match(result.stdout, /LOST link \/about \(was in page\.html\)/);
});

test('a control moved to another file exits 0', () => {
  const dir = buildRepo({
    'a.html': '<a href="/home">Home</a>\n',
    'b.html': '<p>Empty</p>\n',
  });
  fs.writeFileSync(path.join(dir, 'a.html'), '<p>Empty</p>\n');
  fs.writeFileSync(path.join(dir, 'b.html'), '<a href="/home">Home</a>\n');
  const result = runScript(dir, ['--base', 'HEAD']);
  cleanup(dir);
  assert.strictEqual(result.status, 0);
  assert.match(result.stdout, /Compared 1 controls in 2 changed files: 0 lost\./);
});

test('a lost Swift Button exits 2', () => {
  const dir = buildRepo({
    'ContentView.swift': 'Button("Save") { save() }\nButton("Cancel") { cancel() }\n',
  });
  fs.writeFileSync(path.join(dir, 'ContentView.swift'), 'Button("Save") { save() }\n');
  const result = runScript(dir, ['--base', 'HEAD']);
  cleanup(dir);
  assert.strictEqual(result.status, 2);
  assert.match(result.stdout, /LOST swift-button Cancel \(was in ContentView\.swift\)/);
});

test('a deleted file reports its controls', () => {
  const dir = buildRepo({
    'old.html': '<a href="/gone">Gone</a>\n<input name="query" />\n',
    'keep.html': '<p>Stay</p>\n',
  });
  fs.rmSync(path.join(dir, 'old.html'));
  const result = runScript(dir, ['--base', 'HEAD']);
  cleanup(dir);
  assert.strictEqual(result.status, 2);
  assert.match(result.stdout, /LOST link \/gone \(was in old\.html\)/);
  assert.match(result.stdout, /LOST input-name query \(was in old\.html\)/);
});

test('a bad ref exits 1', () => {
  const dir = buildRepo({ 'page.html': '<p>Hi</p>\n' });
  const result = runScript(dir, ['--base', 'nonexistent-ref']);
  cleanup(dir);
  assert.strictEqual(result.status, 1);
  assert.match(result.stderr, /git diff failed/);
});

test('https links, lowercase handlers and expression targets in a jsx file are seen', () => {
  const dir = buildRepo({
    'page.jsx': [
      'const u = \'https://example.com/docs\'; <a href="/gone">Gone</a>',
      '// <a href="/commented">Commented</a>',
      '<button onclick={save}>Save</button>',
      '<a href={target}>Target</a>',
      '<Link to={route}>Route</Link>',
      '',
    ].join('\n'),
  });
  fs.writeFileSync(path.join(dir, 'page.jsx'), '<p>Empty</p>\n');
  const result = runScript(dir, ['--base', 'HEAD']);
  cleanup(dir);
  assert.strictEqual(result.status, 2);
  assert.match(result.stdout, /LOST link \/gone \(was in page\.jsx\)/);
  assert.match(result.stdout, /LOST handler save \(was in page\.jsx\)/);
  assert.match(result.stdout, /LOST link target \(was in page\.jsx\)/);
  assert.match(result.stdout, /LOST link route \(was in page\.jsx\)/);
  assert.match(result.stdout, /Compared 4 controls in 1 changed files: 4 lost\./);
});

test('Swift constant labels are seen', () => {
  const dir = buildRepo({
    'ContentView.swift': [
      'Button(AboutCopy.save) { save() }',
      'Button(action: cancel) { Text("Cancel") }',
      'Toggle(AboutCopy.agree, isOn: $agree)',
      'TextField(AboutCopy.name, text: $name)',
      'SecureField(AboutCopy.pin, text: $pin)',
      'Picker(AboutCopy.pick, selection: $pick)',
      'NavigationLink(AboutCopy.dest) { Text("D") }',
      'Link(AboutCopy.site, destination: url)',
      '',
    ].join('\n'),
  });
  fs.writeFileSync(path.join(dir, 'ContentView.swift'), 'struct ContentView {}\n');
  const result = runScript(dir, ['--base', 'HEAD']);
  cleanup(dir);
  assert.strictEqual(result.status, 2);
  assert.match(result.stdout, /LOST swift-button AboutCopy\.save \(was in ContentView\.swift\)/);
  assert.match(result.stdout, /LOST swift-button cancel \(was in ContentView\.swift\)/);
  assert.match(result.stdout, /LOST swift-toggle AboutCopy\.agree \(was in ContentView\.swift\)/);
  assert.match(result.stdout, /LOST swift-textfield AboutCopy\.name \(was in ContentView\.swift\)/);
  assert.match(result.stdout, /Compared 8 controls in 1 changed files: 8 lost\./);
});

test('a control moved into an untracked file from a subfolder exits 0', () => {
  const dir = buildRepo({
    'sub/old.html': '<a href="/move">Move</a>\n',
    'sub/keep.html': '<p>Keep</p>\n',
  });
  fs.writeFileSync(path.join(dir, 'sub', 'old.html'), '<p>Empty</p>\n');
  fs.writeFileSync(path.join(dir, 'sub', 'new.html'), '<a href="/move">Move</a>\n');
  const result = runScript(path.join(dir, 'sub'), ['--base', 'HEAD']);
  cleanup(dir);
  assert.strictEqual(result.status, 0);
  assert.match(result.stdout, /Compared 1 controls in 2 changed files: 0 lost\./);
});
