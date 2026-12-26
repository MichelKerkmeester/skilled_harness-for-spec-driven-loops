#!/bin/bash
set -u
printf 'uid=%s\n' "$(id -u)"
printf 'bwrap: '; command -v bwrap || true
printf 'chromium: '; command -v chromium || true
printf 'node: '; node --version || true
printf 'policy installed:\n'; ls -l /etc/chromium/policies/managed/bots.json || true; cat /etc/chromium/policies/managed/bots.json || true
printf 'opt start: '; ls -l /opt/bots/start-chromium.sh || true
printf 'opt policy:\n'; cat /opt/bots/chromium-policy.json || true

mkdir -p /tmp/agent-test
cd /tmp/agent-test || exit 1
if [ ! -x node_modules/.bin/agent-browser ]; then
  npm init -y >/dev/null 2>&1 || true
  npm install --no-audit --no-fund agent-browser@0.45.1 || exit 1
fi
export SKILLED_BOTS_BROWSER_AGENT_BROWSER=/tmp/agent-test/node_modules/.bin/agent-browser
printf 'agent: '; "$SKILLED_BOTS_BROWSER_AGENT_BROWSER" --version || true

mkdir -p /tmp/rt
(cd /work/.skilled/skills/system-skilled-bots/runtime && tar --exclude=node_modules -cf - .) | (cd /tmp/rt && tar -xf -) || exit 1
cd /tmp/rt || exit 1
npm install --no-audit --no-fund || exit 1
printf 'runtime ready: '; ls tests/browser.vitest.ts browser/forward.mjs lib/browser.ts
export SKILLED_BOTS_BROWSER_LIVE=1
export SKILLED_BOTS_BROWSER_SHIPPED_START_SCRIPT=/opt/bots/start-chromium.sh
export SKILLED_BOTS_BROWSER_SHIPPED_POLICY=/opt/bots/chromium-policy.json
npx vitest run tests/browser.vitest.ts
code=$?
printf 'vitest exit=%s\n' "$code"
exit "$code"
