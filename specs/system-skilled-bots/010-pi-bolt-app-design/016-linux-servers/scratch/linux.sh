#!/bin/zsh
# linux.sh: keeps one Linux container with a fresh clone of this branch and runs a command in it.
# usage: linux.sh up | sync | run '<command>' | down
# The repository is mounted read-only, so nothing in the container can change it. sync takes the
# branch as committed and lays the uncommitted change over it.
W=${0:A:h}; W=${W%/specs/*}; N=bots-linux; I=bots-linux-test
G=$(git -C "$W" rev-parse --path-format=absolute --git-common-dir); BR=$(git -C "$W" branch --show-current)
case $1 in
  up) docker build -q -t $I "${0:A:h}" && docker run -d --name $N --init --memory 4g -v "$G":/repo.git:ro -v bots-linux-target:/target $I sleep infinity ;;
  sync)
    docker exec $N bash -c "git config --global --add safe.directory '*'; [ -d /work/r/.git ] || git clone -q --depth 1 --branch $BR file:///repo.git /work/r; cd /work/r && git fetch -q --depth 1 origin $BR && git reset -q --hard FETCH_HEAD && git clean -fdq" || exit 1
    git -C "$W" add -AN . 2>/dev/null; git -C "$W" diff --binary HEAD | docker exec -i $N bash -c 'cat > /tmp/change; cd /work/r && if [ -s /tmp/change ]; then git apply --whitespace=nowarn /tmp/change; fi'; docker exec $N bash -c 'cd /work/r && git log -1 --format=%h && git status --short | wc -l' ;;
  run) docker exec $N bash -lc "export PATH=/usr/local/cargo/bin:\$PATH; cd /work/r && $2" ;;
  down) docker rm -f $N ;;
esac
