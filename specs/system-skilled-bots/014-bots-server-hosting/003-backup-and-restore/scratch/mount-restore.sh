# Restore into a state root that is itself a Docker volume, as compose.yaml mounts it.
# Runs in the bots image as its own user. /code holds a checkout with its dependencies.
set -u
echo "user $(id -un), $(date -u +%FT%TZ)"
W=$(mktemp -d); STUB=/code/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor; K='local%2Fbots-playbook'
echo "state root:"; ls -ld /srv/bots/state; grep ' /srv/bots/state ' /proc/self/mountinfo | cut -c1-120
mkdir -p $W/checkout/bots/pb $W/acct $W/src $W/skilled/.skilled/skills/.state; cd $W
git init -q checkout; git init -q skilled; printf '.skilled/skills/.state/*/*\n' > skilled/.gitignore
printf '{"identity": "local/bots-playbook"}\n' > checkout/bots/config.json
printf -- '---\nid: pb\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nTidy.\n' > checkout/bots/pb/BOT.md
git -C checkout add -A; git -C checkout -c user.email=t@example.invalid -c user.name=t commit -qm world
b() { r=$1; shift; HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$r PATH=$STUB:$PATH node /code/.skilled/bin/bots.cjs "$@" --repo $W/checkout --skilled-tree $W/skilled; echo "exit=$?"; }
age-keygen -o key 2>pub; PUB=$(grep -o 'age1[0-9a-z]*' pub | head -1)
b $W/src host role standby
mkdir -p src/$K/conversations src/$K/requests/inbox
echo '{"role":"human","text":"hello"}' > src/$K/conversations/pb.jsonl; echo '{"id":"req-1"}' > src/$K/requests/inbox/req-1.json
b $W/src host backup $W/b.age --recipient $PUB
b /srv/bots/state host role standby
mkdir -p /srv/bots/state/index; echo old > /srv/bots/state/index/status.sqlite
b /srv/bots/state host restore $W/b.age --private-key $W/key
b /srv/bots/state host status
echo "state root after the restore:"; ls -lA /srv/bots/state; ls /srv/bots/state/$K/requests/quarantine; cat /srv/bots/state/$K/conversations/pb.jsonl
echo "a second restore must refuse:"; b /srv/bots/state host restore $W/b.age --private-key $W/key
