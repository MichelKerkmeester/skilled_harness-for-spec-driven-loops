#!/usr/bin/env bash
set -u

ROOT=/private/tmp/claude-501/s/479047456924/scratchpad/c/tbackup
SCRATCH="$ROOT/specs/system-skilled-bots/014-bots-server-hosting/003-backup-and-restore/scratch"
RECORD="$SCRATCH/ui-open.txt"
WORK=/private/tmp/claude-501/s/479047456924/scratchpad/o/sw-tbackup-work-b
STUB="$ROOT/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor"
IMAGE=skilled-bots:check-new
SRC=sw-tbackup-b-src
DST=sw-tbackup-b-dst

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
printf '{"identity":"local/bots-tbackup","stateRoot":"/srv/bots/state","defaultIsolation":"shared"}\n' > /srv/bots/checkout/bots/config.json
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
    cat > "$WORK/prep-ui.sh" <<'EOS'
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
run schedule install swsched
run run swask
mkdir -p "$IDENT/conversations"
printf '{"role":"human","text":"seeded conversation line for swsched"}\n' > "$IDENT/conversations/swsched-seed.jsonl"
chmod 600 "$IDENT/conversations/swsched-seed.jsonl"
printf 'seed conversation exit=%s\n' "$?"
run list
run status
printf 'index folder listing\n'
ls -la /srv/bots/state/index
printf 'exit=%s\n' "$?"
find /srv/bots/state -name 'status.sqlite' -print
run host role standby
run host status
EOS
    cat > "$WORK/backup-ui.sh" <<'EOS'
set -u
cd /srv/bots/checkout
CLI=/srv/bots/checkout/.skilled/bin/bots.cjs
mkdir -p /home/bots/swkey
age-keygen -o /home/bots/swkey/key.age 2> /home/bots/swkey/keygen.txt
printf 'keygen exit=%s\n' "$?"
pub=$(grep -o 'age1[0-9a-z]*' /home/bots/swkey/keygen.txt | head -n 1)
printf 'public key length %s\n' "${#pub}"
node "$CLI" host backup /home/bots/swkey/backup.age --recipient "$pub"
printf 'backup exit=%s\n' "$?"
ls -la /home/bots/swkey
printf 'index folder after backup\n'
ls -la /srv/bots/state/index
EOS
    cat > "$WORK/ui-keys.py" <<'EOS'
import sys
sys.stdout.buffer.write(bytes([4, 4]))
sys.stdout.buffer.flush()
EOS
    cat > "$WORK/strip.py" <<'EOS'
import sys
data = open(sys.argv[1], 'rb').read().decode('utf-8', 'ignore')
out = []
state = 0
for ch in data:
    if state == 1:
        if ch == '[':
            state = 2
        elif ch == ']':
            state = 3
        else:
            state = 0
        continue
    if state == 2:
        if '@' <= ch <= '~':
            state = 0
        continue
    if state == 3:
        if ch == '\a':
            state = 0
        continue
    if ch == '\x1b':
        state = 1
        continue
    out.append(ch)
open(sys.argv[2], 'w', encoding='utf-8').write(''.join(out))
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

start_host() {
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
    step docker volume create "$checkout"
    step docker volume create "$state"
    step docker volume create "$home"
    step docker run --rm --name "$name" --memory 1g --cpus 2 -v "$checkout:/srv/bots/checkout" -v "$state:/srv/bots/state" -v "$home:/home/bots" -v "$ROOT:/host-repo:ro" -v "$WORK:/opt/sw-work:ro" --entrypoint sh "$IMAGE" /opt/sw-work/seed.sh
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

main_stage() {
    : > "$RECORD"
    heading "backup while the terminal screen is open"
    write_inner_scripts
    printf 'terminal screen binary in the image\n'
    step docker run --rm --name sw-tbackup-b-check --memory 1g --cpus 2 --entrypoint sh "$IMAGE" -c 'bots-ui --version
ls -la /usr/local/bin/bots-ui
script --version'
    seed_volume sw-tbackup-b-seed1 sw-tbackup-b-checkout1 sw-tbackup-b-state1 sw-tbackup-b-home1
    start_host "$SRC" sw-tbackup-b-checkout1 sw-tbackup-b-state1 sw-tbackup-b-home1 plain
    step docker exec -i "$SRC" sh -s < "$WORK/prep-ui.sh"
    printf 'save the source bot list\n'
    docker exec "$SRC" sh -c 'cd /srv/bots/checkout && node .skilled/bin/bots.cjs list' > "$WORK/list-src.txt" 2>&1
    printf 'list source exit=%s\n' "$?"
    cat "$WORK/list-src.txt"
    printf 'open bots ui under script in a pseudo terminal\n'
    step docker exec "$SRC" mkfifo /home/bots/ui-input
    step docker exec -d "$SRC" sh -c 'echo $$ > /home/bots/ui-holder.pid
exec sleep 2147483647 > /home/bots/ui-input'
    step docker exec -d "$SRC" sh -c 'echo $$ > /home/bots/ui-script.pid
exec script -q -f -c "node /srv/bots/checkout/.skilled/bin/bots.cjs ui" /home/bots/ui.typescript < /home/bots/ui-input > /home/bots/ui-script.out 2>&1'
    sleep 12
    printf 'ui processes while open\n'
    step docker exec "$SRC" sh -c 'ps aux | grep -E "bots-ui|script -q|bots.cjs ui" | grep -v grep'
    step docker exec "$SRC" ls -la /home/bots/ui.typescript /home/bots/ui-script.pid /home/bots/ui-holder.pid
    step docker cp "$SRC:/home/bots/ui.typescript" "$WORK/ui-open-typescript.txt"
    step python3 "$WORK/strip.py" "$WORK/ui-open-typescript.txt" "$WORK/ui-open-plain.txt"
    printf 'screen excerpt lines with bot names\n'
    step grep -E 'swsched|swask' "$WORK/ui-open-plain.txt"
    printf 'run backup while ui is open\n'
    step docker exec -i "$SRC" sh -s < "$WORK/backup-ui.sh"
    printf 'quit ui with two control D keys\n'
    step docker exec "$SRC" sh -c 'python3 /opt/sw-work/ui-keys.py > /home/bots/ui-input'
    sleep 6
    printf 'ui processes after quit attempt\n'
    step docker exec "$SRC" sh -c 'ps aux | grep -E "bots-ui|script -q|bots.cjs ui" | grep -v grep'
    step docker exec "$SRC" sh -c 'kill $(cat /home/bots/ui-holder.pid)'
    step docker exec "$SRC" sh -c 'cat /home/bots/ui-script.out'
    step docker cp "$SRC:/home/bots/ui.typescript" "$WORK/ui-closed-typescript.txt"
    step docker cp "$SRC:/home/bots/swkey/backup.age" "$WORK/transfer/backup.age"
    step docker cp "$SRC:/home/bots/swkey/key.age" "$WORK/transfer/key.age"
    seed_volume sw-tbackup-b-seed2 sw-tbackup-b-checkout2 sw-tbackup-b-state2 sw-tbackup-b-home2
    start_host "$DST" sw-tbackup-b-checkout2 sw-tbackup-b-state2 sw-tbackup-b-home2 plain
    transfer_keys_in "$DST"
    printf 'fault check restore at the shipped volume mount point\n'
    step docker exec "$DST" sh -c 'cd /srv/bots/checkout && node .skilled/bin/bots.cjs host restore /home/bots/swkey/backup.age --private-key /home/bots/swkey/key.age'
    step docker rm -f "$DST"
    printf 'workaround state root below the mount point\n'
    step docker run --rm --name sw-tbackup-b-prep2 --memory 1g --cpus 2 -v sw-tbackup-b-state2:/srv/bots/state -v sw-tbackup-b-checkout2:/srv/bots/checkout --entrypoint sh "$IMAGE" -c 'mkdir -p /srv/bots/state/data
sed -i "s#\"stateRoot\":\"/srv/bots/state\"#\"stateRoot\":\"/srv/bots/state/data\"#" /srv/bots/checkout/bots/config.json
git -C /srv/bots/checkout -c user.email=proof@example.invalid -c user.name=proof commit -q --no-verify -m "proof state below mount" -- bots/config.json
cat /srv/bots/checkout/bots/config.json
ls -la /srv/bots/state'
    start_host "$DST" sw-tbackup-b-checkout2 sw-tbackup-b-state2 sw-tbackup-b-home2 data
    transfer_keys_in "$DST"
    step docker exec "$DST" sh -c 'cd /srv/bots/checkout && node .skilled/bin/bots.cjs host restore /home/bots/swkey/backup.age --private-key /home/bots/swkey/key.age'
    printf 'index state on the restored host before list\n'
    step docker exec "$DST" sh -c 'ls -la /srv/bots/state/data/index'
    printf 'bot list on the restored host\n'
    docker exec "$DST" sh -c 'cd /srv/bots/checkout && node .skilled/bin/bots.cjs list' > "$WORK/list-dst.txt" 2>&1
    printf 'list restored exit=%s\n' "$?"
    cat "$WORK/list-dst.txt"
    printf 'index state on the restored host after list\n'
    step docker exec "$DST" sh -c 'ls -la /srv/bots/state/data/index'
    step docker exec "$DST" sh -c 'find /srv/bots/state/data -name status.sqlite -print'
    step docker exec "$DST" sh -c 'cd /srv/bots/checkout && node .skilled/bin/bots.cjs status'
    printf 'bot id sets from both lists\n'
    grep -o 'swsched' "$WORK/list-src.txt" | sort -u > "$WORK/ids-src.txt"
    grep -o 'swask' "$WORK/list-src.txt" >> "$WORK/ids-src.txt"
    grep -o 'swsched' "$WORK/list-dst.txt" | sort -u > "$WORK/ids-dst.txt"
    grep -o 'swask' "$WORK/list-dst.txt" >> "$WORK/ids-dst.txt"
    cat "$WORK/ids-src.txt"
    cat "$WORK/ids-dst.txt"
    step diff "$WORK/ids-src.txt" "$WORK/ids-dst.txt"
    printf 'main stage done\n'
}

clean_stage() {
    heading "cleanup proof containers and volumes"
    docker rm -f "$SRC" "$DST" sw-tbackup-b-seed1 sw-tbackup-b-seed2 sw-tbackup-b-prep2 sw-tbackup-b-check 2>/dev/null || true
    printf 'container rm attempted\n'
    step docker volume rm sw-tbackup-b-checkout1 sw-tbackup-b-state1 sw-tbackup-b-home1 sw-tbackup-b-checkout2 sw-tbackup-b-state2 sw-tbackup-b-home2
    printf 'remaining containers with prefix sw-tbackup-b\n'
    docker ps -a --format '{{.Names}}' | grep '^sw-tbackup-b' || printf 'none\n'
    printf 'remaining volumes with prefix sw-tbackup-b\n'
    docker volume ls --format '{{.Name}}' | grep '^sw-tbackup-b' || printf 'none\n'
}

stage="${1:-}"
if [ "$stage" = "main" ]
then
    main_stage
fi
if [ "$stage" = "cleanup" ]
then
    clean_stage
fi
if [ "$stage" = "" ]
then
    printf 'usage ui-open.sh main cleanup\n'
fi
