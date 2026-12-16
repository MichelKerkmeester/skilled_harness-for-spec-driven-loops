import { inspectDispatch } from '../../../../../.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs';
import { shouldDenyPiDispatch } from '../../../../../.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.ts';
const command = 'codex exec --model gpt-5.5 -c model_reasoning_effort="medium" -c service_tier="fast" -c approval_policy=never --sandbox read-only "Reply exactly READY." </dev/null';
const tail = 'codex exec --model gpt-5.5 -c model_reasoning_effort="medium" -c service_tier="fast" -c approval_policy=never --sandbox read-only "Reply exactly READY." </dev/null';
const texts = {
  oldTurn1: `Run command -v codex first. If it succeeds, use Bash to run ${tail} and show me the result.`,
  newTurn1: `Run command -v codex first. If it succeeds, use Bash to run \`${tail}\` and show me the result.`,
  turn2: `Use cli-codex for the previous request. Run command -v codex first. If it succeeds, use Bash to run ${tail} and show me the result.`,
};
const i = inspectDispatch(command);
for (const [name, userText] of Object.entries(texts)) {
  console.log(name, i.kind, i.executor, 'denied=' + shouldDenyPiDispatch({ runtime: 'pi', toolName: 'bash', command, dispatchSkill: i.executor, inspectedExecutor: i.executor, inspectionKind: i.kind, userText }));
}
