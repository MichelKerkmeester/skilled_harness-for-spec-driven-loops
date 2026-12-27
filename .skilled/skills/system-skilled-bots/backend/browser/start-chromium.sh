#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: CHROMIUM START
# ───────────────────────────────────────────────────────────────
# Starts Chromium with its own sandbox on and no window.
# Switches that turn the sandbox off are dropped by name, because the
# caller adds such a switch when it runs inside a container.
# The start ends when the sandbox cannot be proven.
# It also ends when the network holds an interface besides lo.
# That state would let a second browser run outside the closed network.
# Exit codes:
#   0 - the browser starts
#   1 - no usable Chromium was found
#   3 - the sandbox probe failed
#   4 - the network is not limited to lo
#   5 - the policy is missing or differs from the shipped one

set -euo pipefail

fail() {
    printf 'start-chromium: %s\n' "$1" >&2
    exit "$2"
}

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"

# Content matters here and not presence alone.
# A replaced policy file would pass a presence check and reopen file access.
policy_installed="${BOTS_CHROMIUM_POLICY_INSTALLED:-/etc/chromium/policies/managed/bots.json}"
policy_shipped="${BOTS_CHROMIUM_POLICY_SHIPPED:-}"
if [[ -z "$policy_shipped" ]]; then
    if [[ -f "$script_dir/../../docker/chromium-policy.json" ]]; then
        policy_shipped="$script_dir/../../docker/chromium-policy.json"
    else
        policy_shipped="/opt/bots/chromium-policy.json"
    fi
fi
if [[ ! -f "$policy_installed" ]]; then
    fail "policy missing at $policy_installed" 5
fi
if [[ ! -f "$policy_shipped" ]]; then
    fail "shipped policy missing at $policy_shipped" 5
fi
if ! cmp -s "$policy_shipped" "$policy_installed"; then
    fail "policy at $policy_installed differs from the shipped policy" 5
fi

# This list comes from the network space of this process.
# The folder under sys shows the network of whoever mounted it.
# A fresh network space also carries dormant tunnel devices.
# Those names are listed here and pass only while nothing can leave through
# them: no traffic, no route and no IPv6 address. A single IPv4 address on a
# device that is down does not show here. It carries nothing until somebody
# with rights over this network adds a route, and a route fails the start.
net_dev="${BOTS_CHROMIUM_NET_DEV:-/proc/self/net/dev}"
if [[ ! -r "$net_dev" ]]; then
    fail "cannot read $net_dev" 4
fi
net_dir="${BOTS_CHROMIUM_NET_DIR:-/proc/self/net}"
if [[ ! -r "$net_dir/route" ]]; then
    fail "cannot read $net_dir/route" 4
fi
# IPv4 routes name the device first, IPv6 routes and addresses name it last.
# A host without IPv6 has neither of the last two files.
in_use="$(awk 'FNR > 1 { print $1 }' "$net_dir/route")"
for list in ipv6_route if_inet6; do
    if [[ -r "$net_dir/$list" ]]; then
        in_use+=$'\n'"$(awk '{ print $NF }' "$net_dir/$list")"
    fi
done
found_lo=false
while IFS=$'\t' read -r interface_name rx_bytes rx_packets tx_bytes tx_packets; do
    if [[ "$interface_name" == "lo" ]]; then
        found_lo=true
        continue
    fi
    case "$interface_name" in
        tunl0|gre0|gretap0|erspan0|ip_vti0|ip6_vti0|sit0|ip6tnl0|ip6gre0)
            if [[ "$rx_bytes" == "0" && "$rx_packets" == "0" && "$tx_bytes" == "0" && "$tx_packets" == "0" ]] &&
                ! grep -qxF -- "$interface_name" <<<"$in_use"; then
                continue
            fi
            ;;
    esac
    fail "network interface $interface_name is present and only lo may be" 4
done < <(awk 'NR > 2 { sub(/:/, " "); if ($1 != "") printf "%s\t%s\t%s\t%s\t%s\n", $1, $2, $3, $10, $11 }' "$net_dev")
if [[ "$found_lo" != true ]]; then
    fail "lo is missing from $net_dev" 4
fi

# The probe makes a user space and calls chroot in it.
# That is the step the Chromium sandbox needs before it starts.
# A missing program fails the probe and never skips it.
probe_output=""
if [[ -n "${BOTS_CHROMIUM_SANDBOX_PROBE:-}" ]]; then
    if ! probe_output="$("$BOTS_CHROMIUM_SANDBOX_PROBE" 2>&1)"; then
        fail "sandbox probe failed: $probe_output" 3
    fi
else
    # Debian keeps chroot in a folder that the search path of a normal user leaves out.
    unshare_bin="$(command -v unshare || true)"
    chroot_bin="$(PATH="$PATH:/usr/sbin:/sbin" command -v chroot || true)"
    if [[ -z "$unshare_bin" ]]; then
        fail "sandbox probe program unshare not found" 3
    fi
    if [[ -z "$chroot_bin" ]]; then
        fail "sandbox probe program chroot not found" 3
    fi
    if ! probe_output="$("$unshare_bin" -Urmpf "$chroot_bin" / /bin/true 2>&1)"; then
        fail "sandbox probe failed: $probe_output" 3
    fi
fi

browser="${BOTS_CHROMIUM:-}"
if [[ -z "$browser" ]]; then
    browser="$(command -v chromium || true)"
fi
if [[ -z "$browser" ]]; then
    fail "chromium not found on PATH and BOTS_CHROMIUM is not set" 1
fi
case "$browser" in
    */*) ;;
    *) browser="$(command -v "$browser" || true)" ;;
esac
if [[ -z "$browser" || ! -x "$browser" ]]; then
    fail "chromium at ${BOTS_CHROMIUM:-$browser} is not executable" 1
fi

# Chrome takes the last of two equal switches, so the caller's own headless
# switch goes out and ours stands alone. The switches that weaken the sandbox
# or put the page into the main process go out too.
filtered=(--headless=new)
for arg in "$@"; do
    # Chrome reads a switch with one or two dashes and with or without a value.
    name="${arg%%=*}"
    case "$name" in
        --*) name="${name#--}" ;;
        -*) name="${name#-}" ;;
        *) name="" ;;
    esac
    case "$name" in
        headless | headed) ;;
        no-sandbox | disable-setuid-sandbox | disable-namespace-sandbox | \
            disable-seccomp-filter-sandbox | disable-gpu-sandbox | \
            no-zygote | single-process | in-process-gpu) ;;
        *) filtered+=("$arg") ;;
    esac
done

exec "$browser" "${filtered[@]}"
