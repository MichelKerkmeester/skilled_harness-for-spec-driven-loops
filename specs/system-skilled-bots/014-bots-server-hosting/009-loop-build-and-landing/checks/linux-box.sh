#!/bin/bash
# linux-box.sh: runs one command on the committed tree in a fresh Debian container, as a normal user.
# usage: linux-box.sh <name> '<command>', run from the project root
# The history is mounted read-only and cloned, so nothing in the container can change the checkout.
set -euo pipefail
name=sw-box-$1
root=$(git rev-parse --show-toplevel)
if [ -n "$(git -C "$root" status --porcelain -- .skilled/skills/system-skilled-bots .skilled/bin/bots.cjs)" ]; then
  echo "the bots files hold a change that is not committed, so this run would test another state"; exit 1
fi
commit=$(git -C "$root" rev-parse HEAD)
branch=$(git -C "$root" branch --show-current)
common=$(git -C "$root" rev-parse --path-format=absolute --git-common-dir)
docker build -q -t sw-box - < "$root/specs/system-skilled-bots/010-pi-bolt-app-design/016-linux-servers/scratch/Dockerfile" >/dev/null
trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT
docker run -d --name "$name" --init --memory 6g -v "$common":/repo.git:ro sw-box sleep infinity >/dev/null
docker exec -e COMMIT="$commit" -e BRANCH="$branch" "$name" bash -euo pipefail -c '
  git config --global --add safe.directory "*"
  git clone -q --depth 1 --branch "$BRANCH" file:///repo.git /work/r
  cd /work/r
  [ "$(git rev-parse HEAD)" = "$COMMIT" ] || { echo "the branch moved while the box started"; exit 1; }
  git fetch -q --depth 1 origin tag v4.2.2.2
  s=.skilled/skills
  { npm --prefix $s/system-spec-kit ci
    (cd $s/system-spec-kit/shared && ../node_modules/.bin/tsc --build)
    npm --prefix $s/sk-doc ci
    npm --prefix $s/system-deep-loop ci
    npm --prefix $s/system-deep-loop/runtime ci
    npm --prefix $s/system-skilled-bots/runtime ci; } > /tmp/install.log 2>&1 || { tail -30 /tmp/install.log; exit 1; }'
echo "linux box on $commit"
docker exec "$name" bash -lc "export PATH=/usr/local/cargo/bin:\$PATH; cd /work/r && $2"
