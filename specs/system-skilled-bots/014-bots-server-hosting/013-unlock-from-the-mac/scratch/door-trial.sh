# Runs inside a throwaway ubuntu:24.04 container. One narrow key and one plain key as the control.
set -u
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq >/dev/null 2>&1; apt-get install -y -qq openssh-server openssh-client sudo netcat-openbsd >/dev/null 2>&1
ssh -V 2>&1
useradd --system --create-home --home-dir /var/lib/unlock --shell /bin/sh unlock
useradd --create-home --shell /bin/sh control
cat > /usr/local/sbin/vault-stand-in <<'V'
#!/bin/sh
case "$*" in
  status) echo locked ;;
  unlock) n=$(wc -c); echo "unlocked with $n bytes from standard input as $(id -un)" ;;
  *) echo refused >&2; exit 64 ;;
esac
V
cat > /usr/local/sbin/unlock-door <<'D'
#!/bin/sh
case "${SSH_ORIGINAL_COMMAND-}" in
  status) exec sudo -n /usr/local/sbin/vault-stand-in status ;;
  unlock) exec sudo -n /usr/local/sbin/vault-stand-in unlock ;;
  *) echo "refused: this key knows only status and unlock" >&2; exit 64 ;;
esac
D
chmod 755 /usr/local/sbin/*
V=/usr/local/sbin/vault-stand-in
echo "unlock ALL=(root) NOPASSWD: $V status, $V unlock" > /etc/sudoers.d/unlock; chmod 440 /etc/sudoers.d/unlock; visudo -cq || echo BAD-SUDOERS
cd /root; ssh-keygen -q -t ed25519 -N '' -f narrow; ssh-keygen -q -t ed25519 -N '' -f plain
mkdir -p /var/lib/unlock/.ssh /home/control/.ssh
echo "restrict,command=\"/usr/local/sbin/unlock-door\" $(cat narrow.pub)" > /var/lib/unlock/.ssh/authorized_keys
cp plain.pub /home/control/.ssh/authorized_keys
# Root owns the narrow file and the home around it, so the user behind it cannot widen its own key.
chown -R root:root /var/lib/unlock; chmod 755 /var/lib/unlock /var/lib/unlock/.ssh; chmod 644 /var/lib/unlock/.ssh/authorized_keys
chown -R control /home/control/.ssh; chmod 700 /home/control/.ssh; chmod 600 /home/control/.ssh/authorized_keys
usermod -p '*' unlock; usermod -p '*' control
mkdir -p /run/sshd; /usr/sbin/sshd; sleep 1
ssh-keyscan -t ed25519 127.0.0.1 2>/dev/null > known
O="-F /dev/null -o UserKnownHostsFile=/root/known -o StrictHostKeyChecking=yes -o BatchMode=yes -o IdentitiesOnly=yes -o ConnectTimeout=5"
echo hello > file.txt
row(){ printf '%-34s| %-7s| exit %-3s | %s\n' "$1" "$2" "$3" "$(printf %s "$4" | tr -d '\r' | tr '\n' ' ' | cut -c1-110)"; }
try(){ # label, then the arguments with KEY and HOST as marks
  l=$1; shift
  for w in narrow plain; do u=unlock; [ $w = plain ] && u=control
    c=$(printf '%s' "$*" | sed "s#KEY#/root/$w#g; s#HOST#$u@127.0.0.1#g")
    o=$(timeout 8 sh -c "$c" </dev/null 2>&1); row "$l" $w $? "$o"; done; }
o=$(ssh $O -i narrow unlock@127.0.0.1 status 2>&1); row "status" narrow $? "$o"
o=$(printf 0123456789abcdef | ssh $O -i narrow unlock@127.0.0.1 unlock 2>&1); row "unlock" narrow $? "$o"
try "a shell" "ssh $O -i KEY HOST 'echo got-a-shell; id -un' "
try "a login without a command" "echo 'echo got-a-shell' | ssh $O -i KEY HOST"
try "a terminal" "ssh -tt $O -i KEY HOST 'tty; echo got-a-shell'"
try "a command behind unlock" "ssh $O -i KEY HOST 'status; echo got-a-shell'"
try "a copy to the server" "scp $O -i KEY /root/file.txt HOST:/tmp/copied-new"
try "a copy with the old protocol" "scp -O $O -i KEY /root/file.txt HOST:/tmp/copied-old"
try "a copy from the server" "scp $O -i KEY HOST:/etc/hostname /tmp/fetched"
try "sftp" "echo ls / | sftp -b - $O -i KEY HOST"
try "a forward to a port there" "ssh $O -i KEY -W 127.0.0.1:22 HOST"
try "a forward back to here" "timeout 3 ssh $O -o ExitOnForwardFailure=yes -i KEY -N -R 9555:127.0.0.1:22 HOST"
echo "exit 124 in the last row means the forward stood until the trial ended it"
row "sudo of the user behind the key" narrow "$(su unlock -c 'sudo -n id' >/dev/null 2>&1; echo $?)" "$(su unlock -c 'sudo -n id' 2>&1)"
row "that user widens its own key" narrow "$(su unlock -c 'echo x >> /var/lib/unlock/.ssh/authorized_keys' >/dev/null 2>&1; echo $?)" "$(su unlock -c 'echo x >> /var/lib/unlock/.ssh/authorized_keys' 2>&1)"
row "that user replaces the folder" narrow "$(su unlock -c 'mv /var/lib/unlock/.ssh /var/lib/unlock/old' >/dev/null 2>&1; echo $?)" "home belongs to $(stat -c %U /var/lib/unlock)"
