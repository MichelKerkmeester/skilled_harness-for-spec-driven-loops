// ───────────────────────────────────────────────────────────────────
// MODULE: Nightly Backup Driver
// ───────────────────────────────────────────────────────────────────
//
// Runs one nightly backup in a process of its own and ends that process
// with SIGKILL at the named step, as a crash or a lost server would. The
// step `none` lets it finish.

import { createNightlyBackup } from '../../lib/host-backup.js';

const [stateRoot = '', configHome = '', ageCommand = '', publicKey = '', step = ''] = process.argv.slice(2);

const result = await createNightlyBackup({
  stateRoot,
  configHome,
  ageCommand,
  publicKey,
  file: null,
  stream: process.stdout,
  pollMs: 20,
  onStep: (at) => {
    if (at === step) process.kill(process.pid, 'SIGKILL');
  },
});
process.stderr.write(`${JSON.stringify(result)}\n`);
