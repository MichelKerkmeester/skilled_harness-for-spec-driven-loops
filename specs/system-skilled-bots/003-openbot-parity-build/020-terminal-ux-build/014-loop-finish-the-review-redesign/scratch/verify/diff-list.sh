#!/bin/bash
# The 013 implementation summary accounts for every row where a recorded mockup frame still
# differs from its target frame. The script diffs the frames itself: each differing row number
# (1-based, top row is 1) must be cited in that mockup's section as "row N" or "rows A to B", and
# each section needs at least one bullet. A frame with no differing row needs only its heading.
set -u
ROOT=$(git rev-parse --show-toplevel) || exit 1
B="$ROOT/specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build"
G="$ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/mockups.txt"
node - "$B/implementation-summary.md" "$B/scratch/mockup-frames.md" "$G" <<'JS'
const fs = require('node:fs');
const [summaryPath, targetPath, goldenPath] = process.argv.slice(2);
const summary = fs.readFileSync(summaryPath, 'utf8');
const targetText = fs.readFileSync(targetPath, 'utf8').split('\n');
const golden = fs.readFileSync(goldenPath, 'utf8').split('\n');

function target(n) {
  const h = targetText.findIndex((l) => l.startsWith(`### Mockup ${n} `));
  const open = targetText.findIndex((l, i) => i > h && l.startsWith('```'));
  const rows = [];
  for (const l of targetText.slice(open + 1)) {
    if (l.startsWith('```')) break;
    const c = Array.from(l);
    rows.push(c.slice(1, c.length - 1).join('').trimEnd());
  }
  return rows;
}
function recorded(n) {
  const s = golden.findIndex((l) => l.startsWith(`=== Mockup ${n} `));
  const rows = [];
  for (const l of golden.slice(s + 1)) {
    if (l.startsWith('style ') || l.startsWith('cursor ') || l.startsWith('=== ')) break;
    rows.push(l.trimEnd());
  }
  return rows;
}
function section(n) {
  const m = summary.match(new RegExp(`^### Mockup ${n} [^\\n]*\\n([\\s\\S]*?)(?=^#{2,3} |(?![\\s\\S]))`, 'm'));
  return m ? m[1] : null;
}
function cited(text) {
  const set = new Set();
  for (const m of text.matchAll(/\brows?\s+(\d+)(?:\s*(?:to|-|–)\s*(\d+))?/gi)) {
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) set.add(i);
  }
  return set;
}
let ok = true;
for (const n of [1, 2, 3, 4]) {
  const t = target(n);
  const r = recorded(n);
  const diff = [];
  for (let i = 0; i < Math.max(t.length, r.length); i++) {
    if ((t[i] ?? '') !== (r[i] ?? '')) diff.push(i + 1);
  }
  const s = section(n);
  if (s === null) { console.log(`FAIL mockup ${n}: no "### Mockup ${n} " section`); ok = false; continue; }
  const bullets = (s.match(/^- .+/gm) || []).length;
  const c = cited(s);
  const missing = diff.filter((i) => !c.has(i));
  const pass = missing.length === 0 && (diff.length === 0 || bullets > 0);
  console.log(`${pass ? 'PASS' : 'FAIL'} mockup ${n}: ${diff.length} differing rows, ${bullets} bullets, uncited rows: ${missing.join(', ') || 'none'}`);
  ok = ok && pass;
}
process.exit(ok ? 0 : 1);
JS
