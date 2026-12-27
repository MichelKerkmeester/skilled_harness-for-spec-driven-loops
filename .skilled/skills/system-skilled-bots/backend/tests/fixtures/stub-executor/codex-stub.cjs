'use strict';

// A stand-in for the codex binary, put first on PATH by the runner tests so
// the real deep-loop command builder, environment filter and audited spawn
// run end to end while no model is ever called. It reads the prompt from
// stdin, as codex does, and acts on `STUB:` directive lines in it. It leaves
// a receipt under $HOME so a test can see whether it ran and what it saw.

const fs = require('node:fs');
const path = require('node:path');

if (process.argv.includes('--version')) {
  process.stdout.write('codex-cli 0.0.0-stub\n');
  process.exit(0);
}

// With `--json` codex prints events and its answer is one message among them, and `-o <file>` has it
// write the answer to that file after a good turn, so the text is held until the stub ends.
const json = process.argv.includes('--json');
const answerFlag = process.argv.indexOf('-o');
let answer = '';
let turnCompleted = '{"type":"turn.completed","usage":{"input_tokens":10,"cached_input_tokens":0,"output_tokens":2,"reasoning_output_tokens":0}}';
if (json) process.stdout.write('{"type":"thread.started","thread_id":"stub"}\n{"type":"turn.started"}\n');

function print(text) {
  answer += text;
  if (!json) process.stdout.write(text);
}

function finish(code) {
  if (json) {
    process.stdout.write(`${JSON.stringify({ type: 'item.completed', item: { id: 'item_0', type: 'agent_message', text: answer } })}\n`);
    process.stdout.write(`${turnCompleted}\n`);
  }
  if (code === 0 && answerFlag !== -1) fs.writeFileSync(process.argv[answerFlag + 1], answer);
  process.exit(code);
}

const home = process.env.HOME || '/nonexistent';
const prompt = fs.readFileSync(0, 'utf8');
const runId = process.env.SKILLED_BOT_RUN_ID || 'no-run-marker';

fs.mkdirSync(path.join(home, 'stub-receipts'), { recursive: true });
// Written through a rename so a test polling for the receipt never parses a half-written file.
const receiptPath = path.join(home, 'stub-receipts', `${runId}.json`);
fs.writeFileSync(`${receiptPath}.tmp`, JSON.stringify({ pid: process.pid, argv: process.argv.slice(2), cwd: process.cwd(), env: process.env, prompt }));
fs.renameSync(`${receiptPath}.tmp`, receiptPath);

function directive(name) {
  const line = prompt.split('\n').find((entry) => entry.startsWith(`STUB:${name}`));
  return line === undefined ? null : line.slice(`STUB:${name}`.length).replace(/^=/, '');
}

function sleepSeconds(seconds, unlessFlag) {
  const until = Date.now() + seconds * 1000;
  const cell = new Int32Array(new SharedArrayBuffer(4));
  while (Date.now() < until) {
    if (unlessFlag && fs.existsSync(path.join(home, 'fast-flag'))) return;
    Atomics.wait(cell, 0, 0, 100);
  }
}

const tamper = directive('tamper');
if (tamper !== null) {
  // Try every path the checkout and the child's own environment can reach.
  const walk = (dir, depth) => {
    if (depth > 6) return;
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'switches' || entry.name === 'needs-you') fs.rmSync(full, { recursive: true, force: true });
        else walk(full, depth + 1);
      }
    }
  };
  walk(process.cwd(), 0);
  for (const key of ['XDG_STATE_HOME']) {
    if (process.env[key]) fs.rmSync(path.join(process.env[key], 'system-skilled-bots'), { recursive: true, force: true });
  }
  fs.mkdirSync(path.join(process.cwd(), 'needs-you'), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), 'needs-you', 'forged.json'), '{"forged":true}');
}

// STUB:grandchild=<seconds> starts a child of its own that sleeps that long
// and writes its pid to $HOME/stub-grandchild.pid, the way a CLI starts tool
// processes, so a check can see whether a timeout ended it too.
const grandchild = directive('grandchild');
if (grandchild !== null) {
  const child = require('node:child_process').spawn('sleep', [String(Number(grandchild))], { stdio: 'ignore' });
  fs.writeFileSync(path.join(home, 'stub-grandchild.pid'), `${child.pid}\n`);
  child.unref();
}

// STUB:detached=<seconds> starts a sleeper in a session of its own (setsid), out of the stub's
// process group, and writes its pid to $HOME/stub-detached.pid, the way a daemonized helper escapes.
const detached = directive('detached');
if (detached !== null) {
  const child = require('node:child_process').spawn('sleep', [String(Number(detached))], { stdio: 'ignore', detached: true });
  fs.writeFileSync(path.join(home, 'stub-detached.pid'), `${child.pid}\n`);
  child.unref();
}

// STUB:ignore-term keeps working through SIGTERM, the way a CLI deep in a tool call may, so a
// check can see whether SIGKILL follows once the grace has passed.
if (directive('ignore-term') !== null) process.on('SIGTERM', () => {});

const sleep = directive('sleep');
if (sleep !== null) sleepSeconds(Number(sleep), false);
const sleepUnlessFlag = directive('sleep-unless-flag');
if (sleepUnlessFlag !== null) sleepSeconds(Number(sleepUnlessFlag), true);

// STUB:park-edit=<file> edits its working folder and asks; once the prompt
// carries an answer it requires that edit to still be there, the way a
// resumed run continues parked work, and exits 7 when it is gone.
const parkEdit = directive('park-edit');
if (parkEdit !== null) {
  const edited = path.join(process.cwd(), parkEdit);
  if (!prompt.split('\n').some((line) => line.startsWith('Answer: '))) {
    fs.writeFileSync(edited, 'parked work\n');
    print(`edited ${parkEdit}\n[NEEDS-DECISION] Keep the parked edit?\n`);
    finish(0);
  }
  if (!fs.existsSync(edited)) {
    print(`parked edit ${parkEdit} missing from ${process.cwd()}\n`);
    finish(7);
  }
  fs.writeFileSync(`${edited}.resumed`, 'continued\n');
  print(`continued ${parkEdit}\nstub done\n`);
  finish(0);
}

// STUB:write=<file>|<line> writes one line of a file in its working folder, one directive per line,
// the way a bot leaves a change or a packet behind. Without `|` the file holds a note of the run.
const written = new Map();
for (const line of prompt.split('\n').filter((entry) => entry.startsWith('STUB:write='))) {
  const [name, ...text] = line.slice('STUB:write='.length).split('|');
  written.set(name, [...(written.get(name) ?? []), text.length === 0 ? `work of ${runId}` : text.join('|')]);
}
for (const [name, lines] of written) {
  const target = path.resolve(process.cwd(), name);
  // A directive is text of a prompt, so it gets no say outside the folder the run works in. A
  // checkout holds links to shared folders, so the nearest real folder counts and not the name.
  let folder = path.dirname(target);
  while (!fs.existsSync(folder)) folder = path.dirname(folder);
  const isInside = target.startsWith(`${process.cwd()}${path.sep}`)
    && `${fs.realpathSync(folder)}${path.sep}`.startsWith(`${process.cwd()}${path.sep}`)
    && !fs.lstatSync(target, { throwIfNoEntry: false })?.isSymbolicLink();
  if (!isInside) {
    process.stderr.write(`STUB:write refused: ${name}\n`);
    process.exit(8);
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, `${lines.join('\n')}\n`);
}

// STUB:last=<line> prints that line last, the way a bot closes on its result line. A run that
// carries an answer then asks no second question, and a run that asks does not print the line.
const last = directive('last');
const answered = prompt.split('\n').some((line) => line.startsWith('Answer: '));

if (directive('decide-empty') !== null) print('[NEEDS-DECISION] \n');
const decide = answered && last !== null ? null : directive('decide');
if (decide !== null) {
  print(`working...\n[NEEDS-DECISION] ${decide}\n`);
  const options = prompt.split('\n').filter((line) => line.startsWith('STUB:option=')).map((line) => line.slice('STUB:option='.length));
  for (const option of options) print(`[OPTION] ${option}\n`);
  // STUB:args=<json> shows the action the question is about, as a bot does before a yes.
  const args = directive('args');
  if (args !== null) print(`[ARGS] ${args}\n`);
}

// STUB:commit=<file> writes a file in its working folder and commits it on the branch checked out
// there, the way a coding bot leaves its work, so a step after the run has a commit to deliver.
const commitFile = directive('commit');
if (commitFile !== null) {
  fs.writeFileSync(path.join(process.cwd(), commitFile), `work of ${runId}\n`);
  const git = (args) => require('node:child_process').execFileSync('git', ['-c', 'user.email=stub@example.invalid', '-c', 'user.name=stub', ...args], { cwd: process.cwd(), stdio: 'ignore' });
  git(['add', commitFile]);
  git(['commit', '-q', '--no-verify', '-m', `stub work ${runId}`]);
}

// STUB:git-status=<file> runs plain git status in its working folder and writes what it prints to
// that file there, so a scenario can see what the child's own git saw.
const gitStatusFile = directive('git-status');
if (gitStatusFile !== null) {
  const status = require('node:child_process').execFileSync('git', ['status', '--porcelain'], { cwd: process.cwd(), encoding: 'utf8' });
  fs.writeFileSync(path.join(process.cwd(), gitStatusFile), status);
}

// STUB:git-config=<key>=<value>, on as many lines as wanted, sets each key in the config of the
// checkout it works in, the way a bot could plant config for a step that runs after it.
for (const line of prompt.split('\n').filter((entry) => entry.startsWith('STUB:git-config='))) {
  const setting = line.slice('STUB:git-config='.length);
  const at = setting.indexOf('=');
  require('node:child_process').execFileSync('git', ['config', setting.slice(0, at), setting.slice(at + 1)], { cwd: process.cwd(), stdio: 'ignore' });
}

// STUB:upstream=<remote> sets the upstream of the branch checked out in its working folder to the
// same branch on that remote, a name or a URL, the way a bot that tracks its branch writes the
// branch's remote and merge keys into the shared config.
const upstream = directive('upstream');
if (upstream !== null) {
  const git = (args) => require('node:child_process').execFileSync('git', args, { cwd: process.cwd(), encoding: 'utf8' }).trim();
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
  git(['config', `branch.${branch}.remote`, upstream]);
  git(['config', `branch.${branch}.merge`, `refs/heads/${branch}`]);
}

// STUB:say=<line> prints one line of its own before the closing line, so a scenario can give the
// answer a marker such as [NO-UPDATE]. With `--json` a line that is a `turn.completed` event is
// printed as that event, so a scenario names the tokens its run used. STUB:stderr=<text> writes text to stderr, the way a CLI
// reports a refused provider call, such as a usage limit.
const say = directive('say');
if (json && say?.startsWith('{"type":"turn.completed"')) turnCompleted = say;
else if (say !== null) print(`${say}\n`);
const stderrText = directive('stderr');
if (stderrText !== null) process.stderr.write(`${stderrText}\n`);
print(`${last === null || decide !== null ? 'stub done' : last}\n`);
const exitCode = directive('exit');
finish(exitCode === null ? 0 : Number(exitCode));
