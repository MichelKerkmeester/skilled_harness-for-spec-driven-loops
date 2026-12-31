#!/usr/bin/env bash
# land-sandbox.sh: proves that the shipped call filter lets a sandbox start and stays narrow.
# usage: land-sandbox.sh [filter.json], run from the project root
# The file check comes first, because a filter that allows everything would pass the run as well.
set -euo pipefail
filter=${1:-.skilled/skills/system-skilled-bots/docker/seccomp.json}
image=sw-land-sandbox

# The reference is Docker's own default, moby/profiles commit 8c7b0d245fcc, Apache-2.0.
reference=$(cd "$(dirname "$0")" && pwd)/docker-default-seccomp.json
node - "$filter" "$reference" <<'NODE'
const [filter, reference] = process.argv.slice(2).map((file) => JSON.parse(require('node:fs').readFileSync(file, 'utf8')));
const faults = [];
const refuses = /^SCMP_ACT_(ERRNO|KILL|KILL_PROCESS|KILL_THREAD)$/;
// A sandbox makes its own user, mount and process space with these. Everything else stays as Docker has it.
const sandboxCalls = new Set(['clone', 'clone3', 'unshare', 'setns', 'mount', 'umount', 'umount2', 'pivot_root', 'chroot']);
// A rule that asks for a capability never applies here, since the container drops them all.
const applies = (rule) => (rule.includes?.caps ?? []).length === 0;
const condition = ({ args, includes, excludes }) => JSON.stringify([
  (args ?? []).map(({ index, value, valueTwo, op }) => [index, value, valueTwo ?? 0, op]),
  [...(includes?.arches ?? [])].sort(), includes?.minKernel ?? '', [...(excludes?.caps ?? [])].sort(), [...(excludes?.arches ?? [])].sort(),
]);
const names = (rule) => rule.names ?? [rule.name];
const known = new Set(reference.syscalls.filter((rule) => rule.action === 'SCMP_ACT_ALLOW' && applies(rule))
  .flatMap((rule) => names(rule).map((name) => `${name} ${condition(rule)}`)));
if (!refuses.test(filter.defaultAction)) faults.push(`the default action is ${filter.defaultAction}`);
for (const rule of filter.syscalls ?? []) {
  if (refuses.test(rule.action)) continue;
  if (rule.action !== 'SCMP_ACT_ALLOW') { faults.push(`${names(rule).join(', ')} has the action ${rule.action}`); continue; }
  if (!applies(rule)) continue;
  for (const name of names(rule)) {
    if (!sandboxCalls.has(name) && !known.has(`${name} ${condition(rule)}`)) faults.push(`the filter lets ${name} through and Docker's default does not`);
  }
}
if (faults.length > 0) { console.error(faults.join('\n')); process.exit(1); }
NODE

docker build -q -t "$image" - >/dev/null <<'DOCKER'
FROM debian:bookworm-slim
RUN apt-get update -q && apt-get install -y -q --no-install-recommends bubblewrap && useradd -m bot
USER bot
DOCKER
trap 'docker image rm "$image" >/dev/null 2>&1 || true' EXIT

docker run --rm --cap-drop ALL --security-opt no-new-privileges --security-opt "seccomp=$filter" "$image" \
  bwrap --unshare-user --unshare-pid --unshare-net --ro-bind / / --dev /dev -- /bin/sh -c '
    if (: > /home/bot/outside) 2>/dev/null; then echo "the sandbox let a write through"; exit 1; fi
    echo "sandbox: started, uid $(id -u)"'
