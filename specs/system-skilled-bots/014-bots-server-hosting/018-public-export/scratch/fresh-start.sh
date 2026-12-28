#!/bin/bash
# fresh-start.sh: proves an exported tree on a Linux computer that never saw it.
# usage: fresh-start.sh <exported tree>, on a Mac or Linux with Docker
# The container holds what the front page asks for: git, npm, Node 22 and Rust 1.92. Nothing of Skilled is mounted.
# The one AI tool is the stand-in codex of the bots tests, so no login and no model is used.
# Its call filter and hidden /proc paths are off so that bubblewrap can start. That is a setting of this test box only.
set -euo pipefail
tree=$(cd "$1" && pwd)
here=$(cd "$(dirname "$0")" && pwd)
name=sw-fresh-$$
docker build -q -t sw-box - < "$here/../../../010-pi-bolt-app-design/016-linux-servers/scratch/Dockerfile" >/dev/null
trap 'docker rm -f "$name" >/dev/null 2>&1 || true; docker volume rm -f "$name-tmp" >/dev/null 2>&1 || true' EXIT
docker volume create "$name-tmp" >/dev/null
docker run -d --name "$name" --init --memory 6g --shm-size 1g \
  --security-opt seccomp=unconfined --security-opt systempaths=unconfined \
  -v "$name-tmp":/var/tmp sw-box sleep infinity >/dev/null
docker exec -u root "$name" chmod 1777 /var/tmp
# The time stamps of the Mac do not matter, git only needs the content and the modes.
COPYFILE_DISABLE=1 tar -C "$tree" -cf - . | docker exec -i "$name" bash -c 'mkdir -p /work/src && tar -C /work/src -xf - 2>/dev/null'
docker exec -i "$name" bash -s <<'BOX'
set -uo pipefail
export PATH=/usr/local/cargo/bin:$PATH LANG=C.UTF-8
unset CARGO_TARGET_DIR
# One compiler per core of a large Mac needs more memory than this box has.
export CARGO_BUILD_JOBS=4
S=.skilled/skills
B=$S/system-skilled-bots/backend
A=$S/system-skilled-bots/app
failed=0
row() { # row <title> <command>: runs it, prints one line and the tail of a failed run
  local title=$1 log=/tmp/step.log start=$SECONDS; shift
  if bash -c "$1" >"$log" 2>&1; then echo "passed | $title | $((SECONDS - start)) s"
  else echo "FAILED | $title | $((SECONDS - start)) s"; grep -aE '^ *(.\[[0-9;]*m)* *FAIL ' "$log" | sort -u | sed 's/^/    /'; tail -40 "$log" | sed 's/^/    /'; failed=1; fi
}
detail() { tail -"${1:-3}" /tmp/step.log | sed 's/^/    /'; }

cd /work/src && git init -q && git add -A && git commit -qm "first commit" || exit 1
echo "tree: $(git ls-files | wc -l) files, $(sed -n 2p SOURCE-COMMIT 2>/dev/null || true)"
git clone -q /work/src /work/skilled-bots && cd /work/skilled-bots
echo "node $(node --version), npm $(npm --version), $(cargo --version), $(git --version)"
row "check of the setup before anything is installed" 'node .skilled/bin/bots.cjs setup --check | tee /dev/stderr | grep -q "^deps missing"'
row "install of the engine packages" "npm --prefix $S/system-deep-loop/runtime ci"
row "install of the bots packages" "npm --prefix $B ci"
row "type check" "npm --prefix $B run typecheck"
row "help names no factory" 'node .skilled/bin/bots.cjs help all >/tmp/help && test -s /tmp/help && ! grep -qi factory /tmp/help'

# A project of a reader, with the folder linked in as the front page says.
mkdir -p /work/project && cd /work/project && git init -q
ln -s /work/skilled-bots/.skilled .skilled && echo .skilled >> .git/info/exclude
bot() { # bot <id> <isolation> [<extra line>...]
  local id=$1 iso=$2; shift 2; mkdir -p "bots/$id"
  { echo '---'; echo "id: $id"; echo 'trigger: {kind: manual}'; echo 'runtime: {kind: cli-codex}'
    echo 'budget: {maxIterations: 1, timeoutSeconds: 60}'; echo "isolation: $iso"; echo 'delivery: local-only'
    for line in "$@"; do echo "$line"; done
    echo 'version: 1.0.0.0'; echo '---'; echo 'Say hello.'; } > "bots/$id/BOT.md"
}
bot plain shared; bot tree worktree
bot goal shared 'spec_folder: specs/demo/001-tidy'
bot spec shared 'spec_folder: specs/demo/002-check' 'spec_validate: true'
mkdir -p specs/demo/001-tidy specs/demo/002-check bots
printf '# Goal: tidy\n\n## DURABLE DIRECTIVE\n\n**Objective:** Keep it tidy.\n' > specs/demo/001-tidy/goal.md
echo '# Tidy' > specs/demo/001-tidy/spec.md; echo '# Check' > specs/demo/002-check/spec.md
echo '{"identity": "demo/project", "defaultIsolation": "shared"}' > bots/config.json
git add -A && git commit -qm "a project with bots"
export XDG_STATE_HOME=/var/tmp/state
export PATH=/work/skilled-bots/$B/tests/fixtures/stub-executor:$PATH
bots='node .skilled/bin/bots.cjs'
row "a stub bot in the checkout" "$bots run plain | tee /dev/stderr | grep -q ' completed'"; detail 1
row "a worktree bot before the setup is refused by name" "! $bots run tree >/tmp/o 2>&1; cat /tmp/o; grep -q worktree-base-unconfigured /tmp/o"; detail 1
cat > /tmp/setup.exp <<'X'
set timeout 120
spawn node .skilled/bin/bots.cjs setup
expect {
  "Type yes to run them: " { send "yes\r"; exp_continue }
  -re {\]: $} { send "\r"; exp_continue }
  eof {}
}
X
bash -c 'expect /tmp/setup.exp' >/tmp/setup.log 2>&1 || true
row "the setup stored the folder for worktrees" 'git config --local --get speckit.worktreeBase'; detail 1
row "a worktree bot after the setup" "$bots run tree | tee /dev/stderr | grep -q ' completed'"; detail 1
row "a bot with the goal of a spec folder" "$bots run goal | tee /dev/stderr | grep -q ' completed'"; detail 1
row "a spec check without Skilled is refused by name" "! $bots run spec >/tmp/o 2>&1; cat /tmp/o; grep -q spec-kit-missing /tmp/o"; detail 1
# After the setup, because the setup rightly stops at a bot that cannot run.
bot stranger shared 'skills: [sk-doc]'
row "a skill of Skilled is refused by name" "! $bots run stranger >/tmp/o 2>&1; cat /tmp/o; grep -q skill-unknown /tmp/o"; detail 1
row "setup of the factory is refused by name" "! $bots setup factory >/tmp/o 2>&1; cat /tmp/o; grep -q factory-not-included /tmp/o"; detail 1

cd /work/skilled-bots
row "terminal app: format, lints and tests" "cargo fmt --check --manifest-path $A/Cargo.toml && cargo clippy --locked --manifest-path $A/Cargo.toml --all-targets -- -D warnings && cargo test --locked --manifest-path $A/Cargo.toml"
row "terminal app: release build" "cargo build --release --locked --manifest-path $A/Cargo.toml && $A/target/release/bots-ui --version"; detail 1
row "the whole backend suite" "env -u XDG_STATE_HOME npm --prefix $B test"
cp /tmp/step.log /tmp/suite.log; grep -E '^ *(Test Files|Tests) ' /tmp/suite.log | sed 's/^/    /'
echo "last lines of the setup"; tail -15 /tmp/setup.log | sed 's/^/    /'
[ "$failed" = 0 ] && echo "RESULT: PASSED" || echo "RESULT: FAILED"
exit $failed
BOX
