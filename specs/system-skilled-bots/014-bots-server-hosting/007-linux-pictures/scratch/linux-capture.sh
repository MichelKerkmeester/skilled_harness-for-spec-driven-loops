#!/bin/sh
# Run the capture suites in a Linux container with the lock and the browser
# installed. No case may skip there. The container is removed at the end.
set -u

SCRATCH_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT_DIR=$(CDPATH= cd -- "$SCRATCH_DIR/../../../../.." && pwd)
RUNTIME="$ROOT_DIR/.skilled/skills/system-skilled-bots/runtime"
if [ ! -d "$RUNTIME" ]
then
  echo "the runtime folder is not at $RUNTIME" >&2
  exit 2
fi

IMAGE="sw-pictures-capture:local"
CONTAINER="sw-pictures-capture"

cleanup() {
  docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
}
trap cleanup EXIT INT TERM

docker build -t "$IMAGE" - <<'DOCKERFILE'
FROM node:22-bookworm
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends bubblewrap chromium fonts-liberation fonts-dejavu-core git procps util-linux && rm -rf /var/lib/apt/lists/*
DOCKERFILE
build_exit=$?
if [ "$build_exit" -ne 0 ]
then
  echo "the image build failed with exit $build_exit" >&2
  exit "$build_exit"
fi

cleanup
# Privileged stands here for this test container only. The hardened settings in lock-trial.md did not start the lock.
docker run -d --name "$CONTAINER" --init --privileged --memory 2g --shm-size 2g -v "$ROOT_DIR:/src:ro" "$IMAGE" sleep infinity
run_exit=$?
if [ "$run_exit" -ne 0 ]
then
  echo "the container did not start" >&2
  exit "$run_exit"
fi

# The tree beside the runtime holds imports the capture reaches across, so the whole skills tree goes in.
# The modules of the host are left out and installed again for Linux inside.
docker exec "$CONTAINER" bash -lc 'mkdir -p /work/skills && tar --exclude=node_modules --exclude=.git -C /src/.skilled/skills -cf - . | tar -xf - -C /work/skills'
copy_exit=$?
if [ "$copy_exit" -ne 0 ]
then
  echo "the copy into the container failed with exit $copy_exit" >&2
  exit "$copy_exit"
fi

# The runtime reaches across into the deep loop runtime, whose modules stand on their own packages.
for PACKAGE_DIR in system-skilled-bots/runtime system-deep-loop/runtime
do
  docker exec -w "/work/skills/$PACKAGE_DIR" "$CONTAINER" npm ci --no-audit --no-fund
  ci_exit=$?
  if [ "$ci_exit" -ne 0 ]
  then
    echo "npm ci in $PACKAGE_DIR failed with exit $ci_exit" >&2
    exit "$ci_exit"
  fi
done

docker exec "$CONTAINER" chown -R node:node /work
chown_exit=$?
if [ "$chown_exit" -ne 0 ]
then
  echo "the ownership step failed with exit $chown_exit" >&2
  exit "$chown_exit"
fi

LOG_FILE=$(mktemp "${TMPDIR:-/tmp}/sw-pictures-capture.XXXXXX")
docker exec "$CONTAINER" su node -c 'export HOME=/home/node; cd /work/skills/system-skilled-bots/runtime && npx vitest run tests/factory-capture.vitest.ts tests/factory-host-check.vitest.ts --reporter=verbose' >"$LOG_FILE" 2>&1
test_exit=$?
cat "$LOG_FILE"

if [ "$test_exit" -ne 0 ]
then
  rm -f "$LOG_FILE"
  echo "vitest failed with exit $test_exit" >&2
  exit "$test_exit"
fi
if grep -E "[1-9][0-9]* skipped" "$LOG_FILE" >/dev/null 2>&1
then
  rm -f "$LOG_FILE"
  echo "a case skipped in the Linux container" >&2
  exit 3
fi
rm -f "$LOG_FILE"
echo "the capture suites passed in the Linux container with no skipped case"
