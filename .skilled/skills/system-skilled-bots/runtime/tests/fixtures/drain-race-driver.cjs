'use strict';

// One drain process for the race test. It loads the runtime first, says it is
// ready, then spins on a start file, so two of these begin their pass within
// moments of each other rather than a module load apart. A slow machine can
// still run one pass to its end before the other lists the queue, so each pass
// also waits, between its listing and its first claim, until the other one is
// there too. It prints the pass's lines as JSON. It runs the real drain and the
// real runner; the test's PATH resolves the executor to the stub.

const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const [runtime, checkoutRoot, skilledTree, readyFile, startFile, listedFile, peerListedFile] = process.argv.slice(2);

function spinUntil(file, what) {
  const deadline = Date.now() + 60_000;
  while (!fs.existsSync(file)) {
    if (Date.now() > deadline) throw new Error(`${what} never appeared`);
  }
}

// The drain first reads its clock for the due time of the first listed request,
// which is after it listed the queue and before it claims anything.
function clockThatMeetsThePeer() {
  let met = false;
  return () => {
    if (!met) {
      met = true;
      fs.writeFileSync(listedFile, String(process.pid));
      spinUntil(peerListedFile, 'the other drain\'s listing');
    }
    return new Date();
  };
}

async function main() {
  const { register } = require(require.resolve('tsx/esm/api', { paths: [runtime] }));
  register();
  const drain = await import(pathToFileURL(path.join(runtime, 'lib', 'request-drain.ts')).href);
  fs.writeFileSync(readyFile, String(process.pid));
  spinUntil(startFile, 'the start file');
  const report = await drain.drainQueue({
    checkoutRoot,
    skilledTree,
    clock: clockThatMeetsThePeer(),
    runOptions: { guard: { ancestryCmdlines: [], statePaths: [] } },
  });
  process.stdout.write(`${JSON.stringify(report)}\n`);
}

main().then(
  () => {
    process.exitCode = 0;
  },
  (error) => {
    process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
    process.exitCode = 1;
  },
);
