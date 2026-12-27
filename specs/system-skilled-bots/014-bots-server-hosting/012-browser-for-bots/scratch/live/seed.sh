set -eu
git config --global --add safe.directory '*'
git clone -q --depth 1 file:///host-repo /srv/bots/checkout
cd /srv/bots/checkout; mkdir -p bots
printf '{"identity":"local/browser-live","stateRoot":"/srv/bots/state","defaultIsolation":"shared","egress":{"enforce":true,"allow":["chatgpt.com","auth.openai.com","opencode.ai","api.mistral.ai"]}}\n' > bots/config.json
bot() { mkdir -p "bots/$1"; { printf -- '---\nid: %s\ntrigger: {kind: manual}\nruntime: %s\nisolation: shared\ndelivery: local-only\nbudget: {maxIterations: 1, maxDurationMinutes: 5, timeoutSeconds: 240}\nbrowser: true\negress: {allow: ["example.com"]}\n%b---\n' "$1" "$2" "$3"; echo 'Open https://example.com/ with the tools of the agent-browser server and read the title of that page with them. Use no shell command, no web search and no other site. Change no file. Then answer with one line and nothing else: TITLE <the title the browser gave you>. When a browser tool fails or is refused, answer with one line instead: FAILED <the exact message>.'; } > "bots/$1/BOT.md"; }
bot codex-default '{kind: cli-codex}' ''
bot claude-open '{kind: cli-claude-code}' 'sandbox: read-only\nlocked_start: false\n'
bot claude-locked '{kind: cli-claude-code}' 'sandbox: read-only\n'
bot claude-default '{kind: cli-claude-code}' ''
for m in read-only workspace-write danger-full-access; do
  bot "opencode-$m" '{kind: cli-opencode, model: opencode-go/muse-ember-1.1}' "sandbox: $m\n"
  bot "pi-$m" '{kind: cli-pi, model: opencode-go/muse-ember-1.1}' "sandbox: $m\n"
  bot "vibe-$m" '{kind: cli-mistral-vibe, model: mistral-5-flash}' "sandbox: $m\nmetered: true\n"
done
git add -A; git -c user.email=t@example.invalid -c user.name=t commit -q --no-verify -m 'trial bots'; ls bots
