#!/usr/bin/env node
'use strict';
// Usage: node check.cjs <name>. Runs the check behind one row of loop.md and exits 1 on any fault.
const L = require('./checks/lib.cjs'), R = require('./checks/rest.cjs');
const CHECKS = {
  baseline: R.baseline,
  parts: require('./checks/page.cjs'),
  cases: R.cases,
  generator: () => require('./checks/board.cjs')(process.argv[3]),
  'review-generator': R.reviewGenerator,
  'loop-link': R.loopLink,
  'review-loop': R.reviewLoop,
  mode: R.mode,
  commands: R.commands,
  catalog: R.catalog,
  suites: R.suites,
  looks: R.looks,
  'real-loop': R.realLoop,
  talks: R.talks,
};
const name = process.argv[2];
if (name === 'tree') { console.log(R.codeTree()); process.exit(0); }
if (!Object.hasOwn(CHECKS, name)) { console.error('usage: node check.cjs ' + Object.keys(CHECKS).join('|')); process.exit(2); }
Promise.resolve().then(CHECKS[name]).catch((e) => L.ok(name + ' ran to its end', false, e.stack.split('\n').slice(0, 4).join(' '))).then(L.finish);
