#!/usr/bin/env bash
set -u
fail() { printf 'TRIAL FAIL: %s\n' "$1"; exit 1; }

arch=$(uname -m)
case "$arch" in
    aarch64) platform_pkg=cli-linux-arm64-gnu; native_name=agent-browser-linux-arm64; want_sha=1d3443581d2c1e6d8e25841235c8c32c22e4a6beb14be83df0400f4148e100a0 ;;
    x86_64) platform_pkg=cli-linux-x64-gnu; native_name=agent-browser-linux-x64; want_sha=1ef2edd9df1c5522ccc9b2d68ce3469e17815205025ca41929aee6291a74f7a6 ;;
    *) fail "unexpected arch $arch" ;;
esac
printf '%s  %s\n' "a53242fcac9709ea795726da14d622a2dcdd11a7aa7c82749ce16511ce430526" /tmp/npm/agent-browser-0.45.1.tgz | sha256sum -c - || fail "main checksum"
printf '%s  %s\n' "$want_sha" "/tmp/npm/${platform_pkg}-0.45.1.tgz" | sha256sum -c - || fail "platform checksum"
mkdir -p /tmp/abtest/platform
tar -xzf /tmp/npm/agent-browser-0.45.1.tgz -C /tmp/abtest --strip-components=1 || fail "main extract"
tar -xzf "/tmp/npm/${platform_pkg}-0.45.1.tgz" -C /tmp/abtest/platform --strip-components=1 || fail "platform extract"
install -m 0755 "/tmp/abtest/platform/bin/agent-browser" "/tmp/abtest/bin/${native_name}" || fail "native install"
rm -rf /tmp/abtest/platform
ln -s "/tmp/abtest/bin/${native_name}" /tmp/abtest/agent-browser || fail "link"
export PATH="/tmp/abtest:$PATH"
ver=$(agent-browser --version 2>&1) || fail "version run: $ver"
printf 'version-output: %s\n' "$ver"
case "$ver" in *0.45.1*) ;; *) fail "version output without 0.45.1" ;; esac

cmp -s /opt/bots/chromium-policy.json /etc/chromium/policies/managed/bots.json || fail "policy files differ"
printf 'policy-cmp: ok\n'
printf 'net-dev-interfaces: '
awk -F: 'NR > 2 { n=$1; gsub(/[[:space:]]/, "", n); printf "%s ", n }' /proc/self/net/dev
printf '\n'

export AGENT_BROWSER_EXECUTABLE_PATH=/opt/bots/start-chromium.sh
open_out=$(timeout 90 agent-browser open about:blank 2>&1) || fail "open about:blank: $open_out"
printf 'open-output: %s\n' "$open_out"
if ps aux | grep "[c]hromium" | grep -q -- "--no-sandbox"; then fail "a chromium process carries --no-sandbox"; fi
printf 'no-sandbox-flag: absent\n'
sandbox_on=0
for pid in $(pgrep chromium || true); do
    filters=$(grep Seccomp_filters "/proc/$pid/status" 2>/dev/null | cut -f2 || true)
    nspid=$(grep NSpid "/proc/$pid/status" 2>/dev/null || true)
    printf 'chromium pid %s Seccomp_filters=%s %s\n' "$pid" "$filters" "$nspid"
    case "$filters" in ''|0) ;; *) sandbox_on=1 ;; esac
done
[ "$sandbox_on" = "1" ] || fail "no chromium process shows an active sandbox filter"
printf 'sandbox-filter: on\n'

file_out=$(timeout 90 agent-browser open file:///etc/hosts 2>&1)
file_status=$?
printf 'file-open-status: %s\n' "$file_status"
printf 'file-open-output: %s\n' "$file_out"
[ "$file_status" != "0" ] || fail "file URL opened"
case "$file_out" in *ERR_BLOCKED_BY_ADMINISTRATOR*) ;; *) fail "file refusal lacks the policy reason" ;; esac
printf 'file-refused: policy\n'

timeout 30 agent-browser close 2>&1 || true
sleep 2
if pgrep chromium >/dev/null 2>&1; then fail "chromium still runs after close"; fi
printf 'close: chromium gone\n'
printf 'TRIAL OK\n'
