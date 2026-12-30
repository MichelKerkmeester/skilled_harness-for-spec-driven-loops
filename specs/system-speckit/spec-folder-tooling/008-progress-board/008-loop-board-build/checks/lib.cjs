'use strict';
// Shared by the checks. Each check collects faults and exits 1 when there is one.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), cp = require('node:child_process');

// A personal ignore list or hook of the machine must not decide what a test repository commits.
process.env.GIT_CONFIG_GLOBAL = '/dev/null'; process.env.GIT_CONFIG_SYSTEM = '/dev/null';

const PHASE = path.resolve(__dirname, '..'), FEATURE = path.dirname(PHASE);
const ROOT = cp.execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: PHASE, encoding: 'utf8' }).trim();
const SKILLS = path.join(ROOT, '.skilled/skills'), HUB = path.join(SKILLS, 'sk-design'), MODE = path.join(HUB, 'sk-design-loop-artifact');
const DESIGN = path.join(FEATURE, '001-plan-and-page-design/scratch/design');
const LOOP = path.join(SKILLS, 'system-deep-loop/deep-loop/scripts/loop.cjs'), BOARD = path.join(MODE, 'scripts/board.cjs');
const read = (f) => fs.readFileSync(f, 'utf8'), has = (f) => fs.existsSync(f);

const faults = []; let passed = 0;
function ok(name, cond, extra = '') { if (cond) passed++; else faults.push(name + (extra === '' ? '' : ': ' + String(extra).slice(0, 300))); }
function finish() {
  for (const f of faults.slice(0, 40)) console.log('FAULT ' + f);
  console.log(`${passed} passed, ${faults.length} faults`);
  process.exit(faults.length || !passed ? 1 : 0);
}
function run(cmd, args, opt = {}) {
  const r = cp.spawnSync(cmd, args, { encoding: 'utf8', cwd: ROOT, timeout: 100000, maxBuffer: 1 << 26, ...opt });
  return { code: r.status, out: r.stdout || '', err: r.stderr || (r.error ? r.error.message : '') };
}
const temps = [];
const temp = () => { const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'board-check-'))); temps.push(d); return d; };
process.on('exit', () => temps.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

// A repository with a spec tree, built from {path: text}.
function write(root, files) { for (const [f, t] of Object.entries(files)) { const p = path.join(root, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); } }
const git = (root, ...a) => cp.execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...a], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
function repo(files = {}) { const r = temp(); git(r, 'init', '-q', '-b', 'main'); write(r, { 'README.md': 'x\n', ...files }); git(r, 'add', '-A'); git(r, 'commit', '-qm', 'start'); return r; }

const spec = (title, status) => `---\ntitle: "Feature Specification: ${title}"\n---\n# Feature Specification: ${title}\n\n## 1. METADATA\n\n| Field | Value |\n|-------|-------|\n| **Level** | 1 |\n${status == null ? '' : `| **Status** | ${status} |\n`}| **Created** | 2027-01-01 |\n`;
const goal = (box, extra = '') => `# Goal: x\n\n## 1. DURABLE DIRECTIVE\n\n### Decisions\n\n| ID | Decision |\n|----|----------|\n| D1 | x |\n${extra}\n## 3. COMPLETION CRITERIA\n\n- [${box}] It works.\n\n## 4. LOG\n`;
const tasks = (...boxes) => '# Tasks: x\n\n' + boxes.map((b, n) => `- [${b}] T00${n + 1} Do it\n`).join('');
const ac = (...st) => '# Acceptance\n\n| AC-ID | REQ | Text | Verification | Status | Waiver | Verified-At |\n|--|--|--|--|--|--|--|\n' + st.map((s, n) => `| AC-00${n + 1} | REQ-001 | x | y | ${s} | - | - |\n`).join('');
function phase(dir, title, status, { g = 'x', t = ['x'], a = ['Met'] } = {}) {
  const f = { [dir + '/spec.md']: spec(title, status) };
  if (g !== null) f[dir + '/goal.md'] = goal(g);
  if (t !== null) f[dir + '/tasks.md'] = tasks(...t);
  if (a !== null) f[dir + '/acceptance-criteria.md'] = ac(...a);
  return f;
}
// A loop whose items pass when their file under done/ exists.
function loopPacket(dir, ids, extra = '') {
  return { [dir + '/spec.md']: spec('Import loop', 'In Progress'),
    [dir + '/goal.md']: goal(' ', '| D2 | Loop: graph. Round cap: at most 3 rounds. No-progress exit: stop after 3 failures. |\n'),
    [dir + '/loop.md']: `---\ntitle: "Loop: x"\n---\n\n| id | after | executor | mutates | evidence bar | verify |\n|---|---|---|---|---|---|\n${ids.map((i) => `| ${i} | | local agent | yes | the file ${i} exists | test -f done/${i} |`).join('\n')}\n${extra}` };
}
const loopEnv = (root) => ({ ...process.env, DEEP_LOOP_RUN_INDEX: path.join(root, '.git/run-index.jsonl') });
const loop = (root, dir, cmd, ...a) => run('node', [LOOP, cmd, '--packet', path.join(root, dir), ...a], { cwd: root, env: loopEnv(root) });
const board = (root, dir, cmd, ...a) => run('node', [process.env.CHECK_BOARD || BOARD, cmd, '--packet', path.join(root, dir), ...a], { cwd: root });
const pages = (root) => has(path.join(root, 'specs')) ? fs.readdirSync(path.join(root, 'specs')).filter((f) => f.startsWith('board--') && f.endsWith('.html')).sort() : [];
// The data of a built page, taken out of the page the way a browser reads it.
function dataOf(file) { const s = read(file), at = s.search(/const D\s*=\s*\{/); if (at < 0) return null; const from = s.indexOf('{', at); let depth = 0, str = false; for (let i = from; i < s.length; i++) { const c = s[i]; if (str) { if (c === '\\') i++; else if (c === '"') str = false; } else if (c === '"') str = true; else if (c === '{') depth++; else if (c === '}' && --depth === 0) return JSON.parse(s.slice(from, i + 1)); } return null; }
const dataIn = (root, tab = 'overview') => { const f = pages(root).find((x) => x.endsWith(`--${tab}.html`)); return f ? dataOf(path.join(root, 'specs', f)) : null; };
const itemsOf = (d) => (d ? d.groups.flatMap((g) => g.items) : []);

function chromium() {
  const { chromium: c } = require(path.join(HUB, 'sk-design-md-generator/backend/node_modules/playwright-core'));
  const base = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  const d = has(base) && fs.readdirSync(base).find((x) => x.startsWith('chromium_headless_shell'));
  const exe = d && path.join(base, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell');
  return c.launch(exe && has(exe) ? { executablePath: exe } : {});
}
module.exports = { fs, path, PHASE, FEATURE, ROOT, SKILLS, HUB, MODE, DESIGN, LOOP, BOARD, read, has, ok, finish, run, temp, write, git, repo, spec, goal, tasks, ac, phase, loopPacket, loop, loopEnv, board, pages, dataOf, dataIn, itemsOf, chromium, faults };
