N=/private/tmp/claude-501/s/443620869156/scratchpad; D=$N/w/f1/.skilled/skills/system-skilled-bots/docker; cd $D; . $N/e2e/wall.sh
one() { # name, yaml lines under agents
  p=sw-sab-$1; o=$N/e2e/$p.yaml; printf 'services:\n  bots:\n    image: skilled-bots:check-new\n    entrypoint: ["/usr/bin/tini","--","sleep","infinity"]\n  agents:\n    image: skilled-bots:check-new\n%b' "$2" > $o
  c="docker compose -p $p --env-file versions.env -f compose.yaml -f $o"; $c up -d --no-build >$o.log 2>&1 || { echo "$1: up failed"; tail -3 $o.log; }
  container_id() { $c ps -q "$1"; }; sleep 2; id=$($c ps -q agents); out=$(check_agents_wall "$id" plain 2>&1); rc=$?; echo "$1: check exit $rc ${out:0:170}"; $c down -v >/dev/null 2>&1; }
one good '' &
one state '    volumes:\n      - state:/srv/bots/state\n' &
one elsewhere '    volumes:\n      - state:/mnt/x\n' &
one swaphome '    volumes: !override\n      - home:/home/bots\n      - agents-work:/srv/agents\n' &
one network '    networks: !override\n      - default\n' &
one cap '    cap_add: ["NET_ADMIN"]\n' &
one port '    ports: ["127.0.0.1:18999:80"]\n' &
wait
