#!/usr/bin/env bash
set -u

ROOT=/private/tmp/claude-501/s/479047456924/scratchpad/c/tbackup
SCRATCH="$ROOT/specs/system-skilled-bots/014-bots-server-hosting/003-backup-and-restore/scratch"
RECORD="$SCRATCH/two-hosts.txt"
WORK=/private/tmp/claude-501/s/479047456924/scratchpad/o/sw-tbackup-work-a
STUB="$ROOT/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor"
IMAGE=skilled-bots:check-new
HOST1=sw-tbackup-a-host1
HOST2=sw-tbackup-a-host2

exec > >(tee -a "$RECORD") 2>&1

heading() {
    printf '\n=== %s ===\n' "$1"
    date -u '+%Y-%m-%dT%H:%M:%SZ'
}

step() {
    printf 'STEP:'
    printf ' %s' "$@"
    printf '\n'
    "$@"
    code=$?
    printf 'exit=%s\n' "$code"
    return 0
}

write_inner_scripts() {
    mkdir -p "$WORK/transfer"
    cat > "$WORK/seed.sh" <<'EOS'
set -u
printf 'seed start\n'
copy_tree() {
    src="$1"
    dst="$2"
    mkdir -p "$dst"
    (cd "$src" && tar -cf - --exclude=.git --exclude=node_modules --exclude=target .) | (cd "$dst" && tar -xf -)
    code=$?
    printf 'copy %s exit=%s\n' "$src" "$code"
}
copy_tree /host-repo/.skilled/bin /srv/bots/checkout/.skilled/bin
copy_tree /host-repo/.skilled/skills/system-skilled-bots /srv/bots/checkout/.skilled/skills/system-skilled-bots
copy_tree /host-repo/.skilled/skills/system-deep-loop /srv/bots/checkout/.skilled/skills/system-deep-loop
copy_tree /host-repo/.skilled/skills/sk-code /srv/bots/checkout/.skilled/skills/sk-code
copy_tree /host-repo/.skilled/skills/system-spec-kit/shared /srv/bots/checkout/.skilled/skills/system-spec-kit/shared
cp /host-repo/.gitignore /srv/bots/checkout/.gitignore
printf 'gitignore exit=%s\n' "$?"
mkdir -p /srv/bots/checkout/bots/swsched /srv/bots/checkout/bots/swask
cfg="${SW_STATE_ROOT_CFG:-/srv/bots/state}"
printf '{"identity":"local/bots-tbackup","stateRoot":"%s","defaultIsolation":"shared"}\n' "$cfg" > /srv/bots/checkout/bots/config.json
cat /srv/bots/checkout/bots/config.json
mkdir -p /srv/bots/state/data
cat > /srv/bots/checkout/bots/swsched/BOT.md <<'BOT'
---
id: swsched
trigger: {kind: cron, expression: "0 9 * * *"}
runtime: {kind: cli-codex}
isolation: shared
delivery: local-only
---
Tidy the sw notes folder.
STUB:write=swsched-work.txt|swsched run done
BOT
cat > /srv/bots/checkout/bots/swask/BOT.md <<'BOT'
---
id: swask
trigger: {kind: manual}
runtime: {kind: cli-codex}
isolation: shared
delivery: local-only
---
Draft the parked note.
STUB:park-edit=parked-note.txt
BOT
git -C /srv/bots/checkout init -q
printf 'git init exit=%s\n' "$?"
git -C /srv/bots/checkout -c user.email=proof@example.invalid -c user.name=proof add -A
printf 'git add exit=%s\n' "$?"
git -C /srv/bots/checkout -c user.email=proof@example.invalid -c user.name=proof commit -q --no-verify -m "proof world"
printf 'git commit exit=%s\n' "$?"
printf 'seed done\n'
EOS
    cat > "$WORK/standin.mjs" <<'EOS'
import { appendFileSync } from 'node:fs'
import { createServer } from 'node:http'
const counterFile = process.env.SW_COUNTER_FILE || '/home/bots/standin-counts.json'
const logFile = process.env.SW_LOG_FILE || '/home/bots/standin-requests.log'
const port = Number(process.env.SW_PORT || '18765')
const token = 'dummy-token-sw-1'
let publishes = 0
let calls = 0
function note(kind) {
  calls += 1
  appendFileSync(logFile, `${new Date().toISOString()} ${kind} calls=${calls} publishes=${publishes}\n`)
  appendFileSync(counterFile, `${JSON.stringify({ calls, publishes })}\n`)
}
const server = createServer((req, res) => {
  const chunks = []
  req.on('data', (chunk) => chunks.push(chunk))
  req.on('end', () => {
    const body = Buffer.concat(chunks).toString('utf8')
    const auth = req.headers.authorization || ''
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    let status = 401
    let payload = { error: 'counting stand-in refused this call' }
    if (req.method === 'GET' && url.pathname === '/v1/account' && auth === `Bearer ${token}`) {
      status = 200
      payload = { username: 'counter' }
    } else if (req.method === 'POST' && url.pathname === '/' && auth === `Bearer ${token}`) {
      publishes += 1
      status = 200
      payload = { id: `standin-${publishes}` }
      note(`publish`)
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(payload))
      return
    }
    note(`${req.method} ${url.pathname} auth=${auth === '' ? 'none' : 'present'}`)
    res.writeHead(status, { 'content-type': 'application/json' })
    res.end(JSON.stringify(payload))
  })
})
server.listen(port, '127.0.0.1', () => {
  appendFileSync(logFile, `${new Date().toISOString()} stand-in listening port=${port}\n`)
})
EOS
    cat > "$WORK/sample.mjs" <<'EOS'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
const stateRoot = process.env.SW_STATE_ROOT || '/srv/bots/state/data'
const ident = 'local%2Fbots-tbackup'
const base = join(stateRoot, ident)
const label = process.argv[2] || 'sample'
function countFiles(folder) {
  try {
    return readdirSync(folder).filter((name) => name.endsWith('.json')).length
  } catch {
    return 0
  }
}
function countNames(folder) {
  try {
    return readdirSync(folder).length
  } catch {
    return 0
  }
}
function lastCounts() {
  try {
    const text = readFileSync('/home/bots/standin-counts.json', 'utf8').trim().split('\n')
    const last = JSON.parse(text[text.length - 1])
    return { calls: last.calls, publishes: last.publishes }
  } catch {
    return { calls: 0, publishes: 0 }
  }
}
function queueInfo() {
  try {
    const entry = JSON.parse(readFileSync(join(base, 'channels', 'queue', 'msg-wait.json'), 'utf8'))
    const kind = entry.error && entry.error.kind ? entry.error.kind : 'none'
    return { state: entry.state, kind }
  } catch {
    return { state: 'missing', kind: 'missing' }
  }
}
const counts = lastCounts()
const queue = queueInfo()
const fields = [
  `sample=${label}`,
  `time=${new Date().toISOString()}`,
  `records=${countFiles(join(base, 'records'))}`,
  `stub_receipts=${countNames('/home/bots/stub-receipts')}`,
  `inbox_requests=${countFiles(join(base, 'requests', 'inbox'))}`,
  `quarantine_requests=${countFiles(join(base, 'requests', 'quarantine'))}`,
  `needs_you=${countFiles(join(base, 'needs-you'))}`,
  `standin_calls=${counts.calls}`,
  `standin_publishes=${counts.publishes}`,
  `msg_wait_state=${queue.state}`,
  `msg_wait_error=${queue.kind}`,
]
process.stdout.write(`${fields.join(' ')}\n`)
EOS
    cat > "$WORK/hashes.mjs" <<'EOS'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
const stateRoot = process.env.SW_STATE_ROOT || '/srv/bots/state'
const ident = 'local%2Fbots-tbackup'
const base = join(stateRoot, ident)
function hashFile(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}
function listFolder(folder, label) {
  let names = []
  try {
    names = readdirSync(folder).sort()
  } catch {
    names = []
  }
  for (const name of names) {
    const path = join(folder, name)
    process.stdout.write(`${hashFile(path)} ${label}${name}\n`)
  }
}
listFolder(join(base, 'needs-you'), 'needs-you/')
listFolder(join(base, 'conversations'), 'conversations/')
try {
  const secretPath = join(base, 'secrets', 'sw-planted.value')
  process.stdout.write(`${hashFile(secretPath)} secrets/sw-planted.value\n`)
} catch {
  process.stdout.write(`missing secrets/sw-planted.value\n`)
}
EOS
    cat > "$WORK/prep1.sh" <<'EOS'
set -u
cd /srv/bots/checkout
CLI=/srv/bots/checkout/.skilled/bin/bots.cjs
IDENT=/srv/bots/state/local%2Fbots-tbackup
run() {
    printf 'CMD:'
    printf ' %s' "$@"
    printf '\n'
    node "$CLI" "$@"
    code=$?
    printf 'exit=%s\n' "$code"
    return 0
}
heading() {
    printf '\n--- %s ---\n' "$1"
}
heading "host one role and schedule"
run host status
printf 'yes\n' | node "$CLI" host role active
printf 'role active exit=%s\n' "$?"
run host status
slot=$(date -d "@$(($(date +%s) + 150))" "+%-M %-H * * *")
printf 'schedule slot=%s\n' "$slot"
sed -i "s/expression: \"[^\"]*\"/expression: \"$slot\"/" bots/swsched/BOT.md
printf 'sed exit=%s\n' "$?"
git -c user.email=proof@example.invalid -c user.name=proof commit -q --no-verify -m "proof slot one" -- bots/swsched/BOT.md
printf 'commit exit=%s\n' "$?"
run schedule install swsched
run enable swsched
heading "open question from a parked manual run"
run run swask
printf 'needs-you list\n'
find /srv/bots/state -path '*/needs-you/*.json' -print
heading "seed conversation and secrets"
mkdir -p "$IDENT/conversations"
printf '{"role":"human","text":"seeded conversation line for swsched"}\n' > "$IDENT/conversations/swsched-seed.jsonl"
printf '{"role":"bot","text":"seeded reply line for swsched"}\n' >> "$IDENT/conversations/swsched-seed.jsonl"
chmod 600 "$IDENT/conversations/swsched-seed.jsonl"
printf 'seed conversation exit=%s\n' "$?"
printf 'planted secret set file store\n'
printf '%s\n' 'sw-tbackup-planted-secret-001' | node "$CLI" secret set sw-planted --store file
printf 'exit=%s\n' "$?"
printf 'ntfy token set file store\n'
printf '%s\n' 'dummy-token-sw-1' | node "$CLI" secret set ntfy --store file
printf 'exit=%s\n' "$?"
printf 'ntfy server set file store\n'
printf '%s\n' 'http://127.0.0.1:18765' | node "$CLI" secret set ntfy-server --store file
printf 'exit=%s\n' "$?"
printf 'ntfy link set file store\n'
printf '%s\n' 'https://ntfy.invalid/open' | node "$CLI" secret set ntfy-link --store file
printf 'exit=%s\n' "$?"
run secret list
heading "channel config for the counting stand-in"
mkdir -p "$IDENT/channels"
printf '%s\n' '{"schemaVersion":1,"channels":{"ntfy":{"secret":"ntfy","enabled":true}}}' > "$IDENT/channels/config.json"
chmod 600 "$IDENT/channels/config.json"
printf 'channel config exit=%s\n' "$?"
run channel list
heading "control direct call to the stand-in"
curl -s -X POST -H 'Authorization: Bearer dummy-token-sw-1' -H 'content-type: application/json' -d '{"topic":"swtopic1","message":"direct control"}' http://127.0.0.1:18765/
printf '\ncurl exit=%s\n' "$?"
printf 'counts after direct call\n'
cat /home/bots/standin-counts.json
printf '\n'
heading "control message through channel drain"
mkdir -p "$IDENT/channels/queue"
printf '%s\n' '{"schemaVersion":2,"idempotencyKey":"msg-control","channel":"ntfy","conversationId":"swtopic1","text":"control words","itemId":null,"runId":null,"threadRunId":null,"editMessageId":null,"editSuffix":null,"editForm":null,"parts":[{"text":"control words","state":"queued","platformMessageIds":[]}],"platformMessageIds":[],"state":"queued","attempts":0,"nextAttemptAt":"2026-01-01T00:00:00.000Z","enqueuedAt":"2026-01-01T00:00:00.000Z","updatedAt":"2026-01-01T00:00:00.000Z","error":null}' > "$IDENT/channels/queue/msg-control.json"
chmod 600 "$IDENT/channels/queue/msg-control.json"
run channel drain
printf 'counts after channel drain\n'
cat /home/bots/standin-counts.json
printf '\n'
printf 'stand-in request log\n'
cat /home/bots/standin-requests.log
heading "wait for the control schedule fire on host one"
tries=0
while [ "$tries" -lt 30 ]
do
    tries=$((tries + 1))
    if [ -f /srv/bots/checkout/swsched-work.txt ]
    then
        printf 'schedule work file seen after %s polls\n' "$tries"
        break
    fi
    printf 'schedule wait poll %s at ' "$tries"
    date -u '+%H:%M:%S'
    sleep 10
done
printf 'work file content\n'
cat /srv/bots/checkout/swsched-work.txt
printf 'cat exit=%s\n' "$?"
run runs
run list
heading "waiting request and waiting message held for backup"
run enqueue swsched --source manual --key sw-wait-1 --prompt "Queued tidy work please."
printf 'inbox list\n'
ls "$IDENT/requests/inbox"
printf 'ls exit=%s\n' "$?"
printf '%s\n' '{"schemaVersion":2,"idempotencyKey":"msg-wait","channel":"ntfy","conversationId":"swtopic1","text":"waiting words","itemId":null,"runId":null,"threadRunId":null,"editMessageId":null,"editSuffix":null,"editForm":null,"parts":[{"text":"waiting words","state":"queued","platformMessageIds":[]}],"platformMessageIds":[],"state":"queued","attempts":0,"nextAttemptAt":"2026-01-01T00:00:00.000Z","enqueuedAt":"2026-01-01T00:00:00.000Z","updatedAt":"2026-01-01T00:00:00.000Z","error":null}' > "$IDENT/channels/queue/msg-wait.json"
chmod 600 "$IDENT/channels/queue/msg-wait.json"
printf 'queue list\n'
ls "$IDENT/channels/queue"
heading "baseline reads on host one"
run runs
run list
run secret list
printf 'stub receipts\n'
ls /home/bots/stub-receipts
printf 'exit=%s\n' "$?"
heading "stand host one down and back up with real age"
run host role standby
run host status
mkdir -p /home/bots/swkey
age-keygen -o /home/bots/swkey/key.age 2> /home/bots/swkey/keygen.txt
printf 'keygen exit=%s\n' "$?"
pub=$(grep -o 'age1[0-9a-z]*' /home/bots/swkey/keygen.txt | head -n 1)
printf 'public key %s\n' "$pub"
printf '%s\n' "$pub" > /home/bots/swkey/pub.txt
run host backup /home/bots/swkey/backup.age --recipient "$pub"
printf 'planted secret count in backup file\n'
grep -a -c 'sw-tbackup-planted-secret-001' /home/bots/swkey/backup.age || true
printf 'swkey listing\n'
ls -la /home/bots/swkey
EOS
    cat > "$WORK/prep2.sh" <<'EOS'
set -u
cd /srv/bots/checkout
CLI=/srv/bots/checkout/.skilled/bin/bots.cjs
run() {
    printf 'CMD:'
    printf ' %s' "$@"
    printf '\n'
    node "$CLI" "$@"
    code=$?
    printf 'exit=%s\n' "$code"
    return 0
}
printf '--- install jobs on host two ---\n'
slot=$(date -d "@$(($(date +%s) + 360))" "+%-M %-H * * *")
printf 'schedule slot=%s\n' "$slot"
sed -i "s/expression: \"[^\"]*\"/expression: \"$slot\"/" bots/swsched/BOT.md
printf 'sed exit=%s\n' "$?"
git -c user.email=proof@example.invalid -c user.name=proof commit -q --no-verify -m "proof slot two" -- bots/swsched/BOT.md
printf 'commit exit=%s\n' "$?"
run schedule install drain
run schedule install swsched
run enable drain
run enable swsched
run runs
printf 'stub receipts baseline\n'
ls /home/bots/stub-receipts
printf 'exit=%s\n' "$?"
printf 'stand-in log baseline\n'
cat /home/bots/standin-requests.log
printf 'cat exit=%s\n' "$?"
date -u '+observation prep done at %Y-%m-%dT%H:%M:%SZ'
EOS
    cat > "$WORK/final1.sh" <<'EOS'
set -u
cd /srv/bots/checkout
CLI=/srv/bots/checkout/.skilled/bin/bots.cjs
run() {
    printf 'CMD:'
    printf ' %s' "$@"
    printf '\n'
    node "$CLI" "$@"
    code=$?
    printf 'exit=%s\n' "$code"
    return 0
}
printf '--- host two channel drain after the quiet window ---\n'
run channel drain
printf 'stand-in counts file\n'
cat /home/bots/standin-counts.json
printf 'cat exit=%s\n' "$?"
printf 'stand-in request log\n'
cat /home/bots/standin-requests.log
printf 'cat exit=%s\n' "$?"
run channel dead
run host status
EOS
    cat > "$WORK/final2.sh" <<'EOS'
set -u
cd /srv/bots/checkout
CLI=/srv/bots/checkout/.skilled/bin/bots.cjs
IDENT=/srv/bots/state/data/local%2Fbots-tbackup
run() {
    printf 'CMD:'
    printf ' %s' "$@"
    printf '\n'
    node "$CLI" "$@"
    code=$?
    printf 'exit=%s\n' "$code"
    return 0
}
printf '--- make host two active ---\n'
printf 'yes\n' | node "$CLI" host role active
printf 'role active exit=%s\n' "$?"
run host status
printf 'quarantine list before move\n'
ls "$IDENT/requests/quarantine"
printf 'exit=%s\n' "$?"
ls "$IDENT/requests/quarantine" | grep -v '\.reason\.json$' > /tmp/sw-move-list.txt
printf 'move list file\n'
cat /tmp/sw-move-list.txt
while IFS= read -r name
do
    mv "$IDENT/requests/quarantine/$name" "$IDENT/requests/inbox/$name"
    printf 'moved %s exit=%s\n' "$name" "$?"
done < /tmp/sw-move-list.txt
printf 'inbox list after move\n'
ls "$IDENT/requests/inbox"
printf 'exit=%s\n' "$?"
EOS
}

wait_healthy() {
    name="$1"
    tries=0
    ok=0
    while [ "$tries" -lt 72 ]
    do
        tries=$((tries + 1))
        if docker logs "$name" 2>&1 | grep -q 'host serve starting'
        then
            ok=1
            break
        fi
        sleep 5
    done
    printf 'wait healthy %s ok=%s tries=%s\n' "$name" "$ok" "$tries"
    return 0
}

start_host_yes() {
    name="$1"
    checkout="$2"
    state="$3"
    home="$4"
    extra="$5"
    if [ "$extra" = "data" ]
    then
        root=/srv/bots/state/data
    else
        root=/srv/bots/state
    fi
    step docker run -d --name "$name" --memory 1g --cpus 2 -e SKILLED_BOTS_STATE_ROOT="$root" -e PATH=/opt/bots-stub:/usr/local/bin:/usr/local/sbin:/usr/sbin:/usr/bin:/sbin:/bin -v "$checkout:/srv/bots/checkout" -v "$state:/srv/bots/state" -v "$home:/home/bots" -v "$STUB:/opt/bots-stub:ro" -v "$WORK:/opt/sw-work:ro" "$IMAGE"
    wait_healthy "$name"
}

seed_volume() {
    name="$1"
    checkout="$2"
    state="$3"
    home="$4"
    cfg="$5"
    step docker volume create "$checkout"
    step docker volume create "$state"
    step docker volume create "$home"
    step docker run --rm --name "$name" --memory 1g --cpus 2 -e SW_STATE_ROOT_CFG="$cfg" -v "$checkout:/srv/bots/checkout" -v "$state:/srv/bots/state" -v "$home:/home/bots" -v "$ROOT:/host-repo:ro" -v "$WORK:/opt/sw-work:ro" --entrypoint sh "$IMAGE" /opt/sw-work/seed.sh
}

transfer_keys_in() {
    host="$1"
    step docker exec "$host" mkdir -p /home/bots/swkey
    step docker cp "$WORK/transfer/backup.age" "$host:/home/bots/swkey/backup.age"
    step docker cp "$WORK/transfer/key.age" "$host:/home/bots/swkey/key.age"
    step docker exec -u 0 "$host" chown -R bots:bots /home/bots/swkey
    step docker exec "$host" chmod 600 /home/bots/swkey/key.age
    step docker exec "$host" ls -la /home/bots/swkey
}

stage1() {
    : > "$RECORD"
    heading "stage 1 host one filled state and backup"
    write_inner_scripts
    seed_volume sw-tbackup-a-seed1 sw-tbackup-a-checkout1 sw-tbackup-a-state1 sw-tbackup-a-home1 /srv/bots/state
    start_host_yes "$HOST1" sw-tbackup-a-checkout1 sw-tbackup-a-state1 sw-tbackup-a-home1 plain
    printf 'start counting stand-in on host one\n'
    step docker exec -d "$HOST1" sh -c 'SW_COUNTER_FILE=/home/bots/standin-counts.json SW_LOG_FILE=/home/bots/standin-requests.log SW_PORT=18765 exec node /opt/sw-work/standin.mjs > /home/bots/standin.out 2>&1'
    sleep 2
    step docker exec "$HOST1" cat /home/bots/standin-requests.log
    step docker exec -i "$HOST1" sh -s < "$WORK/prep1.sh"
    printf 'copy backup and key out of host one\n'
    step docker cp "$HOST1:/home/bots/swkey/backup.age" "$WORK/transfer/backup.age"
    step docker cp "$HOST1:/home/bots/swkey/key.age" "$WORK/transfer/key.age"
    step docker cp "$HOST1:/home/bots/swkey/pub.txt" "$WORK/transfer/pub.txt"
    printf 'stage 1 done\n'
}

stage2() {
    heading "stage 2 host two restore"
    write_inner_scripts
    printf 'hashes on host one\n'
    step docker exec -e SW_STATE_ROOT=/srv/bots/state "$HOST1" node /opt/sw-work/hashes.mjs
    seed_volume sw-tbackup-a-seed2 sw-tbackup-a-checkout2 sw-tbackup-a-state2 sw-tbackup-a-home2 /srv/bots/state
    start_host_yes "$HOST2" sw-tbackup-a-checkout2 sw-tbackup-a-state2 sw-tbackup-a-home2 plain
    transfer_keys_in "$HOST2"
    printf 'fault check restore at the shipped volume mount point\n'
    printf 'state root is the volume mount point /srv/bots/state\n'
    step docker exec "$HOST2" sh -c 'cd /srv/bots/checkout && node .skilled/bin/bots.cjs host restore /home/bots/swkey/backup.age --private-key /home/bots/swkey/key.age'
    step docker exec "$HOST2" sh -c 'ls -la /srv/bots/state
ls -la /srv/bots'
    printf 'workaround state root below the mount point\n'
    step docker rm -f "$HOST2"
    step docker run --rm --name sw-tbackup-a-prep2 --memory 1g --cpus 2 -v sw-tbackup-a-state2:/srv/bots/state -v sw-tbackup-a-checkout2:/srv/bots/checkout --entrypoint sh "$IMAGE" -c 'mkdir -p /srv/bots/state/data
sed -i "s#\"stateRoot\":\"/srv/bots/state\"#\"stateRoot\":\"/srv/bots/state/data\"#" /srv/bots/checkout/bots/config.json
git -C /srv/bots/checkout -c user.email=proof@example.invalid -c user.name=proof commit -q --no-verify -m "proof state below mount" -- bots/config.json
printf "config commit exit=%s\n" "$?"
cat /srv/bots/checkout/bots/config.json
ls -la /srv/bots/state'
    start_host_yes "$HOST2" sw-tbackup-a-checkout2 sw-tbackup-a-state2 sw-tbackup-a-home2 data
    transfer_keys_in "$HOST2"
    printf 'restore on host two\n'
    step docker exec "$HOST2" sh -c 'cd /srv/bots/checkout && node .skilled/bin/bots.cjs host restore /home/bots/swkey/backup.age --private-key /home/bots/swkey/key.age'
    step docker exec "$HOST2" sh -c 'cd /srv/bots/checkout && node .skilled/bin/bots.cjs host status'
    printf 'start counting stand-in on host two\n'
    step docker exec -d "$HOST2" sh -c 'SW_COUNTER_FILE=/home/bots/standin-counts.json SW_LOG_FILE=/home/bots/standin-requests.log SW_PORT=18765 exec node /opt/sw-work/standin.mjs > /home/bots/standin.out 2>&1'
    sleep 2
    printf 'prepare jobs on host two\n'
    step docker exec -i "$HOST2" sh -s < "$WORK/prep2.sh"
    printf 'compare question and conversation hashes\n'
    docker exec -e SW_STATE_ROOT=/srv/bots/state "$HOST1" node /opt/sw-work/hashes.mjs > "$WORK/hash1.txt" 2>&1
    printf 'hash host one exit=%s\n' "$?"
    docker exec -e SW_STATE_ROOT=/srv/bots/state/data "$HOST2" node /opt/sw-work/hashes.mjs > "$WORK/hash2.txt" 2>&1
    printf 'hash host two exit=%s\n' "$?"
    printf 'host one hashes\n'
    cat "$WORK/hash1.txt"
    printf 'host two hashes\n'
    cat "$WORK/hash2.txt"
    step diff "$WORK/hash1.txt" "$WORK/hash2.txt"
    printf 'stage 2 done\n'
}

stage3() {
    heading "stage 3 ten quiet minutes on host two"
    write_inner_scripts
    printf 'sample zero\n'
    step docker exec -e SW_STATE_ROOT=/srv/bots/state/data "$HOST2" node /opt/sw-work/sample.mjs 0
    for n in 1 2 3 4 5 6 7 8 9 10
    do
        sleep 60
        printf 'sample %s\n' "$n"
        step docker exec -e SW_STATE_ROOT=/srv/bots/state/data "$HOST2" node /opt/sw-work/sample.mjs "$n"
    done
    printf 'stage 3 done\n'
}

stage4() {
    heading "stage 4 activation and run once on host two"
    write_inner_scripts
    step docker exec -i "$HOST2" sh -s < "$WORK/final1.sh"
    printf 'stop host one container so the old host is off\n'
    step docker stop "$HOST1"
    step docker exec -i "$HOST2" sh -s < "$WORK/final2.sh"
    printf 'poll for the drained run\n'
    tries=0
    while [ "$tries" -lt 24 ]
    do
        tries=$((tries + 1))
        out=$(docker exec -e SW_STATE_ROOT=/srv/bots/state/data "$HOST2" node /opt/sw-work/sample.mjs "poll$tries")
        printf '%s\n' "$out"
        if printf '%s' "$out" | grep -q 'stub_receipts=[1-9]'
        then
            if printf '%s' "$out" | grep -q 'inbox_requests=0'
            then
                printf 'drained run seen at poll %s\n' "$tries"
                break
            fi
        fi
        sleep 10
    done
    printf 'wait past one drain throttle\n'
    sleep 70
    final=$(docker exec -e SW_STATE_ROOT=/srv/bots/state/data "$HOST2" node /opt/sw-work/sample.mjs final)
    printf '%s\n' "$final"
    receipts=$(printf '%s' "$final" | sed -n 's/.*stub_receipts=\([0-9][0-9]*\).*/\1/p')
    pubs=$(printf '%s' "$final" | sed -n 's/.*standin_publishes=\([0-9][0-9]*\).*/\1/p')
    printf 'final stub receipts=%s standin publishes=%s\n' "$receipts" "$pubs"
    if [ "$receipts" = "1" ]
    then
        printf 'check waiting request ran once only: yes\n'
    else
        printf 'check waiting request ran once only: no\n'
    fi
    if [ "$pubs" = "0" ]
    then
        printf 'check no message left host two: yes\n'
    else
        printf 'check no message left host two: no\n'
    fi
    step docker exec "$HOST2" sh -c 'cd /srv/bots/checkout && node .skilled/bin/bots.cjs runs'
    step docker exec "$HOST2" sh -c 'cd /srv/bots/checkout && node .skilled/bin/bots.cjs list'
    step docker exec "$HOST2" sh -c 'IDENT=/srv/bots/state/data/local%2Fbots-tbackup
echo inbox
ls "$IDENT/requests/inbox"
echo done
ls "$IDENT/requests/done"
echo quarantine
ls "$IDENT/requests/quarantine"
echo stub receipts
ls /home/bots/stub-receipts
echo work file
cat /srv/bots/checkout/swsched-work.txt'
    printf 'stage 4 done\n'
}

stage_clean() {
    heading "cleanup proof containers and volumes"
    docker rm -f "$HOST1" "$HOST2" sw-tbackup-a-seed1 sw-tbackup-a-seed2 sw-tbackup-a-prep2 2>/dev/null || true
    printf 'container rm attempted\n'
    step docker volume rm sw-tbackup-a-checkout1 sw-tbackup-a-state1 sw-tbackup-a-home1 sw-tbackup-a-checkout2 sw-tbackup-a-state2 sw-tbackup-a-home2
    printf 'remaining containers with prefix sw-tbackup-a\n'
    docker ps -a --format '{{.Names}}' | grep '^sw-tbackup-a' || printf 'none\n'
    printf 'remaining volumes with prefix sw-tbackup-a\n'
    docker volume ls --format '{{.Name}}' | grep '^sw-tbackup-a' || printf 'none\n'
}

stage="${1:-}"
if [ "$stage" = "stage1" ]
then
    stage1
fi
if [ "$stage" = "stage2" ]
then
    stage2
fi
if [ "$stage" = "stage3" ]
then
    stage3
fi
if [ "$stage" = "stage4" ]
then
    stage4
fi
if [ "$stage" = "cleanup" ]
then
    stage_clean
fi
if [ "$stage" = "" ]
then
    printf 'usage two-hosts.sh stage1 stage2 stage3 stage4 cleanup\n'
fi
