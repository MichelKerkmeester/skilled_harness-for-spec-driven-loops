// Reproduction for a stuck listen lease after a process number is reused.
// A sleeping child stands in for an unrelated process that received the number.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { acquireListenLease, listenLeaseFile } from '../../../../../.skilled/skills/system-skilled-bots/runtime/lib/channel.ts';

const here = dirname(fileURLToPath(import.meta.url));
const stateRoot = join(here, 'repro-state');
const identity = 'acme/widgets';
rmSync(stateRoot, { recursive: true, force: true });

const sleeper = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
const reusedNumber = sleeper.pid;
if (reusedNumber === undefined) throw new Error('sleeper has no pid');

try {
  const leaseFile = listenLeaseFile(stateRoot, identity, 'telegram');
  mkdirSync(dirname(leaseFile), { recursive: true });
  // The lease was taken a minute ago by a listener that is now gone.
  // Its number now belongs to the sleeper started above.
  const leaseStartedAt = new Date(Date.now() - 60_000).toISOString();
  writeFileSync(leaseFile, `${JSON.stringify({ schemaVersion: 1, pid: reusedNumber, nonce: 'planted0', startedAt: leaseStartedAt })}\n`);
  console.log(`listener number ${reusedNumber} now held by an unrelated sleeper`);
  console.log(`lease startedAt ${leaseStartedAt}`);
  const taken = acquireListenLease(stateRoot, identity, 'telegram');
  console.log(`acquireListenLease ${JSON.stringify(taken)}`);
  console.log(taken.ok ? 'result: lease taken' : `result: listener refused with ${taken.reason}`);
} finally {
  process.kill(reusedNumber, 'SIGTERM');
  await new Promise((done) => sleeper.once('exit', done));
  rmSync(stateRoot, { recursive: true, force: true });
}
