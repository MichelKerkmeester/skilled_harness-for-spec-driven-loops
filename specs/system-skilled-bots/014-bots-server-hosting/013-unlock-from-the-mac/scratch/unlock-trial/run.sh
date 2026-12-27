#!/bin/bash
# The whole way once: setup, bots, a restart while the time of a job passes, search, unlock, catch-up, key taken away.
set -u
. /private/tmp/claude-501/s/737020553281/scratchpad/trial/lib.sh
O=$T/out; rm -rf $O; mkdir -p $O; CORE=$(cat $T/core_pattern.before)
trap 'docker exec sw-vt-host sh -c "echo \"$CORE\" > /proc/sys/kernel/core_pattern" 2>/dev/null' EXIT
SV="/usr/local/sbin/server-vault"; MU="bash /repo/$K/scripts/mac-unlock.sh"; D=/opt/skilled/$K/docker
C="docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml"
dc(){ h sh -c "cd $D && $C $*"; }
wait_for(){ local end=$((SECONDS+$1)); shift; while [ $SECONDS -lt $end ]; do "$@" >/dev/null 2>&1 && return 0; sleep 3; done; return 1; }
healthy(){ [ "$(h docker inspect -f '{{.State.Health.Status}}' $(h docker ps -q | head -1) 2>/dev/null)" = healthy ]; }
runs(){ dc "exec -T bots sh -c 'ls /home/bots/stub-receipts/*.json 2>/dev/null | wc -l'" 2>/dev/null | tr -d ' '; }
reboot(){ docker kill sw-vt-host >/dev/null; for n in $(docker run --rm --privileged sw-vt-host sh -c 'dmsetup ls 2>/dev/null' 2>/dev/null | awk '{print $1}'); do case $n in *vault*) docker run --rm --privileged sw-vt-host dmsetup remove "$n" >/dev/null 2>&1;; esac; done; docker start sw-vt-host >/dev/null; wait_for 60 h docker info; }
base; echo "server $IP"
h sh -c "mkdir -p /opt/skilled/$K && cp -a /repo/$K/docker /repo/$K/scripts /opt/skilled/$K/"
m $MU init > $O/init.txt 2>&1; row "mac init" "exit $?"
PUB=$(m sh -c 'cat $HOME/.local/share/bots-unlock/ssh_key.pub')
h bash /opt/skilled/$K/scripts/server-vault.sh setup --size 9 --ssh-key "$PUB" </dev/null > $O/swap.txt 2>&1; row "setup on a host with a readable swap file" "exit $? $(head -c 150 $O/swap.txt | tr '\n' ' ')"
h sh -c 'head -1 /proc/swaps > /etc/no-swap; mount --bind /etc/no-swap /proc/swaps'
mkfifo $O/in; h bash /opt/skilled/$K/scripts/server-vault.sh setup --size 9 --ssh-key "$PUB" < $O/in > $O/setup.txt 2>&1 & SP=$!
exec 7>$O/in
for i in $(seq 60); do REC=$(grep -oE '([A-Z2-9]{5}-){7}[A-Z2-9]{5}' $O/setup.txt | head -1); [ -n "$REC" ] && break; sleep 1; done
printf '%s\n' "$REC" >&7; wait_for 90 sh -c "docker exec sw-vt-host $SV status | grep -q pairing"; row "server after setup" "$(h $SV status)"
echo yes | m $MU pair $IP > $O/pair.txt 2>&1; row "mac pair" "exit $? $(tail -1 $O/pair.txt)"
wait $SP; row "server setup ended" "exit $?, state $(h $SV status)"; exec 7>&-
row "recovery key in the settings or logs of the server" "$(h grep -rlF -e "$REC" -e "${REC//-/}" /etc /var/log /root /home /run 2>/dev/null | wc -l) files"
docker save skilled-bots:check-new | h docker load -q
h sh -c "mkdir -p /tmp/b && cp -r /repo/$K/runtime/tests/fixtures/stub-executor /tmp/b/s && printf 'FROM skilled-bots:check-new\nCOPY s /opt/bots-stub\nENV PATH=/opt/bots-stub:/usr/local/bin:/usr/local/sbin:/usr/sbin:/usr/bin:/sbin:/bin\n' | docker build -q -t skilled-bots:1.0.0 -f - /tmp/b" >/dev/null
sed -n "/<<'SEED'/,/^SEED\$/p" "$CODE/$K/docker/check-image.sh" | sed '1d;$d' > $T/seed.sh
h sh -c "cd $D && $C run --rm -T --no-deps -v /repo:/host-repo:ro --entrypoint sh bots -s" < $T/seed.sh > $O/seed.txt 2>&1; sc=$?; row "seed the checkout in the vault" "exit $sc"; [ $sc = 0 ] || exit 1
dc up -d > $O/up.txt 2>&1; wait_for 480 healthy; row "container" "$(healthy && echo healthy || echo NOT healthy)"
row "volumes of the container" "$(h docker inspect -f '{{range .Mounts}}{{.Destination}} {{end}}' $(h docker ps -q))"
CLI=/srv/bots/checkout/.skilled/bin/bots.cjs
dc "exec -T bots sh -c 'slot=\$(date -d @\$((\$(date +%s)+200)) \"+%-M %-H * * *\"); sed -i \"s/expression: \\\"[^\\\"]*\\\"/expression: \\\"\$slot\\\"/\" bots/checkbot/BOT.md; git -c user.email=t@example.invalid -c user.name=t commit -qm s -- bots/checkbot/BOT.md; grep trigger bots/checkbot/BOT.md; node $CLI schedule install checkbot; node $CLI enable checkbot'" > $O/schedule.txt 2>&1; row "job planned" "exit $? $(grep trigger $O/schedule.txt)"
SLOT=$(( $(date +%s) + 215 ))
A=MARK; for w in LOGIN SECRET LOGLINE TEMPFILE VARTMP; do eval "$w=$A-$w-$RANDOM$RANDOM$RANDOM"; done
dc "exec -T bots sh -c 'mkdir -p ~/.codex /srv/bots/state/trial; cat > ~/.codex/auth.json'" <<<"$LOGIN"
dc "exec -T bots sh -c 'cat > /srv/bots/state/trial/secret'" <<<"$SECRET"
dc "exec -T bots sh -c 'cat > /proc/\$(cut -d\" \" -f1 /proc/1/task/1/children)/fd/1'" <<<"$LOGLINE"
dc "exec -T bots sh -c 'cat > /tmp/note'" <<<"$TEMPFILE"
dc "exec -T bots sh -c 'cat > /var/tmp/note'" <<<"$VARTMP"
sleep 3; h sync
for w in LOGIN SECRET LOGLINE TEMPFILE VARTMP; do row "open vault, files that hold the marker $w" "$(h grep -rlF "${!w}" /srv/bots-vault 2>/dev/null | wc -l)"; done
row "runs before the restart" "$(runs)"
reboot; row "server after a hard restart" "$($(echo h $SV status))"
row "container while locked" "$(h docker ps -q | wc -l) running, last word of Docker: $(h docker ps -a --format '{{.Status}}' | head -1)"
row "write into the place of the vault as root" "$(h sh -c 'echo x > /srv/bots-vault/x' 2>&1 | tr '\n' ' ')"
row "files in the place of the vault" "$(h ls -A /srv/bots-vault | wc -l)"
while [ $(date +%s) -lt $SLOT ]; do sleep 5; done; sleep 20; row "the time of the job has passed" "still $(h $SV status)"
MACKEY=$(m sh -c 'cat $HOME/.local/share/bots-unlock/vault.key')
{ echo "raw disk of the locked server, deleted blocks included"
printf '%s\n' "$LOGIN" "$SECRET" "$LOGLINE" "$TEMPFILE" "$VARTMP" "$MACKEY" "$REC" "${REC//-/}" "bots-unlock" > $O/words
h sync; docker run --rm -i -v sw-vt-raw:/raw:ro sw-vt-host python3 -c '
import sys
names=["login","secret","log line","temporary file","file in /var/tmp","key of the mac","recovery key as shown","recovery key plain","control word that must be there"]
words=[w.encode() for w in sys.stdin.read().split("\n") if w]; n=[0]*len(words); keep=b""; size=0; m=max(map(len,words))
with open("/raw/disk.img","rb") as f:
  while True:
    b=f.read(1<<24)
    if not b: break
    size+=len(b); d=keep+b
    for i,w in enumerate(words): n[i]+=d.count(w)-keep.count(w)
    keep=d[-(m-1):]
print("bytes read",size)
for a,b in zip(names,n): print(f"{a:34}| {b} hits")' < $O/words; } | tee $O/marker-search.txt
START=$(date +%s); m $MU unlock > $O/unlock.txt 2>&1; row "one pass of the job on the mac" "exit $?, server $(h $SV status), $(( $(date +%s)-START )) s, nothing typed"
wait_for 240 healthy; row "container healthy after" "$(( $(date +%s)-START )) s"
wait_for 150 test "$(runs)" != 0; for i in $(seq 40); do [ "$(runs)" -ge 1 ] 2>/dev/null && break; sleep 5; done
sleep 120; row "runs of the missed job two minutes later" "$(runs)"
m $MU unlock > $O/unlock2.txt 2>&1; row "a second pass on an open vault" "exit $?, $(wc -c < $O/unlock2.txt) signs of output"
row "log of the mac" "$(m sh -c 'cat $HOME/.local/share/bots-unlock/unlock.log' | tr '\n' ';')"
row "calls for notifications, launchd, keychain" "$(m sh -c 'cat /calls.log 2>/dev/null' | tr '\n' ';')"
for i in 1 2; do reboot; a=$(h $SV status); m $MU unlock >/dev/null 2>&1; wait_for 240 healthy; row "restart $i of two more" "$a, then $(h $SV status), $(healthy && echo healthy || echo NOT healthy), runs $(runs)"; done
reboot; row "restart with the job of the mac stopped" "$(sleep 30; h $SV status)"
m $MU unlock >/dev/null 2>&1; h $SV remove-mac-key > $O/remove.txt 2>&1; row "take the key of the mac away" "exit $? $(tail -1 $O/remove.txt)"
reboot; m $MU unlock > $O/removed.txt 2>&1; row "pass of the mac after that" "exit $?, server $(h $SV status), $(tail -1 $O/removed.txt)"
printf '%s' "$MACKEY" | h $SV unlock > $O/oldkey.txt 2>&1; row "the removed key given by hand" "exit $? $(tail -1 $O/oldkey.txt)"
printf '%s\n' "$REC" | h $SV unlock > $O/rec.txt 2>&1; row "the recovery key" "exit $?, server $(h $SV status)"
row "login in the vault" "$(h grep -cF "$LOGIN" /srv/bots-vault/home/.codex/auth.json) hit"
h $SV lock > $O/lock.txt 2>&1; row "lock by hand" "exit $? $(h $SV status)"
