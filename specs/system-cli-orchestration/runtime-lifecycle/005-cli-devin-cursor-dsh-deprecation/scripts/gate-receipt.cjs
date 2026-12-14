#!/usr/bin/env node
'use strict';

// Lets a loop verify prove a slow suite gate without running it. The loop
// runner kills a verify after two minutes, while the suites here take up to
// forty. "run" executes the suite gate and stores its outcome together with a
// digest of the working tree; "check" passes only when that stored run passed
// and the tree has not changed since, so a receipt cannot vouch for code it
// never tested.
//
//   node gate-receipt.cjs run <suite>     run the gate and write the receipt
//   node gate-receipt.cjs check <suite>   exit 0 only for a fresh passing receipt

const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..', '..', '..', '..');
const RECEIPT_DIR = path.join(__dirname, '..', 'scratch', 'receipts');
const SUITE_GATE = path.join(__dirname, 'suite-gate.cjs');
// Spec folders hold the loop's own state and receipts, which change on every
// record, so they stay out of the digest.
const PATHSPEC = ['--', '.', ':(exclude)specs'];

function git(args) {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'buffer', maxBuffer: 1 << 30 });
  if (r.status !== 0) {
    process.stderr.write(`git ${args.join(' ')} failed: ${r.stderr.toString()}\n`);
    process.exit(2);
  }
  return r.stdout;
}

function treeDigest() {
  const hash = crypto.createHash('sha256');
  hash.update(git(['rev-parse', 'HEAD']));
  hash.update(git(['diff', 'HEAD', '--binary', ...PATHSPEC]));
  const untracked = git(['ls-files', '-o', '--exclude-standard', '-z', ...PATHSPEC])
    .toString('utf8')
    .split('\0')
    .filter(Boolean)
    .sort();
  for (const rel of untracked) {
    hash.update(`\0${rel}\0`);
    const abs = path.join(ROOT, rel);
    const stat = fs.lstatSync(abs, { throwIfNoEntry: false });
    if (stat && stat.isFile()) hash.update(fs.readFileSync(abs));
    else if (stat && stat.isSymbolicLink()) hash.update(fs.readlinkSync(abs));
  }
  return hash.digest('hex');
}

const [mode, suite] = process.argv.slice(2);
if (!['run', 'check'].includes(mode) || !suite || !/^[a-z-]+$/.test(suite)) {
  process.stderr.write('usage: gate-receipt.cjs run|check <suite>\n');
  process.exit(2);
}
const receiptFile = path.join(RECEIPT_DIR, `${suite}.json`);

if (mode === 'run') {
  const before = treeDigest();
  const r = spawnSync(process.execPath, [SUITE_GATE, suite], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
  process.stdout.write(r.stdout || '');
  process.stderr.write(r.stderr || '');
  const after = treeDigest();
  const summary = ((r.stdout || '').trim().split('\n').pop() || '').trim();
  const receipt = {
    suite,
    exit: r.status,
    // A tree that changed while the suite ran was only partly tested.
    stable: before === after,
    digest: after,
    summary,
    finishedAt: new Date().toISOString(),
  };
  fs.mkdirSync(RECEIPT_DIR, { recursive: true });
  fs.writeFileSync(receiptFile, `${JSON.stringify(receipt, null, 2)}\n`);
  process.stdout.write(`receipt suite=${suite} exit=${r.status} stable=${receipt.stable}\n`);
  process.exit(r.status === 0 && receipt.stable ? 0 : 1);
}

if (!fs.existsSync(receiptFile)) {
  process.stdout.write(`receipt suite=${suite} missing\n`);
  process.exit(1);
}
const receipt = JSON.parse(fs.readFileSync(receiptFile, 'utf8'));
const current = treeDigest();
const fresh = receipt.digest === current;
const ok = receipt.suite === suite && receipt.exit === 0 && receipt.stable === true && fresh;
process.stdout.write(`receipt suite=${suite} exit=${receipt.exit} stable=${receipt.stable} fresh=${fresh} ${receipt.summary}\n`);
process.exit(ok ? 0 : 1);
