#!/bin/bash
# Runs only the break out case with both settings open and watches the hidden process from outside the lock.
# usage: run-hidden.sh <checkout that holds the Linux capture lock>
set -uo pipefail
cd "$(dirname "$0")"; src=$1
trap 'docker rm -f sw-blade-hidden >/dev/null 2>&1' EXIT
docker run -d --name sw-blade-hidden --init --user node --cap-drop ALL --security-opt no-new-privileges \
  --security-opt "seccomp=$PWD/seccomp-chroot.json" --security-opt systempaths=unconfined --memory 2g --shm-size 1g \
  -e HOME=/home/node -v "$src:/src:ro" -v "$PWD/watch-hidden.py:/watch-hidden.py:ro" sw-blade-arm64:local sleep infinity >/dev/null || exit 1
docker exec sw-blade-hidden bash -c 'set -e; w=/home/node/work; mkdir -p $w; tar --exclude=node_modules --exclude=.git -C /src/.skilled/skills -cf - . | tar -xf - -C $w
for p in system-skilled-bots/runtime system-deep-loop/runtime; do (cd $w/$p && npm ci --no-audit --no-fund >/dev/null 2>&1) & done; wait
cd $w/system-skilled-bots/runtime
sed -i "s/args.push(.--hostname., .factory-capture., /args.push(/" factory/capture-lock-linux.ts; ! grep -q "push(.--hostname" factory/capture-lock-linux.ts
# Names the process that the number of the test points at, right before the test judges it.
sed -i "s|^      expect(isRunning(pid)).toBe(false);|      if (IS_LINUX) console.log(\"JUDGED number\", pid, \"is\", existsSync(\`/proc/\${pid}/cmdline\`) ? readFileSync(\`/proc/\${pid}/cmdline\`, \"utf8\").split(\"\\\\0\").join(\" \") : \"nobody\", /pid:\\\\d+ hostpid:\\\\d+/.exec(text)?.[0]);\n&|" tests/factory-capture.vitest.ts
grep -n "JUDGED" tests/factory-capture.vitest.ts
for i in 1 2 3; do echo "--- run $i"; python3 /watch-hidden.py npx vitest run tests/factory-capture.vitest.ts -t "break out" || true; done' 2>&1 | sed 's/\x1b\[[0-9;]*m//g' > hidden.txt
grep -E "^---|WATCH|JUDGED|Tests |Error" hidden.txt
