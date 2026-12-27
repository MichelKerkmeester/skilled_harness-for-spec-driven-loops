# BOT-208 block extracted from the playbook scenario text.
# Source: .skilled/skills/system-skilled-bots/manual-testing-playbook/schedule-lifecycle/host-backup-restore.md section 3 commands.
# Driver notes sit in bot-208.txt around the block output.

# 1. Build a throwaway world: a checkout, a home, a source state root and a target state root.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor"
W="$(mktemp -d)"
echo "world: $W"
mkdir -p "$W/checkout/bots/pb-backup" "$W/acct" "$W/src" "$W/dst" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q
git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook"}\n' > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-backup\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nTidy the notes folder.\n' > "$W/checkout/bots/pb-backup/BOT.md"
# 2. Commit the world and define the helpers. Each helper pins one state root.
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
pbsrc() { SKILLED_BOTS_STATE_ROOT="$W/src" pbots "$@"; }
pbdst() { SKILLED_BOTS_STATE_ROOT="$W/dst" pbots "$@"; }
IDKEY="local%2Fbots-playbook"
# 3. Make the age key pair and keep the private key in the world folder only.
age-keygen -o "$W/key.age" 2> "$W/keygen.txt"
PUB="$(grep -o 'age1[0-9a-z]*' "$W/keygen.txt" | head -n 1)"
test -n "$PUB" && echo "public key made"
# 4. Stand the source host down. Seed waiting work and one conversation.
pbsrc host role standby
echo "exit=$?"
mkdir -p "$W/src/$IDKEY/conversations" "$W/src/$IDKEY/requests/inbox" "$W/src/$IDKEY/channels/queue"
printf '{"role":"human","text":"planted-secret-208"}\n' > "$W/src/$IDKEY/conversations/pb-backup.jsonl"
printf '{"id":"req-208"}\n' > "$W/src/$IDKEY/requests/inbox/req-208.json"
printf '{"schemaVersion":2,"idempotencyKey":"msg-208","channel":"telegram","conversationId":"chat-1","text":"queued words","itemId":null,"runId":null,"threadRunId":null,"editMessageId":null,"editSuffix":null,"editForm":null,"parts":[{"text":"queued words","state":"queued","platformMessageIds":[]}],"platformMessageIds":[],"state":"queued","attempts":0,"nextAttemptAt":"2026-01-01T00:00:00.000Z","enqueuedAt":"2026-01-01T00:00:00.000Z","updatedAt":"2026-01-01T00:00:00.000Z","error":null}\n' > "$W/src/$IDKEY/channels/queue/msg-208.json"
# 5. Back up. Stand the target host down. Restore into the target.
pbsrc host backup "$W/backup.age" --recipient "$PUB"
echo "exit=$?"
grep -a -c "planted-secret-208" "$W/backup.age" || true
pbdst host role standby
echo "exit=$?"
pbdst host restore "$W/backup.age" --private-key "$W/key.age"
echo "exit=$?"
# 6. Read the restored host. A drain must refuse. The dead letter must list.
pbdst host status
echo "exit=$?"
pbdst drain
echo "exit=$?"
pbdst channel dead
echo "exit=$?"
ls "$W/dst/$IDKEY/requests/quarantine"
# Last. Remove the throwaway world.
rm -rf "$W"
unset -f pbots pbsrc pbdst
