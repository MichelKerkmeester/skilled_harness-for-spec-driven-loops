set -u
apt-get update -qq >/dev/null 2>&1; apt-get install -y -qq cryptsetup-bin e2fsprogs >/dev/null 2>&1; cryptsetup --version
cd /tmp; N=sw-unlock-trial; M=/tmp/vault; trap 'umount $M 2>/dev/null; cryptsetup close $N 2>/dev/null' EXIT
truncate -s 128M v.img; mkdir -p $M; chmod 000 $M
printf 'key-of-the-mac-0123456789' > k1; printf 'recovery-words-of-the-owner' > k2; printf wrong > k3
say(){ printf '%-34s| exit %s | %s\n' "$1" "$2" "$3"; }
cryptsetup luksFormat -q --type luks2 --key-file k1 v.img; say "make the locked file" $? ""
cryptsetup luksAddKey -q --key-file k1 v.img k2; say "add the recovery key" $? ""
s=$(date +%s%N); cryptsetup open --key-file - v.img $N < k1; r=$?; say "open with key on stdin" $r "$(( ($(date +%s%N)-s)/1000000 )) ms"
mkfs.ext4 -q /dev/mapper/$N; mount /dev/mapper/$N $M; mkdir -p $M/state $M/home; echo SECRET-MARKER-4711 > $M/home/auth.json; sync
umount $M; cryptsetup close $N; say "lock again" $? ""
say "marker in the locked file" 0 "$(grep -c SECRET-MARKER-4711 v.img) hits"
say "folder state while locked" 0 "$([ -e $M/state ] && echo there || echo missing)"
cryptsetup open --key-file - v.img $N < k3 2>/dev/null; say "open with a wrong key" $? ""
cryptsetup open --key-file - v.img $N < k2; r=$?; mount /dev/mapper/$N $M; say "open with the recovery key" $r "$(cat $M/home/auth.json)"; umount $M; cryptsetup close $N
cryptsetup luksRemoveKey -q v.img k1; say "take the key of the mac away" $? ""
cryptsetup open --key-file - v.img $N < k1 2>/dev/null; say "open with the removed key" $? ""
