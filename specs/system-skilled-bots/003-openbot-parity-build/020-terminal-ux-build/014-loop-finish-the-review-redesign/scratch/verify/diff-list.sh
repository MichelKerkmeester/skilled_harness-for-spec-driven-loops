#!/bin/bash
# The 013 implementation summary lists the remaining mockup differences under one heading per
# mockup, each heading followed by at least one bullet with its reason.
set -u
ROOT=$(git rev-parse --show-toplevel) || exit 1
S="$ROOT/specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build/implementation-summary.md"
node - "$S" <<'JS'
const fs = require('node:fs');
const text = fs.readFileSync(process.argv[2], 'utf8');
let ok = true;
for (const n of [1, 2, 3, 4]) {
  const m = text.match(new RegExp(`^### Mockup ${n} [^\\n]*\\n([\\s\\S]*?)(?=^#{2,3} |$(?![\\s\\S]))`, 'm'));
  const bullets = m ? (m[1].match(/^- .+/gm) || []).length : 0;
  console.log(`${bullets > 0 ? 'PASS' : 'FAIL'} mockup ${n} difference section has ${bullets} bullets`);
  ok = ok && bullets > 0;
}
process.exit(ok ? 0 : 1);
JS
