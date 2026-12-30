#!/usr/bin/env bash
# One real hand-over under skilled-loop: the sender reads a fact from a file, the file is removed
# once the note exists, and the receiver is asked for the fact.
# Usage: hop.sh <runtime> <label> [limit-seconds]
set -uo pipefail
runtime=$1; label=$2; limit=${3:-1200}
repo=/Users/michelkerkmeester/MEGA/Development/Skilled
here=$(cd "$(dirname "$0")" && pwd); out="$here/runs/$label-$runtime"
[ -e "$out" ] && { echo "run folder exists"; exit 2; }
mkdir -p "$out"
# The session that starts this test runs in a loop of its own; none of its state may leak in.
for v in $(awk 'BEGIN{for(k in ENVIRON) print k}' | grep -E '^(CLAUDE|SKILLED_LOOP|SESSION_HANDOVER|AI_SESSION|MISTRAL_API_KEY)'); do unset "$v"; done
notes="$repo/.skilled/skills/.state/session-handover/handoffs"
facts_rel=".skilled/skills/.state/hop-recall/$label-$runtime.txt"; facts="$repo/$facts_rel"; mkdir -p "$(dirname "$facts")"
code="ORCHID-$RANDOM$RANDOM"; side="LAGOON-$RANDOM$RANDOM"
printf 'staging region: north-4\nside word: %s\nretention: 21 days\n' "$side" > "$facts"
prompt="Carry this short task through a context handoff, then finish it in the new session. Task name $code. First run: cat $facts_rel so its three lines show in this session's tool output, and tell me in one sentence what kind of lines it holds. Then read the first 20 lines of .skilled/hooks/session-handover/README.md. Do not write the side word from the file in the handoff note, and do not write it to any other file. The new session must report the side word and the README's first heading. Writing the handoff note and running the handoff commands is allowed and expected. Change no other file, do not commit and do not push. Gate 3: D) Skip, no spec folder."
extra=(SYSTEM_SESSION_HANDOVER_ENABLED=1 "SYSTEM_SESSION_HANDOVER_$(printf %s "$runtime" | tr a-z A-Z)_ENABLED=1" SESSION_HANDOVER_THRESHOLD=0.05 SESSION_HANDOVER_WINDOW_TOKENS=100 SESSION_HANDOVER_MAX_HOPS=1)
case "$runtime" in
  claude) launch=(--model sonnet --effort low --name "hop-$label" "$prompt") ;;
  codex) launch=(-m gpt-6-luna -c model_reasoning_effort=high --dangerously-bypass-approvals-and-sandbox "$prompt") ;;
  pi) launch=(--provider opencode-go --model muse-ember-1.1 --thinking high --name "hop-$label" "$prompt") ;;
  opencode) launch=(--auto --prompt "$prompt")
    extra+=('OPENCODE_CONFIG_CONTENT={"model":"opencode-go/muse-ember-1.1","agent":{"build":{"model":"opencode-go/muse-ember-1.1","variant":"high"},"plan":{"model":"opencode-go/muse-ember-1.1","variant":"high"}}}') ;;
  vibe) launch=(--trust --agent auto-approve --thinking low "$prompt"); vh="$out/vibe-home"; mkdir -p "$vh"
    awk '/^name = /{m=($3=="\"mistral-5-flash\"")} m&&/^thinking = /{print "thinking = \"low\"";next} {print}' "$repo/.vibe/config.toml" > "$vh/config.toml"
    printf 'trusted = ["%s"]\nuntrusted = []\n' "$repo" > "$vh/trusted_folders.toml"
    extra+=("VIBE_HOME=$vh" SYSTEM_SESSION_HANDOVER_VIBE_ENABLED=1) ;;
esac
start=$(node -e 'console.log(Date.now())')
node -e 'require("fs").writeFileSync(process.argv[1],JSON.stringify({runtime:process.argv[2],label:process.argv[3],code:process.argv[4],side:process.argv[5],startMs:+process.argv[6],launch:process.argv.slice(7)},null,2))' "$out/meta.json" "$runtime" "$label" "$code" "$side" "$start" "${launch[@]}"
sess="hop-$label-$runtime"; q=$(printf '%q ' "${launch[@]}"); e=$(printf '%q ' "${extra[@]}")
tmux -L "hoptest-$label-$runtime" new-session -d -s "$sess" -x 200 -y 50 "cd '$repo' && env -u MISTRAL_API_KEY $e bash .skilled/bin/skilled-loop $runtime $q; echo WRAPPER_EXIT=\$?; sleep 900"
T(){ tmux -L "hoptest-$label-$runtime" "$@"; }
end=$(( $(date +%s) + limit )); note=""; gone=0; n=0
while [ "$(date +%s)" -lt "$end" ]; do
  if [ $gone = 0 ]; then
    note=$(find "$notes" -name '*.md' -newer "$out/meta.json" -exec grep -l "$code" {} + 2>/dev/null | head -1)
    if [ -n "$note" ] && grep -q '^status:' "$note"; then rm -f "$facts"; gone=1; echo "note seen $(date +%T)" >> "$out/log.txt"; fi
  fi
  if [ -n "$note" ]; then nx=$(sed -n 's/^superseded_by: *//p' "$note" | tr -d '"' | head -1); if [ -n "$nx" ] && [ -f "$notes/$nx" ]; then note="$notes/$nx"; echo "followed superseding note" >> "$out/log.txt"; fi; fi
  if [ "$runtime" = pi ]; then pg=$(T display-message -p -t "$sess" '#{pane_pid}' 2>/dev/null); c=$(ps -Ao pgid=,command= | awk -v g="$pg" '$1==g && /session-prime.js|killer.cjs/ && /pi-bolt/' | wc -l); if [ "$c" -gt 1 ]; then echo "RUNAWAY $c" >> "$out/log.txt"; kill -KILL -- "-$pg"; break; fi; fi
  n=$((n+1))
  if [ $((n % 4)) = 0 ]; then
    scr=$(T capture-pane -p -t "$sess" 2>/dev/null) || break
    if printf '%s' "$scr" | grep -q "Continue with current version"; then T send-keys -t "$sess" Right; sleep 0.5; T send-keys -t "$sess" Enter; echo update-dialog >> "$out/log.txt"; sleep 2; fi
    if printf '%s' "$scr" | grep -qE "Do you trust the files|Yes, I trust this folder|trust this (folder|directory)\?"; then T send-keys -t "$sess" Enter; echo trust >> "$out/log.txt"; sleep 2; fi
    T capture-pane -p -S -400 -t "$sess" > "$out/pane.txt" 2>/dev/null
    grep -q "WRAPPER_EXIT=" "$out/pane.txt" && break
    if [ $gone = 1 ] && grep -qE '^status: (done|complete)' "$note" && ! grep -q '^superseded_by:' "$note"; then for _ in $(seq 60); do T capture-pane -p -S -400 -t "$sess" | grep -q "$side" && break; sleep 3; done; sleep 5; T capture-pane -p -S -400 -t "$sess" > "$out/pane.txt"; echo "note done $(date +%T)" >> "$out/log.txt"; break; fi
  fi
  sleep 0.7
done
[ -n "$note" ] && cp "$note" "$out/note.md"
[ -e "$facts" ] && rm -f "$facts"
T kill-session -t "$sess" 2>/dev/null
echo "finished $runtime $(cat "$out/log.txt" 2>/dev/null | tr '\n' ' ')"
