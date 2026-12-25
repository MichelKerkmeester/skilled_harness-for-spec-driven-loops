# capture.sh: the states the six repairs changed, at 120x40 and 80x24.
# Run with: zsh capture.sh
#
# The program under test is BIN, by default the newest build in the live folder; override it
# with BIN=/path/to/bots-ui zsh capture.sh. The stand-in of the whole screen check is copied over the
# live tree's bots.cjs before the run, and the old file is moved back when the script exits
# whatever way it exits, so the live tree never keeps invented data. The tmux socket is pi824
# and only the session this script starts is ever stopped. Do not run it while another capture
# is running: both would hold the same socket and the same live tree.
. /Volumes/ExternalSSD/worktrees/skilled/824-pi-chat-build/.skilled/skills/.state/pi-chat-build/cap.sh
BIN=${BIN:-/Volumes/ExternalSSD/builds/skilled-bots-tui/target-main/debug/bots-ui}
OUT=/Volumes/ExternalSSD/worktrees/skilled/824-pi-chat-build/specs/system-skilled-bots/010-pi-bolt-app-design/015-six-picture-findings/pictures
HERE=${0:A:h}/../../013-whole-screen-check/scratch/harness
LIVE=$L/tree/.skilled/bin/bots.cjs
BAK=$LIVE.capture-backup
mkdir -p "$OUT"

# A backup left behind means a past run did not put the old file back. Refuse rather than
# overwrite the only copy of it.
if [ -e "$BAK" ]; then
  print -u2 "capture: $BAK exists; move it back over $LIVE before running again"
  exit 1
fi
if [ ! -f "$LIVE" ]; then
  print -u2 "capture: the live tree has no bots.cjs at $LIVE"
  exit 1
fi
cp "$LIVE" "$BAK" || exit 1
if ! cp "$HERE/bots-stand-in.cjs" "$LIVE"; then
  mv "$BAK" "$LIVE"
  print -u2 "capture: could not copy the stand-in into the live tree"
  exit 1
fi
restore() { mv "$BAK" "$LIVE"; }
trap restore EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP

pick() { key M-s; sleep .8; i=0; while [ $i -lt 6 ] && ! show | grep -q '❯.*shop-helper'; do key Up; sleep .3; i=$((i+1)); done; key Enter; sleep 2; }
shot() { snap "cap-$1"; cp "$L/out/cap-$1.png" "$OUT/$1.png"; cp "$L/out/cap-$1.txt" "$OUT/$1.txt"; }

for z in "120 40" "80 24"; do set -- ${=z}; c=$1x$2
  # The button Enter presses, while the words of a no are typed.
  start x approve $1 $2; pick; sleep 1; key -l 3; sleep .8; key -l 'keep the newest one'; sleep .8; shot $c-words
  key C-u; sleep .3; key Escape; sleep .5; key M-s; sleep .8; shot $c-bots-list
  # The marker of a cut page, the calls of an opened group and a folded single command.
  start x group $1 $2; pick; sleep 1; shot $c-group
  key C-o; sleep .8; shot $c-group-open
  start x failed $1 $2; pick; sleep 1; shot $c-command-folded
  # The words a line of an edit changed.
  start x edit $1 $2; pick; sleep 1; shot $c-diff
  start x rest $1 $2; pick; sleep .5; key Enter; sleep .4; key -l '/'; sleep .8; shot $c-slash
done
tm kill-session -t s
