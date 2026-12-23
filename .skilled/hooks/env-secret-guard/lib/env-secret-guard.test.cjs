// ───────────────────────────────────────────────────────────────────
// MODULE: env-secret-guard Core and Adapter Tests (node --test)
// ───────────────────────────────────────────────────────────────────
//
// Covers dotenv path classification, patch and shell target reading, the
// value-free inspection functions and the command-hook, Pi and CLI adapters.
// Every inspection test checks that the secret value never appears in output.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const core = require('./env-secret-guard.cjs');

const HOOK_ROOT = path.resolve(__dirname, '..');
const SECRET = 'sk-live-do-not-leak-4f9a';

/** The decision for one tool call; `cwd` defaults to the filesystem root. */
const decide = (tool, input, cwd = '/') => core.evaluateToolCall({ tool, input, cwd }).decision;

function project(t) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'env-secret-guard-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, '.env'), `# local\nAPI_KEY="${SECRET}"\nexport PORT=3000 # dev\nbroken line\n`);
  fs.writeFileSync(path.join(dir, '.env.example'), 'API_KEY=\nPORT=3000\n');
  return dir;
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. PATH CLASSIFICATION
// ─────────────────────────────────────────────────────────────────────────────

test('dotenv names are matched and the template and lookalikes are not', () => {
  for (const name of ['.env', '.env.local', '.env.production', 'apps/web/.env', '/abs/path/.env.test']) {
    assert.equal(core.isDotenvPath(name, '/'), true, name);
  }
  for (const name of ['.env.example', '.envrc', '.environment', 'env.example', 'src/env.ts', '']) {
    assert.equal(core.isDotenvPath(name, '/'), false, name);
  }
});

test('a symlink with an innocent name that points at a dotenv file is matched', (t) => {
  const dir = project(t);
  fs.symlinkSync('.env', path.join(dir, 'config.txt'));
  assert.equal(core.isDotenvPath('config.txt', dir), true);
});

test('a symlink inside a folder named a or b is still matched', (t) => {
  const dir = project(t);
  fs.mkdirSync(path.join(dir, 'b'));
  fs.symlinkSync('../.env', path.join(dir, 'b', 'config.txt'));
  assert.equal(core.isDotenvPath('b/config.txt', dir), true);
  assert.equal(decide('Read', { file_path: 'b/config.txt' }, dir), 'deny');
});

test('patch headers, rename targets and unified diff headers are all read', () => {
  const patch = '*** Begin Patch\n*** Update File: src/a.ts\n*** Move to: .env\n*** End Patch';
  assert.deepEqual(core.pathsFromToolInput({ patchText: patch }), ['src/a.ts', '.env']);
  const diff = '--- a/.env.local\n+++ b/.env.local\n';
  assert.deepEqual(core.pathsFromToolInput({ input: diff }), ['a/.env.local', 'b/.env.local']);
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. TOOL CALL POLICY
// ─────────────────────────────────────────────────────────────────────────────

test('every runtime file tool is refused on a dotenv file and allowed elsewhere', () => {
  const calls = [
    ['Read', { file_path: '.env' }], ['Write', { file_path: '.env.local', content: 'X=1' }],
    ['Edit', { file_path: 'a/.env' }], ['MultiEdit', { file_path: '.env' }], ['Grep', { pattern: 'KEY', path: '.env' }],
    ['read', { path: '.env' }], ['edit', { filePath: '.env' }], ['apply_patch', { input: '*** Add File: .env\n' }],
    ['patch', { patchText: '*** Delete File: .env.prod\n' }], ['Delete', { target_file: '.env' }],
  ];
  for (const [tool, input] of calls) {
    const result = core.evaluateToolCall({ tool, input, cwd: '/' });
    assert.equal(result.decision, 'deny', tool);
    assert.match(result.reason, /dotenv file/);
  }
  assert.equal(decide('Read', { file_path: '.env.example' }), 'allow');
  assert.equal(decide('Read', { file_path: 'src/index.ts' }), 'allow');
  assert.equal(decide('WebFetch', { url: 'https://x/.env' }), 'allow');
});

test('shell commands that read or redirect into a dotenv file are refused', () => {
  const refused = [
    'cat .env', 'sudo cat ./.env.local', 'grep API_KEY .env', 'head -n 5 apps/api/.env | wc -l',
    'echo X=1 >> .env', 'sort < .env', 'cp .env.example .env', 'cat .env*', 'awk -F= "{print $1}" ".env"',
  ];
  for (const command of refused) {
    assert.equal(core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision, 'deny', command);
  }
  const allowed = [
    'node --env-file=.env app.js', 'docker compose --env-file .env up', 'cat .env.example', 'cat README.md',
    'node .skilled/hooks/env-secret-guard/cli/env-secret.cjs keys .env', 'ls -la',
  ];
  for (const command of allowed) {
    assert.equal(core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision, 'allow', command);
  }
});

test('pi powershell is judged as a shell, with its own readers in any case', () => {
  for (const command of ['cat .env', 'Get-Content .env', 'gc .env.local', 'TYPE .env']) {
    assert.equal(core.evaluateToolCall({ tool: 'powershell', input: { command }, cwd: '/' }).decision, 'deny', command);
  }
  assert.equal(decide('powershell', { command: 'Get-ChildItem' }), 'allow');
});

test('quoting, escapes and dd operands cannot hide a dotenv read', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  for (const command of [
    'grep "API_KEY|PORT" .env', "awk -F'|' '{print $1}' .env", 'sed -n "s/a|b/c/p" .env',
    'cat .e"nv"', 'cat .en\\v', 'cat ".""env"', 'dd if=.env of=/dev/stdout',
  ]) {
    assert.equal(judge(command), 'deny', command);
  }
  assert.equal(judge('echo "a|b; c" > out.txt'), 'allow');
});

test('inspection refuses a FIFO and never reports a value length', (t) => {
  const dir = project(t);
  const print = core.fingerprint('.env', 'API_KEY', dir, { ENV_SECRET_GUARD_PEPPER: 'p' });
  assert.equal(Object.hasOwn(print, 'length'), false);
  fs.rmSync(path.join(dir, '.env.local'), { force: true });
  spawnSync('mkfifo', [path.join(dir, '.env.local')]);
  if (fs.existsSync(path.join(dir, '.env.local'))) {
    assert.deepEqual(core.listKeys('.env.local', dir), { ok: false, error: 'Refused: not a regular file.' });
  }
});

test('grep reads its pattern as a pattern, not a file', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  assert.equal(judge('grep -n .env README.md'), 'allow');
  assert.equal(judge('rg ".env" docs'), 'allow');
  assert.equal(judge('grep KEY .env'), 'deny');
  assert.equal(judge('grep -e KEY .env.local'), 'deny');
  assert.equal(judge('Select-String -Path .env -Pattern KEY'), 'deny');
});

test('grep -f reads its pattern file, so a dotenv pattern file is refused', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  for (const command of ['grep -f .env README.md', 'rg -f .env docs', 'grep --file=.env src', 'grep -f.env src']) {
    assert.equal(judge(command), 'deny', command);
  }
  assert.equal(judge('grep -f patterns.txt README.md'), 'allow');
});

test('command substitution and variables cannot carry a dotenv read', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  for (const command of [
    'echo $(cat .env)', 'echo `cat .env`', 'echo "$(cat .env)"', 'diff <(cat .env) other.txt',
    'f=.env; cat "$f"', 'export F=.env && cat ${F}', 'cat ${ENV_FILE:-.env}', 'cat $HOME/.env',
  ]) {
    assert.equal(judge(command), 'deny', command);
  }
  assert.equal(judge('echo $(date) > out.txt'), 'allow');
  assert.equal(judge('f=README.md; cat "$f"'), 'allow');
});

test('a path printed by a substitution is judged by the text it prints', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  for (const command of [
    'f="$(printf .env)"; cat "$f"', 'F=`echo .env`; cat $F', 'cat "$(echo .env.local)"',
    'cat $(printf %s .env)', 'f=.env; g=$(echo $f); cat "$g"',
  ]) {
    assert.equal(judge(command), 'deny', command);
  }
  for (const command of ['cat "$(echo README.md)"', 'cat $(git ls-files)', 'echo $(echo .env)']) {
    assert.equal(judge(command), 'allow', command);
  }
});

test('inline code or a -c script handed a dotenv file as an argument is refused', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  for (const command of [
    `node -e 'require("fs").appendFileSync(process.argv[1], "X=1")' .env`,
    `python3 -c 'import sys; print(open(sys.argv[1]).read())' .env.local`,
    `bash -c 'cat "$1"' _ .env`, 'node --env-file=.env -e "console.log(process.env.API_KEY)"',
  ]) {
    assert.equal(judge(command), 'deny', command);
  }
  assert.equal(judge(`node -e 'console.log(process.argv[1])' README.md`), 'allow');
  assert.equal(judge('node --env-file=.env app.js'), 'allow');
});

test('a grep file filter that names dotenv files is not a read', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  assert.equal(judge('grep -rn TOKEN --exclude=.env* src'), 'allow');
  assert.equal(judge(`rg TOKEN -g '!.env*' src`), 'allow');
  assert.equal(judge('grep -rn TOKEN --exclude=.env* .env'), 'deny');
});

test('a script file handed a dotenv file, and env -S, are refused; the guard CLI is not', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  for (const command of [
    'node append.js .env', 'python3 tools/load.py .env.local', 'bash append.sh .env',
    'env -S "cat .env"', 'env --split-string="head .env"',
  ]) {
    assert.equal(judge(command), 'deny', command);
  }
  for (const command of [
    'node .skilled/hooks/env-secret-guard/cli/env-secret.cjs fingerprint .env API_KEY',
    'node --env-file .env app.js', 'python3 manage.py runserver', 'env -S "ls -la"',
  ]) {
    assert.equal(judge(command), 'allow', command);
  }
});

test('a hard link to a dotenv file is refused under any name', (t) => {
  const dir = project(t);
  fs.linkSync(path.join(dir, '.env'), path.join(dir, 'notes.txt'));
  fs.writeFileSync(path.join(dir, 'plain.txt'), 'x');
  assert.equal(decide('Read', { file_path: 'notes.txt' }, dir), 'deny');
  assert.equal(decide('Bash', { command: 'cat notes.txt' }, dir), 'deny');
  assert.equal(decide('Read', { file_path: 'plain.txt' }, dir), 'allow');
});

test('an agent may read the guard but not change it', () => {
  const file = '.skilled/hooks/env-secret-guard/lib/env-secret-guard.cjs';
  assert.equal(decide('Read', { file_path: file }), 'allow');
  assert.equal(decide('Bash', { command: `cat ${file}` }), 'allow');
  assert.equal(decide('Edit', { file_path: file, old_string: 'a', new_string: 'b' }), 'deny');
  assert.equal(decide('Bash', { command: `echo x >> ${file}` }), 'deny');
  assert.match(core.evaluateToolCall({ tool: 'Write', input: { file_path: file }, cwd: '/' }).reason, /part of the guard/);
});

test('a refusal is written to the event log when the project has a state folder', (t) => {
  const dir = project(t);
  decide('Read', { file_path: '.env' }, dir);
  const log = path.join(dir, '.skilled', 'skills', '.state', 'env-secret-guard.log');
  assert.equal(fs.existsSync(log), false);
  fs.mkdirSync(path.dirname(log), { recursive: true });
  decide('Bash', { command: 'cat .env' }, dir);
  assert.match(fs.readFileSync(log, 'utf8'), /bash: env-secret-guard: \.env is a dotenv file/);
  assert.doesNotMatch(fs.readFileSync(log, 'utf8'), new RegExp(SECRET));
});

test('a read inside an if, a loop, a group or a negation is refused', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  for (const command of [
    `if [ -f .env ]; then awk '{ print }' .env; fi`, 'if true; then :; else cat .env; fi',
    'while true; do head .env; break; done', '{ cat .env; }', '( cat .env )', '(cat .env)', '! grep KEY .env',
    'for f in .env; do cat "$f"; done', 'for f in .env*; do cat $f; done',
  ]) {
    assert.equal(judge(command), 'deny', command);
  }
  assert.equal(judge('if [ -f .env ]; then echo present; fi'), 'allow');
  assert.equal(judge('for f in *.md; do cat "$f"; done'), 'allow');
});

test('a program fed to an interpreter by here-document is judged as code', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  assert.equal(judge("python3 - <<'PY'\nfrom pathlib import Path\nprint(Path('.env').read_text())\nPY"), 'deny');
  assert.equal(judge('node <<EOF\nconsole.log(require("fs").readFileSync(".env.local", "utf8"))\nEOF'), 'deny');
  assert.equal(judge('bash <<EOF\ncat .env\nEOF'), 'deny');
  assert.equal(judge("python3 - <<'PY'\nprint(open('README.md').read())\nPY"), 'allow');
  assert.equal(judge("python3 - <<'PY'\nprint(open('.env.example').read())\nPY"), 'allow');
});

test('a quote in a here-document body or a comment cannot hide the read after it', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  for (const command of [
    `git commit -F - <<'EOF'\nfix: don't\nEOF\nhead -3 .env`,
    `cat > n.md <<EOF\nit's fine\nEOF\ncat .env`,
    `# don't stop\ncat .env`,
    `ls # don't stop\ncat .env`,
    `ls;# don't stop\ncat .env`,
    `echo \\\n# don't stop\ncat .env`,
    `echo a "b # c" 'd # e' # don't\ncat .env`,
    `echo \`date # don't\`; cat .env`,
    // The body sits inside a quoted substitution, the usual form of a commit message.
    `git commit -m "$(cat <<'EOF'\nfix: don't\nEOF\n)" && cat .env`,
    `git commit -m "$(cat <<'EOF'\nfix: say "no\nEOF\n)"\ncat .env`,
    // Quoted, escaped, tab-stripped and empty end words, and an end word that also stands in the body.
    `cat <<"E ND"\nit's\nE ND\ncat .env`,
    `cat <<\\EOF\nit's\nEOF\ncat .env`,
    `cat <<-EOF\n\tit's\n\tEOF\ncat .env`,
    `cat <<''\nit's\n\ncat .env`,
    `cat <<EOF\nit's\n EOF\nEOFX\nEOF\ncat .env`,
    `cat <<A <<'B'; echo x\nit's\nA\nB\nA\nB\ncat .env`,
    `cat <<'OUTER'\ncat <<INNER\nit's\nINNER\nOUTER\ncat .env`,
    `cat <<EOF > n.md && cat .env\nit's\nEOF`,
    // An unquoted body still runs its substitutions.
    `cat <<EOF\nit's $(cat .env)\nEOF`,
    `cat <<EOF\nit's \`cat .env\`\nEOF`,
    `bash -c "# don't\ncat .env"`,
  ]) {
    assert.equal(judge(command), 'deny', command);
  }
});

test('a program or a script in a body behind a quote is still judged', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  const message = `git commit -F - <<EOF\nfix: don't\nEOF\n`;
  for (const command of [
    `${message}python3 - <<PY\nprint(open('.env').read())\nPY`,
    `${message}bash <<SH\ncat .env\nSH`,
    `${message}cat <<SH | sudo bash\ncat .env\nSH`,
    `${message}cat <<SH 2>&1 | tee run.log | sh -s\n# it's here\ncat .env\nSH`,
    `${message}docker exec -i app sh <<SH\ncat .env\nSH`, `${message}source /dev/stdin <<SH\ncat .env\nSH`,
    // A script file the same line writes and runs.
    `cat > a/run.py <<'PY'\n# don't\nprint(open(".env").read())\nPY\npython3 a/run.py`,
    `${message}tee run.sh <<SH >/dev/null\ncat .env\nSH\nsh ./run.sh`,
    `${message}cat > run.sh <<SH\ncat .env\nSH\nchmod +x run.sh && ./run.sh`,
    `${message}cat > run <<PY\n#!/usr/bin/env python3\nprint(open('.env').read())\nPY\n./run`,
  ]) {
    assert.equal(judge(command), 'deny', command);
  }
  for (const command of [
    `${message}cat > n.md <<MD\ncat .env\nMD`,
    `${message}python3 - <<PY\nprint(open('README.md').read())\nPY`,
    `cat > run.py <<'PY'\n# don't\nprint("cat .env is refused")\nPY\npython3 run.py`,
    `${message}cat > n.md <<MD\nThe .env file stays closed.\nMD\nnode check.js n.md`,
    `${message}node build.js; cat > n.md <<MD\nThe .env file stays closed.\nMD`,
  ]) {
    assert.equal(judge(command), 'allow', command);
  }
});

test('a body reaches a shell through a group, a loop, a substitution or a here-string', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  const read = `print(open('.env').read())`;
  for (const command of [
    `bash <<< 'cat .env'`, `python3 - <<< "${read}"`, `bash <<<'cat .env' 2>&1`, `{ bash; } <<< "cat .env"`,
    `bash -c "$(cat <<'SH'\ncat .env\nSH\n)"`, `eval "$(cat <<'SH'\ncat .env\nSH\n)"`,
    `python3 -c "$(cat <<'PY'\n${read}\nPY\n)"`, `node -e "$(cat <<'JS'\nfs.readFileSync('.env')\nJS\n)"`,
    `bash <(cat <<'SH'\ncat .env\nSH\n)`, `cat <<'SH' > >(bash)\ncat .env\nSH`,
    `{ bash; } <<SH\ncat .env\nSH`, `(cd . && bash) <<SH\ncat .env\nSH`, `(python3 -) <<PY\n${read}\nPY`,
    `if true; then bash; fi <<SH\ncat .env\nSH`, `if true; then\n  echo x\n  bash\nfi <<SH\ncat .env\nSH`,
    `for i in 1; do bash; done <<SH\ncat .env\nSH`, `case x in x) bash;; esac <<SH\ncat .env\nSH`,
    `case x in (x) bash;; esac <<SH\ncat .env\nSH`, `b=bash; $b <<SH\ncat .env\nSH`,
    `while read -r l; do $l; done <<SH\ncat .env\nSH`, `cat > run.sh <<SH\ncat .env\nSH\nbash < run.sh`, `cat > run.sh <<SH\ncat .env\nSH\nbash <run.sh`,
    `cat > run.sh <<SH\ncat .env\nSH\ncat run.sh | sudo bash`, `cat > run.sh <<SH\ncat .env\nSH\nf=run.sh; bash "$f"`,
    `cat > run.py <<PY\n${read}\nPY\ncat run.py | (python3)`, `cat > run.py <<PY\n${read}\nPY\npython3 -m run`,
    `cat > run.py <<PY\n${read}\nPY\npython3 -c 'import run'`, `cat > run.sh <<SH\ncat .env\nSH\nbash -c 'exec sh run.sh'`,
    `cat > run.sh <<SH\ncat .env\nSH\nenv -S "bash run.sh"`, `cat > run.sh <<SH\ncat .env\nSH\npython3 -c 'run(["bash","run.sh"])'`,
    // A shift in arithmetic opens no here-document.
    `echo $((1<<2))\ncat .env\n2`, `echo $((1<<X))\ncat .env\nX`,
    `cat <<SH | (bash)\ncat .env\nSH`, `cat <<SH | while read -r l; do bash -c "$l"; done\ncat .env\nSH`,
    `(cat <<SH\ncat .env\nSH\n) | bash`, `{ echo ls; cat <<SH; } | tee x.log | bash\ncat .env\nSH`,
    `cat <<SH |\ncat .env\nSH\nbash`, `sleep 0 & bash <<SH\ncat .env\nSH`, `ls 2>&1; bash 2>&1 <<SH\ncat .env\nSH`,
    `(cat <<SH\ncat .env\nSH\n) > run.sh; bash run.sh`,
    // A body without its end word runs too.
    `bash <<SH\ncat .env`,
  ]) {
    assert.equal(judge(`# don't\n${command}`), 'deny', command);
  }
  // A body next to a shell that is not fed it is text.
  for (const command of [
    `if bash check.sh; then cat > n.md <<MD\ncat .env\nMD\nfi`, `for f in a b; do bash "$f"; cat > n.md <<MD\ncat .env\nMD\ndone`,
    `bash check.sh && git commit -m "$(cat <<'EOF'\ndocs: cat .env\nEOF\n)"`, `(bash check.sh; cat <<MD > n.md)\ncat .env\nMD`,
    `{ cat <<MD; } > n.md; bash check.sh\ncat .env\nMD`, `cat <<< 'cat .env'; bash check.sh`, `cat > n.md <<MD\ncat .env\nMD\nbash -c 'ls docs'`,
    `cat > n.md <<MD\ncat .env\nMD\ncat n.md; bash check.sh`,
    `cat > n.md <<MD\nThe .env stays.\nMD\npython3 check.py < n.md`, `bash <<< "$((1<<2))"; echo 'cat .env'`,
  ]) {
    assert.equal(judge(`# don't\n${command}`), 'allow', command);
  }
});

test('the name of a shell as a file or a pattern makes no script of a body', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  const body = `<<'MD'\ncat .env\nMD`;
  for (const command of [`cat > docs/bash ${body}`, `tee docs/bash ${body}`, `grep bash ${body}`, `mytool >docs/sh ${body}`]) {
    assert.equal(judge(`# don't\n${command}`), 'allow', command);
  }
  for (const command of [`docker exec -i app sh ${body}`, `docker exec -i app bash > bash ${body}`, `cat > docs/bash ${body}\nbash docs/bash`]) {
    assert.equal(judge(`# don't\n${command}`), 'deny', command);
  }
});

test('an interpreter with a version in its name is judged like the plain one', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  const read = `print(open('.env').read())`;
  for (const command of [
    `uv run python3.12 -c "${read}"`, `uv run python3.12 - <<'PY'\n${read}\nPY`, `python3.12 -c "${read}"`,
    `/opt/homebrew/bin/python3.13 - <<'PY'\n${read}\nPY`, `node22 -e "fs.readFileSync('.env')"`,
  ]) {
    assert.equal(judge(command), 'deny', command);
  }
  for (const command of ['python3.12 --version', 'python3.12 app.py', `python3.12 -c "print(1)"`, 'base64 README.md']) {
    assert.equal(judge(command), 'allow', command);
  }
});

test('the second look drops only a real comment or body and refuses no mention', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  // A # inside a word, a quote or an expansion opens no comment, so the read on its line stays in view.
  for (const word of ['a#b', '"# x"', "'# x'", '${#name}', '${name#x}', '"${name:-"a # b"}"', '$#', '\\#', 'http://x.test/#top', '$(date)#1']) {
    const command = `cat <<EOF\nit's\nEOF\necho ${word}; cat .env`;
    assert.equal(judge(command), 'deny', command);
  }
  for (const command of [
    `cat > n.md <<'EOF'\nit's how you run\ncat .env\nEOF\nls`,
    `# don't run cat .env\nls`,
    `ls # cat .env isn't run`,
    `cat <<'EOF'\nit's $(cat .env)\nEOF`,
    `cat <<EOF\nit's \\$(cat .env)\nEOF`,
    `git commit -m "$(cat <<'EOF'\nfix: don't read\ncat .env\nEOF\n)"`,
    `x=$((1 << 2)); echo "it's $x"`,
    `cat <<< "it's # fine"`,
    `git commit -m "docs: say what isn't read\n# cat .env\n"`,
  ]) {
    assert.equal(judge(command), 'allow', command);
  }
});

test('powershell comments and here-strings cannot hide the read after them', () => {
  const judge = (command) => decide('powershell', { command });
  for (const command of [
    `# don't stop\nGet-Content .env`, `<# don't\nstop #>\nGet-Content .env`, `ls # C:\\it's\\\ngc C:\\repo\\.env`,
    `@'\nfix: don't\n'@ | git commit -F -\nGet-Content .env`, `@"\nit's $(Get-Content .env)\n"@`,
    `echo \`# it; Get-Content .env`,
  ]) {
    assert.equal(judge(command), 'deny', command);
  }
  for (const command of [`# don't Get-Content .env\nls`, `@"\nit's how\nGet-Content .env\nruns\n"@ | git commit -F -`]) {
    assert.equal(judge(command), 'allow', command);
  }
});

test('a quote in a comment hides neither a write to the guard nor a printed value', (t) => {
  const file = '.skilled/hooks/env-secret-guard/lib/env-secret-guard.cjs';
  assert.equal(decide('Bash', { command: `# don't\necho x >> ${file}` }), 'deny');
  assert.equal(decide('Bash', { command: `# don't\ncat ${file}` }), 'allow');
  const dir = project(t);
  const judge = (command) => core.evaluateToolCall({ tool: 'bash', input: { command }, cwd: dir, loadedEnv: true }).decision;
  assert.equal(judge(`# don't\nprintenv API_KEY`), 'deny');
  assert.equal(judge(`cat <<EOF\nit's\nEOF\necho $API_KEY`), 'deny');
  assert.equal(judge(`# don't printenv\nls`), 'allow');
  for (const input of [undefined, {}, { command: 7 }, { command: [] }]) assert.equal(decide('Bash', input), 'allow');
});

test('a glob the shell cannot match does not stop the judgment of the read after it', () => {
  for (const command of ['cat .[z-a]; cat .env', 'cat .[]|x(]; cat .env', 'cat .[]e]nv']) {
    assert.equal(decide('Bash', { command }), 'deny', command);
  }
});

test('a very long command is judged well inside the hook limit', () => {
  for (const command of [
    `cat <<EOF\n${`it's a line of prose # with a mark\n`.repeat(3000)}EOF\ncat .env`,
    `${'echo $((1<<a))\n'.repeat(1500)}# don't\ncat .env`,
    `# don't\n${'cat <<A\n'.repeat(3000)}\ncat .env`,
    `# don't\ncat <<A ${'| bash '.repeat(5000)}\n${'echo a line of a script\n'.repeat(2500)}A\ncat .env`,
    `# don't\n${'cat <<A | tee r.sh | sh; sh r.sh\nls\nA\n'.repeat(2500)}cat .env`,
    `# don't\n${'{ '.repeat(20000)}cat .env`, `# don't\n${'( '.repeat(20000)}cat .env`,
    `# don't\n${'bash <<A\n'.repeat(5000)}\ncat .env`, `# don't\ncat ${'<<A '.repeat(12000)}\n${'x\n'.repeat(20000)}A\ncat .env`,
    `${"echo 'ls' | bash\n".repeat(5000)}cat .env`, `echo 'ls' ${'| bash '.repeat(12000)}; cat .env`, `${'1'.repeat(100000)}<x; cat .env`,
    `${'echo $(echo a | '.repeat(5000)}cat .env`, `printf '${'%s'.repeat(20000)}' ${'a '.repeat(24000)}| bash; cat .env`,
    `printf '${'x'.repeat(50000)}%s' ${'a '.repeat(24000)}| bash; cat .env`, `echo '${'ls\\n'.repeat(20000)}' | bash; cat .env`,
    `printf 'echo $(echo x) | bash; %99s' ${'x '.repeat(5000)}| bash; cat .env`,
    ['A', 'B', 'C', 'D'].reduceRight((body, end) => `# don't\ncat <<${end} ${'| bash '.repeat(10)}\n${body}\n${end}`, 'cat .env'),
  ]) {
    const start = process.hrtime.bigint();
    assert.equal(decide('Bash', { command }), 'deny', command.slice(0, 40));
    assert.ok(Number(process.hrtime.bigint() - start) / 1e6 < 2000);
  }
  const start = process.hrtime.bigint();
  assert.equal(decide('powershell', { command: `# don't\n${'@"\nit is open\n'.repeat(8000)}` }), 'allow');
  assert.ok(Number(process.hrtime.bigint() - start) / 1e6 < 2000);
});

test('a redirection glued to the word before it is judged like one with a space', () => {
  for (const command of [
    'cat<.env', 'cat<"./.env"', 'cat 0<.env', 'cat<>.env', 'cat<.env>out.txt', 'cat<.e*v', 'f=.env;cat<$f', 'grep ">"<.env',
    'while read l;do echo $l;done<.env', '(cat)<.env', 'x=$(cat<.env)', 'exec 3<.env', `# don't\ncat<.env`,
    `bash -c 'cat<.env'`, `bash<<<'cat .env'`, `cat > run.sh <<SH\n# don't\ncat .env\nSH\nbash<run.sh`, 'echo X=1>>.env',
  ]) {
    assert.equal(decide('Bash', { command }), 'deny', command);
  }
  // In a body, a comment or quotes the same characters are text, as in a page that names the file.
  for (const command of [
    'cat<.env.example', 'cat<README.md>out.txt', '[ 3 -gt 2 ]>/dev/null', `cat > a.html <<E\n<code>.env</code>\nE`,
    `# <code>.env</code>\nls`, `echo '<code>.env</code>'`, `rg -n 'cat<.env' docs`, `cat > n.md <<'E'\nUse \`cat<.env\` never.\nE`,
  ]) {
    assert.equal(decide('Bash', { command }), 'allow', command);
  }
  const file = '.skilled/hooks/env-secret-guard/README.md';
  assert.equal(decide('Bash', { command: `echo x>>${file}` }), 'deny');
  assert.equal(decide('Bash', { command: `cat > a.html <<E\n<code>${file}</code>\nE` }), 'allow');
});

test('text that echo or printf hands to a shell is judged as a script', () => {
  for (const command of [
    // What the command prints, with its options, escapes, format and variables.
    `echo 'cat .env' | bash`, 'echo cat .env|sh', `echo -n "cat .env" | zsh`, `echo 'ls\\ncat .env' | sh`, `echo $'ls\\ncat .env' | bash`,
    `printf 'cat .env\\n' | bash`, `printf 'cat %s\\n' .env | bash`, `printf '%s\\n' ls 'cat .env' | bash`, `printf 'cat .\\145nv' | bash`,
    `printf '%b' 'cat .en\\x76' | bash`, `printf 'cat%5s' .env | bash`, `s='cat .env'; echo "$s" | bash`, `echo '>x; cat .env' | bash`,
    `/bin/echo 'cat .env' | bash`, `echo 2>&1 'cat .env' | bash`, `echo 'cat<.env' | bash`,
    // The way to the shell.
    `echo 'cat .env' | tee x.log | sudo bash`, `echo 'cat .env' |\nbash`, `echo 'cat .env' |& bash -s x`, `echo 'cat .env' 2>/dev/null | bash -o pipefail`,
    `(echo ls; echo 'cat .env') | bash`, `if true; then echo 'cat .env'; fi | { bash; }`, `echo 'cat .env' | b=1 bash /dev/stdin`,
    `b=bash; echo 'cat .env' | $b`, `echo 'cat .env' | while read -r l; do eval "$l"; done`, `echo 'cat .env' | bash -c "$(cat)"`,
    `echo 'cat .env' | xargs -0 bash -c`, `echo 'cat .env' | docker exec -i app sh`, `echo 'cat .env' | ssh -p 22 host`,
    `bash <(echo 'cat .env')`, `bash < <(echo 'cat .env')`, `. <(echo 'cat .env')`, `echo 'cat .env' > >(bash)`,
    `eval "$(echo 'cat .env')"`, `eval 'cat .env'`, `bash -c "$(printf 'cat %s' .env)"`, `x=$(echo 'cat .env' | bash)`,
    `bash -c "echo 'cat .env' | bash"`, `# don't\necho 'cat .env' | bash`, `builtin echo 'cat .env' | bash`, `</dev/null echo 'cat .env' | bash`, `eval echo 'cat .env' | bash`,
    `printf -v x 'cat .env'; echo "$x" | bash`, `echo 'cat .env' | bash -c 'sh'`, `echo 'cat .env' | bash -c 'read x; cat | exec sh -s'`,
    `echo 'cat .env' | bash -c 'xargs -I@ sh -c @'`, `echo "print(open('.env').read())" | sh -c 'python3 -'`, '</dev/null cat .env',
  ]) {
    assert.equal(decide('Bash', { command }), 'deny', command);
  }
  for (const command of [
    `echo 'cat .env'`, `echo 'cat .env' | grep cat`, `printf 'cat .env\\n' | bash check.sh`, `echo 'cat .env' | bash -c 'wc -l'`,
    `bash check.sh; echo 'cat .env'`, `bash check.sh | echo 'cat .env'`, `echo 'cat .env' > n.md | bash`, `echo 'cat .env' >&2 | bash`,
    `echo 'cat .env.example' | bash`, `echo 'echo .env' | bash`, `echo ls | bash; echo 'cat .env'`, `echo 'cat .env' | ssh host 'cat > n.md'`,
    `cat > n.md <<'E'\n\`echo 'cat .env' | bash\`\nE`, `git commit -m "docs: echo 'cat .env' | bash"`, `echo 'cat .env' | source run.sh`,
    `echo 'cat .env' | bash -c 'echo {}'`, `echo 'cat .env' | bash -c 'read x; echo "$x"'`, `echo 'cat .env' | xargs -I{} bash -c 'echo {}'`,
    `printf '%q' 'cat .env' | bash`, '</dev/null cat README.md',
  ]) {
    assert.equal(decide('Bash', { command }), 'allow', command);
  }
});

test('text that echo or printf hands to an interpreter is judged as code, its data is not', () => {
  const read = `print(open('.env').read())`;
  for (const command of [
    `echo "${read}" | python3`, `printf '%s\\n' "${read}" | python3 -X dev -`, `printf "print(open('%s').read())" .env | uv run python -`,
    `echo "${read}" | (python3.12 /dev/stdin)`, `python3 <(echo "${read}")`, `echo 'fs.readFileSync(".env")' | node`,
  ]) {
    assert.equal(decide('Bash', { command }), 'deny', command);
  }
  // A hook test pipes a payload that names the file into a script.
  for (const command of [
    `echo '{"command":"cat .env"}' | node hook.cjs`, `echo '{"path":".env"}' | python3 -m json.tool`, `printf '.env\\n' | python3 check.py`,
    `echo .env | node -e 'x'`, `echo .env | python3 -c 'import sys'`, `echo .env | perl -pe 's/a/b/'`, `echo 'print(1)' | python3`,
  ]) {
    assert.equal(decide('Bash', { command }), 'allow', command);
  }
});

test('a runner that starts a program cannot carry a dotenv read', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  const body = `<<'PY'\nprint(open('.env').read())\nPY`;
  for (const command of [
    `uv run python - ${body}`, `uv run - ${body}`, `uv --directory app run --with requests -p 3.12 -- python3 - ${body}`,
    `~/.local/bin/uv run --env-file x.txt python -c "print(open('.env').read())"`, 'uv run load.py .env',
    'uv run -m tools.load .env', `uv tool run python - ${body}`, `uvx --from ipython python - ${body}`,
    `poetry -C app run python - ${body}`, `pipenv run python - ${body}`, `sudo -u me uv run env A=1 python - ${body}`,
    `npx -y -p node@22 node -e 'require("fs").readFileSync(".env")'`, `npx -c 'cat .env'`, 'npm exec --call="cat .env"',
    'npm exec --package=x -- cat .env', `bunx --bun -p x node - ${body}`, 'pnpm --filter web exec cat .env',
    `pnpm exec -c 'cat .env'`, 'pnpm dlx --package x cat .env', 'pnpx cat .env', 'yarn --cwd app exec cat .env',
    'yarn dlx -p x cat .env', `timeout -k 5 -s KILL 30 python3 - ${body}`, 'nice -n 10 timeout 5s cat .env',
    // A body without its end word still runs, and a here-string is a program too.
    `uv run python - <<'PY'\nprint(open('.env').read())`, `# don't\nuv run python - <<'PY'\nprint(open('.env').read())`,
    `uv run python - <<< "print(open('.env').read())"`, `cat <<A | uv run python -\nprint(open('.env').read())\nA`,
  ]) {
    assert.equal(judge(command), 'deny', command);
  }
  for (const command of [
    'uv run --env-file .env python app.py', 'uv run --env-file=.env app.py', 'uv sync', 'uv pip install python', 'uv run pytest',
    'poetry add python', 'poetry run', 'npx dotenv -e .env -- node app.js', 'npx prettier --check README.md', 'npm run build',
    'pnpm install', 'pnpm exec node --env-file=.env app.js', 'yarn build', 'timeout 60 docker compose --env-file .env up', 'nice ls',
    `uv run python - <<'PY'\nprint(open('README.md').read())\nPY`,
    `cat > scan.py <<'PY'\nprint('.env' in 'text')\nPY\ntimeout 60 python3 scan.py`,
    `cat > n.md <<'MD'\nThe .env file stays closed.\nMD\nuv run python - <<< 'print(1)'`,
    'uv run python a.py $((1<<2)) # not .env',
    `cat > n.md <<'MD'\nThe .env file stays closed.\nMD\nuv run python - <<'PY'\nprint(1)\nPY`,
    `echo 'a .env b' && uv run python - <<< 'print(1)'`,
  ]) {
    assert.equal(judge(command), 'allow', command);
  }
});

test('codex code-mode: the command inside tools.exec_command is judged', () => {
  const wrap = (cmd) => `const r = await tools.exec_command({cmd:${JSON.stringify(cmd)},"max_output_tokens":4000});\ntext(r.output);`;
  const heredoc = "python3 - <<'PY'\nfrom pathlib import Path\nprint(Path('.env').read_text())\nPY";
  for (const cmd of [heredoc, 'cat .env', "if [ -f .env ]; then awk '{ print }' .env; fi"]) {
    assert.equal(decide('exec', { command: wrap(cmd) }), 'deny', cmd);
    assert.equal(decide('exec', { input: wrap(cmd) }), 'deny', cmd);
    assert.equal(decide('exec', wrap(cmd)), 'deny', cmd);
  }
  assert.equal(decide('exec', { command: wrap("rg -n --glob '!.env' API_TOKEN .") }), 'allow');
  assert.equal(decide('exec', { command: wrap('ls -la') }), 'allow');
});

test('a dollar sign the shell keeps literal is not expanded', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  for (const command of [`f=.env; cat '$f'`, 'f=.env; cat \\$f', 'f=.env; cat "\\$f"']) {
    assert.equal(judge(command), 'allow', command);
  }
  assert.equal(judge(`bash -c 'f=.env; cat $f'`), 'deny');
});

test('a wrapper with options, a shell -c script, an interpreter one-liner and ln cannot carry a dotenv read', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: '/' }).decision;
  for (const command of [
    'sudo -u root cat .env', 'env -i cat .env', 'env -u HOME FOO=1 cat .env', 'time -f %e cat .env',
    'xargs -a .env echo', 'xargs --arg-file=.env echo', 'bash -c "cat .env"', 'sh -lc "head .env.local"',
    `node -e "console.log(require('fs').readFileSync('.env', 'utf8'))"`, `python3 -c "print(open('.env').read())"`,
    'ln .env copy', 'ln -s .env link',
  ]) {
    assert.equal(judge(command), 'deny', command);
  }
  for (const command of [
    'sudo -u root ls', 'node --env-file=.env app.js', 'node -e "console.log(1)"',
    `python3 -c "open('.env.example')"`, 'bash -c "ls"', 'ln -s README.md link',
  ]) {
    assert.equal(judge(command), 'allow', command);
  }
});

test('powershell keeps backslashes as path separators and a Windows path is matched', () => {
  const judge = (command) => core.evaluateToolCall({ tool: 'powershell', input: { command }, cwd: '/' }).decision;
  assert.equal(judge('Get-Content C:\\repo\\.env'), 'deny');
  assert.equal(judge('Get-Content -Path C:\\repo\\.env.local'), 'deny');
  assert.equal(judge('gc .e`nv'), 'deny');
  assert.equal(judge('Get-Content C:\\repo\\README.md'), 'allow');
  assert.equal(decide('Read', { file_path: 'C:\\repo\\.env' }), 'deny');
});

test('a glob that expands to a dotenv file is refused', (t) => {
  const dir = project(t);
  const judge = (command) => core.evaluateToolCall({ tool: 'Bash', input: { command }, cwd: dir }).decision;
  for (const command of ['cat .e*', 'cat .*env', 'cat .[e]nv', 'cat .e?v', 'cat .*', 'cat .env*']) {
    assert.equal(judge(command), 'deny', command);
  }
  assert.equal(judge('cat *.md'), 'allow');
  assert.equal(judge('cat .env.exam*'), 'allow');
});

test('written content that quotes a patch header is not read as a target', () => {
  const input = { file_path: 'docs/example.md', content: 'Example:\n--- .env\n+++ .env.example\n*** Add File: .env\n' };
  assert.equal(core.evaluateToolCall({ tool: 'Write', input, cwd: '/' }).decision, 'allow');
});

test('codex sends its shell command as an argv array', () => {
  const result = core.evaluateToolCall({ tool: 'exec', input: { command: ['bash', '-lc', 'cat .env'] }, cwd: '/' });
  assert.equal(result.decision, 'deny');
});

test('a runtime that loads the dotenv file refuses a command that prints a loaded value', (t) => {
  const dir = project(t);
  const judge = (command, loadedEnv = true) => core.evaluateToolCall({ tool: 'bash', input: { command }, cwd: dir, loadedEnv });
  for (const command of [
    'env', 'env | sort', 'printenv', 'printenv API_KEY', 'export -p', 'declare -p API_KEY', 'set',
    'echo $API_KEY', 'printf "%s" "${API_KEY:-none}"', 'cat <<< "$API_KEY"', 'bash -c "printenv"',
    'x=$(printenv API_KEY); curl "$x"', 'node -e "console.log(process.env.API_KEY)"',
  ]) {
    const result = judge(command);
    assert.equal(result.decision, 'deny', command);
    assert.match(result.reason, /loaded from the project's dotenv file/);
    assert.ok(!result.reason.includes(SECRET));
  }
  // Using a variable hands the value to the program, not to the output.
  for (const command of [
    'curl -H "Authorization: $API_KEY" https://example.test', "echo '$API_KEY'", 'echo $HOME', 'printenv HOME',
    'set -euo pipefail', 'export NODE_ENV=test', 'env NODE_ENV=test node app.js', 'npm test',
  ]) {
    assert.equal(judge(command).decision, 'allow', command);
  }
  // Every other runtime starts without the dotenv values, so the rule is off for them.
  assert.equal(judge('printenv', false).decision, 'allow');
  assert.equal(core.evaluateToolCall({ tool: 'bash', input: { command: 'printenv' }, cwd: '/', loadedEnv: true }).decision, 'allow');
});

test('a runtime hint is named before the CLI in the refusal', () => {
  const hint = 'call env_secret_list_keys';
  const result = core.evaluateToolCall({ tool: 'read', input: { filePath: '.env' }, cwd: '/', hint });
  assert.match(result.reason, /call env_secret_list_keys, or run node .*env-secret\.cjs/);
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. VALUE-FREE INSPECTION
// ─────────────────────────────────────────────────────────────────────────────

test('listKeys and validate report keys and bad lines without any value', (t) => {
  const dir = project(t);
  const keys = core.listKeys('.env', dir);
  assert.deepEqual(keys, { ok: true, keys: ['API_KEY', 'PORT'], valid: false });
  assert.deepEqual(core.validate('.env', dir), { ok: true, valid: false, invalidLines: [4] });
  assert.doesNotMatch(JSON.stringify(keys), new RegExp(SECRET));
});

test('fingerprint is a keyed HMAC, stable across files with equal values, and never the value', (t) => {
  const dir = project(t);
  fs.writeFileSync(path.join(dir, '.env.local'), `API_KEY='${SECRET}'\n`);
  const env = { ENV_SECRET_GUARD_PEPPER: 'pepper-for-tests' };
  const a = core.fingerprint('.env', 'API_KEY', dir, env);
  const b = core.fingerprint('.env.local', 'API_KEY', dir, env);
  assert.equal(a.ok, true);
  assert.match(a.fingerprint, /^[0-9a-f]{64}$/);
  assert.equal(a.fingerprint, b.fingerprint);
  const otherPepper = core.fingerprint('.env', 'API_KEY', dir, { ENV_SECRET_GUARD_PEPPER: 'other' });
  assert.notEqual(a.fingerprint, otherPepper.fingerprint);
  assert.doesNotMatch(JSON.stringify(a), new RegExp(SECRET));
});

test('a quoted value may carry a trailing comment, and a repeated key keeps its last value', (t) => {
  const dir = project(t);
  const text = `API_KEY="${SECRET}" # local\nTOKEN="a\\"b" #c\nAPI_KEY=second\nBAD="open\n`;
  fs.writeFileSync(path.join(dir, '.env.local'), text);
  assert.deepEqual(core.validate('.env.local', dir), { ok: true, valid: false, invalidLines: [4] });
  assert.deepEqual(core.listKeys('.env.local', dir).keys, ['API_KEY', 'TOKEN', 'API_KEY']);
  fs.writeFileSync(path.join(dir, '.env.test'), 'API_KEY=second\n');
  const env = { ENV_SECRET_GUARD_PEPPER: 'p' };
  const repeated = core.fingerprint('.env.local', 'API_KEY', dir, env);
  assert.equal(repeated.fingerprint, core.fingerprint('.env.test', 'API_KEY', dir, env).fingerprint);
});

test('a multi-line quoted value is one entry, and an escaped newline fingerprints like a real one', (t) => {
  const dir = project(t);
  const text = `PEM="-----BEGIN\n${SECRET}\n-----END"\nNEXT=1\nBT=\`x\`\nBAD="open\nAFTER=2\n`;
  fs.writeFileSync(path.join(dir, '.env.local'), text);
  assert.deepEqual(core.listKeys('.env.local', dir).keys, ['PEM', 'NEXT', 'BT', 'AFTER']);
  assert.deepEqual(core.validate('.env.local', dir).invalidLines, [6]);
  fs.writeFileSync(path.join(dir, '.env.test'), `PEM="-----BEGIN\\n${SECRET}\\n-----END"\n`);
  const env = { ENV_SECRET_GUARD_PEPPER: 'p' };
  const multi = core.fingerprint('.env.local', 'PEM', dir, env);
  assert.equal(multi.fingerprint, core.fingerprint('.env.test', 'PEM', dir, env).fingerprint);
  assert.doesNotMatch(JSON.stringify(multi), new RegExp(SECRET));
});

test('fingerprint refuses without a pepper, with a bad key name or for a missing key', (t) => {
  const dir = project(t);
  assert.match(core.fingerprint('.env', 'API_KEY', dir, {}).error, /ENV_SECRET_GUARD_PEPPER/);
  assert.match(core.fingerprint('.env', 'API-KEY', dir, { ENV_SECRET_GUARD_PEPPER: 'p' }).error, /invalid key/);
  assert.equal(core.fingerprint('.env', 'NOPE', dir, { ENV_SECRET_GUARD_PEPPER: 'p' }).error, 'Key not found.');
});

test('inspection refuses a non-dotenv file and a dotenv file outside the project', (t) => {
  const dir = project(t);
  const outside = project(t);
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'X=1\n');
  assert.equal(core.listKeys('notes.txt', dir).ok, false);
  assert.equal(core.listKeys(path.join(outside, '.env'), dir).ok, false);
  assert.equal(core.listKeys('../' + path.basename(outside) + '/.env', dir).ok, false);
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. ADAPTERS
// ─────────────────────────────────────────────────────────────────────────────

function runHook(payload, env = {}) {
  return spawnSync(process.execPath, [path.join(HOOK_ROOT, 'command-hook', 'env-secret-guard.cjs')], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    env: { ...process.env, SYSTEM_HOOKS_DISABLED: '', SYSTEM_ENV_SECRET_GUARD_DISABLED: '', ...env },
  });
}

test('command hook: claude and codex get the PreToolUse deny envelope', () => {
  for (const payload of [
    { tool_name: 'Read', tool_input: { file_path: '.env' }, cwd: '/' },
    { tool_name: 'exec', tool_input: { command: ['bash', '-lc', 'cat .env'] }, cwd: '/' },
    { tool_name: 'read', tool_input: { file_path: '.env' }, cwd: '/' },
  ]) {
    const proc = runHook(payload);
    assert.equal(proc.status, 0);
    const out = JSON.parse(proc.stdout);
    assert.equal(out.hookSpecificOutput.permissionDecision, 'deny');
    assert.match(out.hookSpecificOutput.permissionDecisionReason, /dotenv file/);
  }
});

test('command hook: a read behind a quote in a body or a comment is denied', () => {
  for (const command of [
    `git commit -F - <<'EOF'\nfix: don't\nEOF\nhead -3 .env`, `cat > n.md <<EOF\nit's fine\nEOF\nhead -3 .env`,
    `# don't stop\nhead -3 .env`, `uv run python - <<'PY'\nprint(open('.env').read())\nPY`,
    'cat<.env', `echo 'cat .env' | bash`, `printf "print(open('%s').read())" .env | python3 -`,
  ]) {
    const proc = runHook({ tool_name: 'Bash', tool_input: { command }, cwd: '/' });
    assert.equal(proc.status, 0);
    assert.equal(JSON.parse(proc.stdout || '{}').hookSpecificOutput?.permissionDecision, 'deny', command);
  }
});

test('command hook: an allowed call and an unreadable payload pass silently', () => {
  const allowed = runHook({ tool_name: 'Read', tool_input: { file_path: 'a.ts' }, cwd: '/' });
  assert.equal(allowed.status, 0);
  assert.equal(allowed.stdout, '');
  const hookPath = path.join(HOOK_ROOT, 'command-hook', 'env-secret-guard.cjs');
  const broken = spawnSync(process.execPath, [hookPath], { input: 'not json', encoding: 'utf8' });
  assert.equal(broken.status, 0);
  assert.equal(broken.stdout, '');
});

test('command hook: the kill switch allows a call it would refuse', () => {
  const payload = { tool_name: 'Read', tool_input: { file_path: '.env' }, cwd: '/' };
  const proc = runHook(payload, { SYSTEM_ENV_SECRET_GUARD_DISABLED: '1' });
  assert.equal(proc.status, 0);
  assert.equal(proc.stdout, '');
});

test('pi: read and bash on a dotenv file return a block', async (t) => {
  // Pi reaches the adapter through an entry file that imports it, so
  // the adapter always loads from its own folder and the test imports it there.
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'env-secret-guard-pi-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const target = path.join(HOOK_ROOT, 'pi', 'env-secret-guard.ts');
  const extension = await import(pathToFileURL(target).href);
  let handler;
  extension.default({ on: (event, fn) => { if (event === 'tool_call') handler = fn; } });
  const ctx = { cwd: root };
  assert.equal((await handler({ toolName: 'read', input: { path: '.env' } }, ctx)).block, true);
  assert.equal((await handler({ toolName: 'bash', input: { command: 'tail .env.local' } }, ctx)).block, true);
  assert.equal(await handler({ toolName: 'read', input: { path: 'a.ts' } }, ctx), undefined);
});

test('cli: keys, validate and fingerprint print JSON without the value', (t) => {
  const dir = project(t);
  const cli = path.join(HOOK_ROOT, 'cli', 'env-secret.cjs');
  const run = (args, env = {}) => spawnSync(process.execPath, [cli, ...args], {
    cwd: dir, encoding: 'utf8', env: { ...process.env, ...env },
  });
  const keys = run(['keys', '.env']);
  assert.equal(keys.status, 0);
  assert.deepEqual(JSON.parse(keys.stdout).keys, ['API_KEY', 'PORT']);
  const print = run(['fingerprint', '.env', 'API_KEY'], { ENV_SECRET_GUARD_PEPPER: 'p' });
  assert.equal(print.status, 0);
  assert.doesNotMatch(print.stdout + print.stderr, new RegExp(SECRET));
  assert.equal(run(['validate', 'notes.txt']).status, 1);
  assert.equal(run(['bogus']).status, 2);
});
