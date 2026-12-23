#!/usr/bin/env node
'use strict';

// Reports the GitHub Actions result of one pushed commit.
//
// Nothing else reads CI after a push to main, so a red run stays unseen until
// someone opens the page. This polls `gh run list` for the commit until every run
// has ended or the time is up, then prints one line per failed or unfinished run
// and a total. It only reads, and every wait in it is bounded.
//
// Usage:
//   ci-report.cjs [<commit>] [--wait <seconds>] [--appear <seconds>] [--poll <seconds>]
//     <commit>   the pushed commit, HEAD by default
//     --wait     the longest total wait, 1200 by default and 0 for a single look
//     --appear   how long to wait for a first run, 60 by default
//     --poll     the pause between two looks, 20 by default
//
// Exit 0 = every run ended well, 1 = at least one run failed, 2 = usage or an unknown
// commit, 3 = no verdict (gh missing or failing, no runs, or runs still going). A
// caller must not read 3 as green.

const { spawnSync } = require('node:child_process');

const GH_TIMEOUT_MS = 30000;
const RUN_LIMIT = 100;
const GOOD = new Set(['success', 'skipped', 'neutral']);
const FIELDS = 'databaseId,workflowName,status,conclusion,url';

function parseArgs(argv) {
  const options = { commit: null, wait: 1200, appear: 60, poll: 20 };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = /^--(wait|appear|poll)$/.exec(argv[i]);
    if (flag) {
      const value = argv[i += 1];
      if (!/^\d+$/.test(value || '')) return { error: `${flag[0]} needs a whole number of seconds` };
      options[flag[1]] = Number(value);
    } else if (argv[i].startsWith('-') || options.commit !== null) {
      return { error: `unknown argument '${argv[i]}'` };
    } else {
      options.commit = argv[i];
    }
  }
  // A zero pause would ask GitHub in a tight loop for the whole wait.
  options.poll = Math.max(1, options.poll);
  return { options };
}

/** The full id of a commit, or null. GitHub matches runs on the full id only. */
function resolveCommit(name) {
  const result = spawnSync('git', ['rev-parse', '--verify', '--quiet', '--end-of-options', `${name}^{commit}`], {
    encoding: 'utf8',
    timeout: GH_TIMEOUT_MS,
  });
  const sha = (result.stdout || '').trim();
  return result.status === 0 && /^[0-9a-f]{40,64}$/.test(sha) ? sha : null;
}

/** One look at the runs of a commit: `{ runs }`, or `{ error }` with one line that says why. */
function readRuns(sha, timeout) {
  const result = spawnSync('gh', ['run', 'list', '--commit', sha, '--limit', String(RUN_LIMIT), '--json', FIELDS], {
    encoding: 'utf8',
    timeout,
    killSignal: 'SIGKILL',
    env: { ...process.env, GH_PROMPT_DISABLED: '1' },
  });
  if (result.error && result.error.code === 'ENOENT') return { error: 'gh is not installed', fatal: true };
  if (result.error && result.error.code === 'ETIMEDOUT') return { error: 'gh did not answer in time' };
  if (result.error) return { error: `gh could not run: ${result.error.message}` };
  if (result.status !== 0) {
    const reason = (result.stderr || '').trim().split('\n')[0];
    return { error: reason || `gh exited ${result.status}` };
  }
  try {
    const runs = JSON.parse(result.stdout);
    if (Array.isArray(runs)) return { runs };
  } catch {
    // Reported below with the other unreadable answers.
  }
  return { error: 'gh gave an answer that is not a list of runs' };
}

const isDone = (run) => run.status === 'completed';
const isFailed = (run) => isDone(run) && !GOOD.has(run.conclusion);
const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** Look until every run ended, a first run stayed away or the time is up. */
async function watch(sha, options) {
  const started = Date.now();
  const deadline = started + options.wait * 1000;
  const appearBy = Math.min(deadline, started + options.appear * 1000);
  let last = { runs: [] };
  for (;;) {
    // The last look may start just before the deadline, so it gets the time left, with
    // a small floor that lets a single look finish.
    const timeout = Math.min(GH_TIMEOUT_MS, Math.max(5000, deadline - Date.now()));
    const look = readRuns(sha, timeout);
    // A dropped connection halfway keeps the runs already seen and tries again.
    last = look.runs ? look : { runs: last.runs, error: look.error };
    if (look.fatal) return last;
    if (look.runs && look.runs.length > 0 && look.runs.every(isDone)) return last;
    const until = last.runs.length > 0 ? deadline : appearBy;
    const left = until - Date.now();
    if (left <= 0) return last;
    await pause(Math.min(left, options.poll * 1000));
  }
}

async function main(argv) {
  const { options, error } = parseArgs(argv);
  if (error) {
    console.error(`ci-report: ${error}`);
    console.error('usage: ci-report.cjs [<commit>] [--wait <seconds>] [--appear <seconds>] [--poll <seconds>]');
    return 2;
  }
  const name = options.commit || 'HEAD';
  const sha = resolveCommit(name);
  if (!sha) {
    console.error(`ci-report: '${name}' is not a commit in this repository`);
    return 2;
  }
  const short = sha.slice(0, 10);
  const { runs, error: ghError } = await watch(sha, options);
  if (ghError) console.log(`ci-report: no current answer from GitHub for ${short}: ${ghError}`);
  if (runs.length === 0) {
    if (!ghError) {
      console.log(`ci-report: GitHub has no runs for ${short}. The path filters or a [skip ci] line may have started none.`);
    }
    return 3;
  }

  const failed = runs.filter(isFailed);
  const open = runs.filter((run) => !isDone(run));
  for (const run of failed) console.log(`FAILED      ${run.workflowName} (${run.conclusion}) ${run.url}`);
  for (const run of open) console.log(`UNFINISHED  ${run.workflowName} (${run.status}) ${run.url}`);
  const passed = runs.length - failed.length - open.length;
  const capped = runs.length === RUN_LIMIT ? `, first ${RUN_LIMIT} runs only` : '';
  console.log(`ci-report: ${short} has ${runs.length} runs: ${passed} passed, ${failed.length} failed, ${open.length} unfinished${capped}`);
  if (failed.length > 0) return 1;
  return open.length > 0 || ghError ? 3 : 0;
}

main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
