// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Feeder Driver
// ───────────────────────────────────────────────────────────────────
//
// Calls one exported function of the factory in a process of its own, with the
// fakes of a test world, and can kill that process at one checkpoint, as a
// power loss would. The factory program has no switch for a fake tracker,
// another vault, a local remote or a list of ancestors, and under a coding CLI
// it always refuses, so a test that needs one of them starts this driver.
//
// argv[2] is a JSON object:
//   module    the file under runtime/, such as factory/feeder.ts
//   call      the name of the function, which takes one input object
//   world     the test world of factory-support.ts
//   secrets   the vault's values by name, from worldSecrets(world)
//   input     plain fields of the input. They win over the ones the world gives
//   now       an instant the clock stands still at. The real clock when absent
//   publish   {apiBase, killAt} to publish through factory-publish-driver.cjs on
//             that fake GitHub and the remote of the world
//   killAt    a checkpoint, or absent to run to the end
// It prints the answer as JSON on the last line of stdout.

'use strict';

const { spawn } = require('node:child_process');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RUNTIME = path.resolve(__dirname, '..', '..');
process.env.TSX_DISABLE_CACHE = '1';
// Named, because tsx would otherwise obey a tsconfig.json of the current folder.
require(require.resolve('tsx/esm/api', { paths: [RUNTIME] })).register({ tsconfig: path.join(RUNTIME, 'tsconfig.json') });

const load = (file) => import(pathToFileURL(path.join(RUNTIME, file)).href);

/** A direct child of this process, because the lock is joined only by a child of its holder. */
function publisher(world, secrets, { apiBase, killAt = null }) {
  return (jobId) => new Promise((settle, fail) => {
    const input = { checkout: world.loaded.profile.clone, jobId, env: world.env, apiBase, pushUrl: world.remote, secrets, killAt };
    const child = spawn(process.execPath, [path.join(__dirname, 'factory-publish-driver.cjs'), JSON.stringify(input)], {
      env: { PATH: process.env.PATH, HOME: world.env.HOME }, stdio: ['ignore', 'pipe', 'inherit'],
    });
    let output = '';
    child.stdout.on('data', (chunk) => { output += chunk; });
    child.on('error', fail);
    child.on('close', () => {
      const answer = output === '' ? { reason: 'killed' } : JSON.parse(output);
      settle(answer.value ?? answer.reason);
    });
  });
}

/** A vault that reads no keychain. */
function vaultOf(secrets) {
  const row = { backend: 'keychain', createdAt: '2026-12-22T10:00:00.000Z', updatedAt: '2026-12-22T10:00:00.000Z', setBy: 'test' };
  return {
    list: () => ({ ok: true, value: Object.keys(secrets).map((name) => ({ name, ...row })) }),
    read: (_stateRoot, _identity, name) => (Object.hasOwn(secrets, name) ? { ok: true, value: secrets[name] } : { ok: false, reason: 'secret-unknown', detail: name }),
    known: () => ({ ok: true, value: new Map(Object.entries(secrets).map(([name, value]) => [`vault:${name}`, value])) }),
  };
}

async function main() {
  const { module: file, call, world, secrets, input = {}, now, publish, killAt } = JSON.parse(process.argv[2]);
  const { [call]: target } = await load(file);
  const { runBot } = await load('lib/runner.ts');
  const answer = await target({
    checkout: world.loaded.profile.clone,
    env: world.env,
    ancestors: [],
    vault: vaultOf(secrets),
    fetchUrl: world.remote,
    skilledTree: world.skilledTree,
    // An empty folder in the place of the one that holds the jobs of the person.
    installer: { agentsDir: path.join(world.env.HOME, 'agents') },
    // The guard reads the processes above this one, and a suite can run under a coding CLI.
    runBot: (run) => runBot({ ...run, guard: { ancestryCmdlines: [], statePaths: [] } }),
    checkpoint: (name) => {
      if (name === killAt) process.kill(process.pid, 'SIGKILL');
    },
    ...(now === undefined ? {} : { clock: () => new Date(now) }),
    ...(publish === undefined ? {} : { publish: publisher(world, secrets, publish) }),
    ...input,
  });
  process.stdout.write(`${JSON.stringify(answer)}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
});
