# Shared pieces of the unlock trial. Everything it makes starts with sw-vt.
P=sw-vt; NET=$P-net; T=/private/tmp/claude-501/s/737020553281/scratchpad/trial
K=.skilled/skills/system-skilled-bots
CODE=${CODE:?folder with the checkout to try}
h(){ docker exec -i $P-host "$@"; }
m(){ docker exec -i $P-mac "$@"; }
row(){ printf '%s | %-52s| %s\n' "$(date +%H:%M:%S)" "$1" "$2"; }
clean(){ docker rm -f $P-hs $P-mac $P-host >/dev/null 2>&1; docker run --rm --privileged --entrypoint sh sw-vt-host -c 'dmsetup remove server-vault; for l in $(losetup -a | grep -E "/var/lib/server-vault/|/disk.img" | cut -d: -f1); do losetup -d $l; done' >/dev/null 2>&1; docker volume rm $P-raw >/dev/null 2>&1; docker network rm $NET >/dev/null 2>&1; }
base(){
  clean; docker network create --subnet 172.31.78.0/24 $NET >/dev/null; mkdir -p $T/hs
  sed 's/172.31.77/172.31.78/' > $T/hs/config.yaml <<C
server_url: http://172.31.77.2:8080
listen_addr: 0.0.0.0:8080
noise: {private_key_path: /var/lib/headscale/noise.key}
prefixes: {v4: 100.64.0.0/10, v6: "fd7a:115c:a1e0::/48", allocation: sequential}
derp:
  server: {enabled: false}
  urls: ["https://controlplane.tailscale.com/derpmap/default"]
database: {type: sqlite, sqlite: {path: /var/lib/headscale/db.sqlite}}
dns: {magic_dns: false, override_local_dns: false, base_domain: trial.invalid}
C
  docker run -d --name $P-hs --network $NET --ip 172.31.78.2 --tmpfs /var/lib/headscale --tmpfs /var/run/headscale -v "$T/hs:/etc/headscale:ro" headscale/headscale:latest serve >/dev/null
  docker volume create $P-raw >/dev/null
  docker run -d --name $P-host --hostname bots --privileged --cgroupns private --network $NET --ip 172.31.78.10 -v $P-raw:/raw -v "$CODE:/repo:ro" --memory 5g --entrypoint bash sw-vt-host /entry.sh >/dev/null
  docker run -d --name $P-mac --hostname mac --network $NET --ip 172.31.78.5 --cap-add NET_ADMIN --device /dev/net/tun -v "$CODE:/repo:ro" --entrypoint sh sw-vt-mac -c 'mkdir -p /ts /run/tailscale; exec tailscaled --statedir=/ts' >/dev/null
  sleep 8
  docker exec $P-hs headscale users create trial >/dev/null 2>&1
  AK=$(docker exec $P-hs headscale preauthkeys create --user 1 --reusable --expiration 5h 2>/dev/null | tail -1)
  h tailscale --socket=/run/ts.sock up --login-server http://172.31.78.2:8080 --authkey "$AK" --accept-dns=false --timeout 60s
  m tailscale up --login-server http://172.31.78.2:8080 --authkey "$AK" --accept-dns=false --timeout 60s
  IP=$(h tailscale --socket=/run/ts.sock ip -4)
}
