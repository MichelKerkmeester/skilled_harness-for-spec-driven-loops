#!/bin/sh
# Trial rows for a Ubuntu host where the apparmor kernel feature is on.
# Run from the repository root on that host.
# Banned here by design: privileged mode and an added capability and a switched off filter.
set -u

here="specs/system-skilled-bots/014-bots-server-hosting/005-docker-image/scratch"
final=".skilled/skills/system-skilled-bots/docker/seccomp.json"
base="specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing/checks/docker-default-seccomp.json"
profile_default="$here/seccomp-stage0.json"
bwrap_cmd="bwrap --unshare-user --unshare-pid --unshare-net --ro-bind / / --dev /dev -- /bin/true"

printf '%s\n' "== host =="
uname -a
cat /etc/os-release | head -n 3
command -v aa-status && aa-status || printf '%s\n' "aa-status missing"
cat /sys/module/apparmor/parameters/enabled 2>/dev/null || printf '%s\n' "apparmor enabled flag unreadable"
sysctl kernel.apparmor_restrict_unprivileged_userns 2>/dev/null || printf '%s\n' "userns restrict knob unreadable on this kernel"
docker version --format '{{.Client.Version}} {{.Server.Version}} {{.Server.Os}} {{.Server.Arch}}'

printf '%s\n' "== image =="
if [ -z "$(docker images -q sw-sandbox-debian:trial)" ]
then
  docker build -t sw-sandbox-debian:trial -f "$here/Dockerfile.bwrap-trial" "$here"
fi

printf '%s\n' "== row default docker profile with cap-drop ALL =="
docker run --rm --name sw-sandbox-trial --memory=2g --cap-drop ALL --security-opt no-new-privileges:true sw-sandbox-debian:trial sh -c "$bwrap_cmd"
printf '%s\n' "row exit:$?"

printf '%s\n' "== row kept base profile as a file with cap-drop ALL =="
docker run --rm --name sw-sandbox-trial --memory=2g --cap-drop ALL --security-opt no-new-privileges:true --security-opt "seccomp=$PWD/$profile_default" sw-sandbox-debian:trial sh -c "$bwrap_cmd"
printf '%s\n' "row exit:$?"

printf '%s\n' "== row final profile with cap-drop ALL =="
docker run --rm --name sw-sandbox-trial --memory=2g --cap-drop ALL --security-opt no-new-privileges:true --security-opt "seccomp=$PWD/$final" sw-sandbox-debian:trial sh -c "$bwrap_cmd"
final_exit=$?
printf '%s\n' "row exit:$final_exit"

printf '%s\n' "== row codex sandbox only when the tools image stands ready =="
if [ -n "$(docker images -q sw-sandbox-tools:trial)" ]
then
  docker run --rm --name sw-sandbox-trial --memory=2g --cap-drop ALL --security-opt no-new-privileges:true --security-opt "seccomp=$PWD/$final" sw-sandbox-tools:trial codex sandbox /bin/true
  printf '%s\n' "row exit:$?"
else
  printf '%s\n' "not tried: image sw-sandbox-tools:trial is absent on this host"
fi

printf '%s\n' "base profile kept for reference: $base"
exit "$final_exit"
