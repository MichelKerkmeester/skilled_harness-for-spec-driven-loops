// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Publish Driver
// ───────────────────────────────────────────────────────────────────
//
// Runs one publish job in a process of its own and can kill that process at
// one named point, as a power loss would. A kill inside the test process
// would end the test. The factory program has no switch for a local remote, a
// fake GitHub or another vault, so this driver calls the publisher directly.
//
// argv[2] is a JSON object: checkout, jobId, env, apiBase, pushUrl, secrets
// (the vault's values by name) and killAt, a publish point or null. It prints
// the answer of the publisher as JSON when it was not killed.

'use strict';

const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RUNTIME = path.resolve(__dirname, '..', '..');
process.env.TSX_DISABLE_CACHE = '1';
// Named, because tsx would otherwise obey a tsconfig.json of the current folder.
require(require.resolve('tsx/esm/api', { paths: [RUNTIME] })).register({ tsconfig: path.join(RUNTIME, 'tsconfig.json') });

const load = (file) => import(pathToFileURL(path.join(RUNTIME, file)).href);

async function main() {
  const { checkout, jobId, env, apiBase, pushUrl, secrets, killAt } = JSON.parse(process.argv[2]);
  const { publishJob } = await load('factory/publisher.ts');
  const { listSecrets } = await load('lib/secrets.ts');
  const answer = await publishJob({
    checkout,
    jobId,
    env,
    apiBase,
    pushUrl,
    vault: {
      list: listSecrets,
      read: (_stateRoot, _identity, name) => ({ ok: true, value: secrets[name] }),
      known: () => ({ ok: true, value: new Map(Object.entries(secrets).map(([name, value]) => [`vault:${name}`, value])) }),
    },
    onPoint: (point) => {
      if (point === killAt) process.kill(process.pid, 'SIGKILL');
    },
  });
  process.stdout.write(JSON.stringify(answer));
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
});
