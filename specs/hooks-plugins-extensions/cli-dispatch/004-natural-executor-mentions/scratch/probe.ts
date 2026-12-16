import { inspectDispatch } from '../../../../../.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs';
import { shouldDenyPiDispatch } from '../../../../../.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.ts';
const rows: Array<[string, string, boolean]> = [
  ['claude -p "task"', 'use cli claude code opus medium', false],
  ['claude -p "task"', 'Use Claude Code.', false],
  ['claude -p "task"', 'use "Claude Code"', true],
  ['claude -p "task"', 'run the task', true],
  ['claude -p "task"', 'Use Codex.', true],
  ['claude -p "task"', 'do not use Claude Code', true],
  ['claude -p "task"', 'use claude for this', false],
  ['claude -p "task"', 'fix .skilled/hooks/cli-dispatch/claude/README.md', true],
  ['claude -p "task"', 'update the Claude Code hooks', true],
  ['claude -p "task"', 'not opencode, use Claude Code', false],
  ['claude -p "task"', 'not Claude, use claude code', true],
  ['codex exec "task" </dev/null', 'have codex review the diff', false],
  ['codex exec "task" </dev/null', 'not Claude Code, use codex', false],
  ['codex exec "task" </dev/null', 'Use Claude Code.', true],
  ['opencode run -m p/m "task" </dev/null', 'delegate it to opencode', false],
  ['opencode run -m p/m "task" </dev/null', 'look at the opencode adapter', true],
  ['pi --offline -p "task" </dev/null', 'via pi please', false],
  ['pi --offline -p "task" </dev/null', 'the pi extension is broken', true],
  ['pi --offline -p "task" </dev/null', 'fix .skilled/hooks/cli-dispatch/pi/README.md', true],
  ['vibe -p "task" --output-dir out </dev/null', 'use Mistral Vibe', false],
  ['vibe -p "task" --output-dir out </dev/null', 'that design has a nice vibe', true],
  ['claude -p "task"', 'use cli-claude-code', false],
];
let bad = 0;
for (const [command, userText, expected] of rows) {
  const i = inspectDispatch(command);
  const denied = shouldDenyPiDispatch({ runtime: 'pi', toolName: 'bash', command, dispatchSkill: i.executor ?? null, inspectedExecutor: i.executor ?? null, inspectionKind: i.kind, userText });
  if (denied !== expected) bad += 1;
  console.log(JSON.stringify({ command, userText, denied, expected, ok: denied === expected }));
}
console.log(`mismatches=${bad}/${rows.length}`);
process.exit(bad === 0 ? 0 : 1);
