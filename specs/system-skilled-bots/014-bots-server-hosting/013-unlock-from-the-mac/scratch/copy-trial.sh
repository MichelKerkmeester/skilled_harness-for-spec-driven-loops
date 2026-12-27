# Runs on the Mac, everything in throwaway containers: a private network with its own control server,
# a "mac", a "server" and a started copy of the disk of that server at another address.
set -u
P=sw-copy; NET=$P-net; W=$(mktemp -d)
clean(){ docker rm -f $P-hs $P-mac $P-server $P-copy >/dev/null 2>&1; docker rmi $P-disk $P-disk:copy $P-disk:mac >/dev/null 2>&1; docker network rm $NET >/dev/null 2>&1; rm -rf "$W"; }
trap clean EXIT; clean; mkdir -p "$W"
docker network create --subnet 172.31.77.0/24 $NET >/dev/null
cat > "$W/config.yaml" <<C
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
docker run -d --name $P-hs --network $NET --ip 172.31.77.2 --tmpfs /var/lib/headscale --tmpfs /var/run/headscale -v "$W:/etc/headscale:ro" headscale/headscale:latest serve >/dev/null
sleep 4
docker exec $P-hs headscale users create trial >/dev/null 2>&1
KEY=$(docker exec $P-hs headscale preauthkeys create --user 1 --reusable --expiration 1h 2>/dev/null | tail -1)
[ -n "$KEY" ] || { docker logs $P-hs 2>&1 | tail -5; exit 1; }
node(){ docker run -d --name $1 --hostname $3 --network $NET --ip $2 --entrypoint sh $4 -c 'mkdir -p /ts /run/sshd; [ -x /usr/sbin/sshd ] && /usr/sbin/sshd; exec tailscaled --tun=userspace-networking --statedir=/ts --socket=/tmp/ts.sock' >/dev/null; }
ts(){ c=$1; shift; docker exec $c tailscale --socket=/tmp/ts.sock "$@"; }
IMG=tailscale/tailscale:latest
docker run --name $P-server --entrypoint sh $IMG -c 'apk add -q openssh; ssh-keygen -A; adduser -D unlock; passwd -u unlock 2>/dev/null; mkdir -p /home/unlock/.ssh; echo 0123456789abcdef0123456789abcdef > /etc/machine-id' >/dev/null 2>&1
docker run --name $P-mac --entrypoint sh $IMG -c 'apk add -q openssh-client jq; ssh-keygen -q -t ed25519 -N "" -f /root/k' >/dev/null 2>&1
docker cp $P-mac:/root/k.pub "$W/k.pub" >/dev/null 2>&1; { printf 'restrict,command="echo KEY-RECEIVED with $(wc -c) bytes; echo machine-id $(cat /etc/machine-id)" '; cat "$W/k.pub"; } > "$W/ak"
docker cp "$W/ak" $P-server:/home/unlock/.ssh/authorized_keys >/dev/null 2>&1
docker commit $P-server $P-disk >/dev/null; docker rm $P-server >/dev/null; docker commit $P-mac $P-disk:mac >/dev/null; docker rm $P-mac >/dev/null
node $P-server 172.31.77.10 bots $P-disk; node $P-mac 172.31.77.5 mac $P-disk:mac; sleep 2
docker exec $P-server sh -c 'chown -R unlock /home/unlock/.ssh; chmod 700 /home/unlock/.ssh; chmod 600 /home/unlock/.ssh/authorized_keys'
ts $P-server up --login-server http://172.31.77.2:8080 --authkey "$KEY" --timeout 30s; ts $P-mac up --login-server http://172.31.77.2:8080 --authkey "$KEY" --timeout 30s
IP=$(ts $P-server ip -4); docker exec $P-server cat /etc/ssh/ssh_host_ed25519_key.pub > "$W/hk"
docker exec $P-mac sh -c "echo '$IP $(cut -d' ' -f1,2 "$W/hk")' > /root/known"
look(){ echo; echo "== $1"
  ts $P-mac ping --until-direct --c 8 --timeout 3s $IP 2>&1 | tail -2
  ts $P-mac status --json | docker exec -i $P-mac jq -r --arg ip "$IP" '.Peer[]|select(.TailscaleIPs|index($ip))|"tailscale reports: online=\(.Online) direct address=\(.CurAddr) relay=\(.Relay)"'
  printf 0123456789abcdef | docker exec -i $P-mac timeout 20 ssh -F /dev/null -i /root/k -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=/root/known -o ConnectTimeout=10 -o "ProxyCommand=tailscale --socket=/tmp/ts.sock nc %h %p" unlock@$IP unlock 2>&1; echo "ssh exit $?"; }
echo "the server has the private address $IP and stands at 172.31.77.10"
look "the real server"
# A copy of the disk while the server runs, as a weekly backup would take it.
docker commit $P-server $P-disk:copy >/dev/null
docker stop -t 3 $P-server >/dev/null
node $P-copy 172.31.77.20 bots $P-disk:copy; sleep 12
look "the server is off, a started copy of its disk stands at 172.31.77.20"
docker start $P-server >/dev/null; sleep 12
look "both are on"
docker stop -t 3 $P-copy >/dev/null; docker restart -t 3 $P-server >/dev/null; sleep 12
look "only the real server again, after a restart"
