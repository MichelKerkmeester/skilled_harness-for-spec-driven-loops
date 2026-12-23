// ───────────────────────────────────────────────────────────────────
// MODULE: Process Kill Pattern Rule Tests
// ───────────────────────────────────────────────────────────────────

// Dependency-free tests for the pattern kill rule. Run: node --test <this file>
// Every command below is a literal string judged by the rule or fed to an adapter as a payload.
// None of them is ever run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { evaluateDispatch, evaluateProcessKillPattern } from './dispatch-rule-checks.mjs';
import {
  PROCESS_KILL_PATTERN_GUARD,
  PROCESS_KILL_PATTERN_RULE_ID,
  processKillPatternMessage,
  processKillPatternTarget,
} from './process-kill-pattern.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '../../../..');
const SKILLS_ROOT = path.join(REPO_ROOT, '.skilled', 'skills');

const BLOCKED = {
  'pkill -f in every spelling': [
    'pkill -f slot.sh', 'pkill -9f slot.sh', 'pkill -9 -f slot.sh', 'pkill -TERM -xf slot.sh', 'pkill --full slot.sh',
    'pkill --signal KILL --full slot.sh', 'pkill -P 12 -f', '/usr/bin/pkill -f slot.sh',
  ],
  'pkill without -x': ['pkill slot', 'pkill -9 slot', 'pkill -STOP slot', 'pkill -P 12 slot', 'pkill -u root'],
  'pkill -v, which signals everything that does not match': ['pkill -vx slot'],
  'an option after the first pattern or name': [
    'pkill -f "slot.sh npm run build" -n', 'pkill -x slot -n', 'pkill -x -- slot -n', 'killall Dock -9',
  ],
  'killall by pattern or by user': ['killall -m "No.*"', 'killall -9 -r slot', 'killall --regexp slot', 'killall -u me'],
  'a name that many sessions share': [
    ...['node', 'bun', 'deno', 'python', 'python3', 'zsh', 'bash', 'sh', 'login', 'tmux', 'claude', 'codex', 'opencode',
      'vibe', 'pi', 'Orca'].map((name) => `killall ${name}`),
    'killall -9 Node', 'killall -s KILL node', 'killall Dock orca', 'killall node>/dev/null', 'pkill -x node',
    'killall Terminal', 'killall iTerm2', 'pkill -x ghostty',
    'pkill -x "bun|slot"', 'pkill -x -- -zsh', 'pkill --exact claude',
  ],
  'a kill fed by a pattern search': [
    'kill $(pgrep slot)', 'kill -9 $(pgrep -f slot.sh)', 'kill "$(pgrep -x slot)"', 'kill `pgrep slot`',
    'kill $(pgrep slot | head -1)', 'kill $(pgrep -P 12 -f slot)', 'kill $(pgrep -P "$(pgrep slot)")',
    'pgrep slot | xargs kill', 'pgrep -f slot.sh | xargs -n 1 kill -9', 'pgrep slot 2>&1 | head -1 | xargs sudo kill',
    'pgrep slot |\n  xargs kill', '{ pgrep slot; } | xargs kill', 'xargs kill < <(pgrep slot)',
  ],
  'a variable or array filled from a pattern search': [
    'P=$(pgrep slot); kill $P', 'P=`pgrep -f slot` && kill -9 "${P}"', 'P=$(pidof slot); kill $P', 'kill $(pidof slot)',
    "P=$(ps aux | grep slot | awk '{print $2}'); kill $P", 'export P=$(pgrep slot); kill $P', 'P=($(pgrep slot)); kill "${P[@]}"',
    'P=$(pgrep slot); Q=$(echo "$P" | head -1); kill $Q', 'P=$(pgrep slot); echo $P | xargs kill',
    'mapfile -t P < <(pgrep slot); kill "${P[@]}"', 'read -r P < <(pgrep slot); kill $P', 'P=$(pgrep slot); bash -c "kill $P"',
  ],
  'a zsh expansion of a variable or search': [
    'P=$(pgrep slot); kill ${=P}', 'P=$(pgrep slot); for p in ${(f)P}; do kill $p; done',
    'for p in ${(f)"$(pgrep -f slot)"}; do kill $p; done', 'P=$(pgrep slot); kill "${(@f)P}"',
  ],
  'the children of whatever a pattern search finds': [
    'pkill -9 -P $(pgrep -f slot | tail -1)', 'for p in $(pgrep -f slot); do pkill -P $p; done',
    'pgrep slot | xargs pkill -P', 'kill $(pgrep -vP 12)',
  ],
  'a real signal beside a check that a process is alive': [
    'pkill -0 -f slot && pkill -f slot', 'P=$(pgrep slot); kill -0 $P && kill $P',
  ],
  'a process list filtered by text': [
    "ps aux | awk 'index($0,\"slot\") {print $2}' | xargs kill",
    "ps aux | grep slot | awk '{print $2}' | xargs kill", "ps -ef | grep slot | grep -v grep | awk '{print $2}' | xargs kill -9",
    "ps ax | awk '/slot/ {print $1}' | xargs kill", "kill $(ps aux | grep '[s]lot' | awk '{print $2}')",
  ],
  'a loop over a pattern search': [
    'for p in $(pgrep slot); do kill $p; done', 'P=$(pgrep slot); for p in $P; do kill "$p"; done',
    'pgrep slot | while read p; do kill $p; done', 'ps aux | grep slot | while IFS= read -r p; do kill "$p"; done',
    'while read -r p; do kill $p; done < <(pgrep slot)', 'pgrep slot | while read; do kill $REPLY; done',
  ],
  'a process group of 0, from a search or beside a pattern': [
    'pkill -g 0', 'pkill -g 12,0', 'pkill --pgroup 0', 'pkill -g 123 slot', 'pkill -g 123 -f', 'pkill -g 123 -v',
    'pkill -g 123 -x slot -n', 'G=$(pgrep slot); pkill -g $G', 'pkill -g $(pgrep slot)',
  ],
  'pid -1, which is every process of the user': ['kill -1', 'kill -9 -1', 'kill -- -1', 'kill -s KILL -1', 'kill -KILL 12 -1'],
  'wrappers, chains and nested scripts': [
    'timeout 5 pkill -f slot', 'timeout -k 2 5 pkill -f slot', 'env -S "pkill -f slot"', 'env -i --split-string="pkill -f slot"',
    'nice pkill -f slot', 'nice -n 5 pkill -f slot', 'caffeinate -i pkill -f slot', 'caffeinate -t 5 pkill -f slot',
    'sudo pkill -f slot', 'sudo -u root pkill -f slot', 'env A=1 pkill -f slot', 'command pkill -f slot', 'nohup pkill -f slot',
    'gtimeout 5 pkill -f slot', 'setsid pkill -f slot', 'builtin kill -1', "trap 'pkill -f slot' EXIT",
    "bash -c $'cd /tmp\\npkill -f slot'",
    'time pkill -f slot', 'echo slot | xargs pkill', 'bash -c "pkill -f slot"', "zsh -lc 'kill $(pgrep slot)'",
    'eval "pkill -f slot"', 'cd /tmp; pkill -f slot', 'true && pkill -f slot', 'false || pkill -f slot', '(pkill -f slot)',
    'if true; then pkill -f slot; fi', 'echo "$(pkill -f slot)"', 'pkill \\\n  -f slot', "# don't\npkill -f slot",
    "bash <<'EOF'\npkill -f slot\nEOF",
  ],
};

const ALLOWED = [
  'kill 123', 'kill -9 123', 'kill -0 123', 'kill "$PID"', 'node server.js & PID=$!; kill "$PID"', 'kill $(cat server.pid)',
  'kill $((PID + 1))', 'pkill -P 123', 'pkill -TERM -P 123 2>/dev/null', 'kill $(pgrep -P 123)', 'pgrep -P 123 | xargs kill',
  'pkill -x slot', 'pkill -9 -x slot', 'killall -l', 'killall Dock', 'killall -9 Dock 2>/dev/null',
  'pgrep slot', 'pgrep -f slot.sh', 'pgrep slot; kill 123', 'pgrep slot | wc -l', 'cat pids | xargs kill', 'command -v pkill',
  'node a.js & P=$!; kill $P', 'P=$(cat a.pid); kill $P', 'P=$(<a.pid); kill "$P"', 'P=$(lsof -ti :3000); kill $P',
  'kill $(lsof -ti :3000)', 'lsof -ti :3000 | xargs kill', 'for p in $(lsof -ti :3000); do kill $p; done',
  'while read p; do kill $p; done < a.pid', 'for p in 12 13; do kill $p; done', 'P=$(pgrep slot); echo $P; kill "$PID"',
  'P=$(pgrep slot); P=$!; kill $P', 'P=$(pgrep -P 123); kill $P', 'pgrep slot || kill "$PID"', 'names=(pkill -f slot)',
  "kill -- -$(ps -o pgid= -p 123 | tr -d ' ')", 'kill -1 123', 'cat a.pid | xargs kill -1', 'timeout 5 kill 123',
  'kill -0 $(pgrep -f slot | head -1)', 'P=$(pgrep -f slot); while kill -0 $P; do sleep 1; done', 'kill -s 0 $(pgrep slot)',
  'pgrep slot | xargs kill -0', 'pkill -0 -f slot', 'pkill --signal 0 -f slot', 'killall -0 node',
  'pkill -TERM -g 123', 'pkill -g 123,456', 'pkill -g 1 -g 2', 'pkill --pgroup=123', 'pkill -g "$PGID"',
  'pkill -F server.pid', 'kill $(pgrep -g 123)', 'kill $(pgrep -F server.pid)',
  'pkill --help', '[[ $c =~ (pkill|killall) ]]', 'case "$c" in pkill|killall) echo;; esac', "trap 'pkill -P $$' EXIT",
  'for p in $(pgrep -P 123); do pkill -P $p; done', 'node a.js & P=$!; kill ${=P}',
  "cat <<\\EOF\npkill -f slot\nEOF", "git commit -m $'don\\'t; pkill -f slot'",
  'nice node a.js', "ps aux | grep slot | awk '{print $2}'",
  'git commit -m "never use pkill -f"', "echo 'kill $(pgrep slot)'", 'echo pkill -f slot', 'grep pkill file', "rg 'pkill -f'",
  'man killall', '# pkill -f slot', "cat > rule.md <<'EOF'\npkill -f slot\nEOF",
];

test('every kill by pattern or shared name is named by the rule', () => {
  const missed = Object.entries(BLOCKED).flatMap(([group, commands]) => commands
    .filter((command) => !processKillPatternTarget(command))
    .map((command) => `${group}: ${command}`));
  assert.deepEqual(missed, []);
});

test('a kill by pid, a search alone and the words in quoted text are not named', () => {
  const refused = ALLOWED.filter((command) => processKillPatternTarget(command) !== null);
  assert.deepEqual(refused, []);
});

test('input that is not a command line is never named', () => {
  for (const input of [undefined, null, '', 42, {}]) {
    assert.equal(processKillPatternTarget(input), null);
  }
});

test('deep nesting and a long quoted script stay fast', () => {
  let nested = 'x';
  for (let i = 0; i < 24; i += 1) nested = `$(echo ${nested})`;
  const script = `node -e '${'const a = 1 << b; '.repeat(6000)}'`;
  for (const command of [`echo ${nested}`, script]) {
    const start = process.cpuUsage().user;
    assert.equal(processKillPatternTarget(command), null);
    // Processor time, since a loaded computer stretches the clock.
    assert.ok(process.cpuUsage().user - start < 1_000_000);
  }
});

test('the refusal says to store the pid and kill that', () => {
  const message = processKillPatternMessage(processKillPatternTarget('pkill -f slot'));
  assert.match(message, /pkill -f/);
  assert.match(message, /Store the pid when you start the process and run kill <pid>/);
});

test('evaluateDispatch carries the verdict as one blocking violation, with no dispatch in the command', () => {
  const verdicts = evaluateDispatch('pkill -f slot', SKILLS_ROOT);
  assert.equal(verdicts.length, 1);
  assert.equal(verdicts[0].skill, PROCESS_KILL_PATTERN_GUARD);
  assert.equal(verdicts[0].violations.length, 1);
  assert.equal(verdicts[0].violations[0].id, PROCESS_KILL_PATTERN_RULE_ID);
  assert.equal(verdicts[0].violations[0].severity, 'block');
  assert.deepEqual(evaluateProcessKillPattern('pkill -f slot'), verdicts[0]);
  assert.deepEqual(evaluateDispatch('kill 123', SKILLS_ROOT), []);
  assert.equal(evaluateProcessKillPattern(undefined), null);
});

const ADAPTERS = {
  Claude: { file: '../claude/dispatch-preflight-lint.mjs', tool: 'Bash' },
  Codex: { file: '../codex/dispatch-preflight-lint.mjs', tool: 'exec' },
  Vibe: { file: '../../../../.vibe/plugins/repo-guards/dispatch-preflight.mjs', tool: 'file_system.bash' },
};

for (const [runtime, { file, tool }] of Object.entries(ADAPTERS)) {
  test(`the ${runtime} preflight denies a pattern kill and passes a kill by pid`, () => {
    const run = (command) => spawnSync(process.execPath, [path.join(HERE, file)], {
      input: JSON.stringify({ tool_name: tool, tool_input: { command }, cwd: REPO_ROOT }),
      encoding: 'utf8',
      env: {
        ...process.env,
        CLAUDE_PROJECT_DIR: REPO_ROOT,
        SYSTEM_HOOKS_DISABLED: '',
        SYSTEM_DISPATCH_GUARD_DISABLED: '',
        SYSTEM_DISPATCH_DISABLED: '',
      },
    });
    const denied = run('pkill -f slot');
    assert.equal(denied.status, 0);
    const output = JSON.parse(denied.stdout);
    assert.equal(output.decision ?? output.hookSpecificOutput.permissionDecision, 'deny');
    assert.match(denied.stdout, /process-kill-pattern/);

    const allowed = run('kill 123');
    assert.equal(allowed.status, 0);
    assert.equal(allowed.stdout, '');
  });
}
