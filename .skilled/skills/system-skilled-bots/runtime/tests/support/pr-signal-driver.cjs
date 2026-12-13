// ───────────────────────────────────────────────────────────────────
// MODULE: Pull Request Signal Driver
// ───────────────────────────────────────────────────────────────────
//
// Runs one bot, or drains the queue, in a process of its own, so a test can
// signal that process while its pull request step works. The bots CLI builds
// the push URL from the identity, which would name the real GitHub remote, so
// this driver calls the runtime directly with a local bare repository as the
// push URL. It adds no signal listener of its own: the run's handler and the
// token hold are the only ones, as they are under the CLI.
//
// argv[2] is a JSON object: mode ('run' or 'drain'), checkoutRoot,
// skilledTree, botId, pushUrl, and, for a run, holdBeforeEvent with the path
// of a file to write once the run waits before its result event.

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RUNTIME = path.resolve(__dirname, '..', '..');
const { register } = require(require.resolve('tsx/esm/api', { paths: [RUNTIME] }));
register();

const lib = (name) => import(pathToFileURL(path.join(RUNTIME, 'lib', `${name}.ts`)).href);

async function main() {
  const args = JSON.parse(process.argv[2]);
  const { runBot } = await lib('runner');
  const { processStopping } = await lib('process-stop');
  const guard = { ancestryCmdlines: [], statePaths: [] };
  const base = { checkoutRoot: args.checkoutRoot, skilledTree: args.skilledTree, env: process.env, guard, senders: {}, pushUrl: args.pushUrl };

  if (args.mode === 'drain') {
    const { drainQueue } = await lib('request-drain');
    await drainQueue({
      checkoutRoot: args.checkoutRoot,
      skilledTree: args.skilledTree,
      env: process.env,
      runOptions: { guard },
      runBot: (input) => runBot({ ...input, senders: {}, pushUrl: args.pushUrl }),
    });
    return;
  }

  const holdBeforeEvent = args.holdBeforeEvent === undefined ? {} : {
    // Waits until the run's handler has caught the signal, so it lands after the run read its last
    // signal check and before the pull request step starts.
    beforeResultEvent: async () => {
      fs.writeFileSync(args.holdBeforeEvent, '');
      const until = Date.now() + 20_000;
      while (processStopping() === null && Date.now() < until) await new Promise((done) => setTimeout(done, 20));
    },
  };
  await runBot({ ...base, botId: args.botId, ...holdBeforeEvent });
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
});
