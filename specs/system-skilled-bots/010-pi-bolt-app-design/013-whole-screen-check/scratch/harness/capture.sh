# capture.sh: whole screens of the conversation page, every state at 120x40 and 80x24.
# Run with: zsh capture.sh
#
# The program under test is BIN, by default the newest build in the live folder; override it
# with BIN=/path/to/bots-ui zsh capture.sh. The stand-in beside this script is copied over the
# live tree's bots.cjs before the run, and the old file is moved back when the script exits
# whatever way it exits, so the live tree never keeps invented data. The tmux socket is pi824
# and only the session this script starts is ever stopped. Do not run it while another capture
# is running: both would hold the same socket and the same live tree.
. /Volumes/ExternalSSD/worktrees/skilled/824-pi-chat-build/.skilled/skills/.state/pi-chat-build/cap.sh
BIN=${BIN:-$L/bots-ui-013}
OUT=/Volumes/ExternalSSD/worktrees/skilled/824-pi-chat-build/specs/system-skilled-bots/010-pi-bolt-app-design/013-whole-screen-check/pictures
HERE=${0:A:h}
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

for z in "120 40" "80 24"; do set -- ${=z}; c=$1
  # Input states on the rest scene: a draft, a second line in it, the slash list and its
  # filter, then a conversation with no messages yet.
  start x rest $1 $2; pick
  key Enter; sleep .4; key -l 'half a draft'; sleep .4; shot $c-g1-typing
  key C-j; key -l 'second line'; sleep .3; shot $c-g1-multiline
  key C-u; sleep .3; key -l '/'; sleep .8; shot $c-g1-slash
  key -l 're'; sleep .5; shot $c-g1-slash-filter; key Escape; sleep .5
  start x empty $1 $2; pick; shot $c-g1-empty

  # The sleep before each Enter matters: the app reads an Enter right behind fast letters as a
  # line of a paste.
  # The run at work: thinking live, a row of tools in one finished run, a command with the
  # output it has so far, and a second line queued behind a send still out. The queued scene
  # holds the send open for twenty seconds, which leaves the queue window long enough to shoot.
  start x think $1 $2; pick; shot $c-g2-thinking
  start x group $1 $2; pick; sleep 1; shot $c-g2-grouped
  # Ctrl+O opens the group into its calls.
  key C-o; sleep .8; shot $c-g2-grouped-open
  start x command $1 $2; pick; shot $c-g2-command
  start x queued $1 $2; pick; key Enter; sleep .4; key -l 'first line'; sleep .6; key Enter; sleep .8; key -l 'second line'; sleep .6; key Enter; sleep .8; shot $c-g2-queued; key M-Up; sleep .5

  # The finished turn: the whole turn read back, its output opened, a run that failed, the
  # diff of an edit. The sleeps let the read of a finished run's steps land before the shot.
  start x rest $1 $2; pick; sleep 1; shot $c-g3-done
  # Ctrl+O opens the output of the finished commands on the page, and folds it again.
  key C-o; sleep .8; shot $c-g3-expanded; key C-o; sleep .5
  start x failed $1 $2; pick; sleep 1; shot $c-g3-failed
  start x edit $1 $2; pick; sleep 1; shot $c-g3-diff

  # Questions: the card alone, a choice moved, own words typed, the answer on the short send
  # line, the answer sent, the card folded away, the approval's command between its rules.
  # Enter on the card sends only once the send line has stood a moment, so the sleeps before
  # its Enters matter.
  start x ask $1 $2; pick; sleep 1; shot $c-g4-single
  # The arrow only moves the highlight; the Enter behind it opens the short send line.
  key Down; sleep .4; shot $c-g4-choice
  key Enter; sleep .8; shot $c-g4-sendline; key Escape; sleep .4
  key -l 'my own words'; sleep 1; shot $c-g4-words
  key Enter; sleep .8; shot $c-g4-words-sendline
  key Enter; sleep 4; shot $c-g4-sent
  start x ask $1 $2; pick; sleep 1; key C-]; sleep .6; shot $c-g4-folded
  start x approve $1 $2; pick; sleep 1; shot $c-g4-preview
  # A permission through its steps: a highlight, the send line of a standing yes, the page after
  # it was sent with that yes live, and the words that go with a no.
  key Down; sleep .4; shot $c-g5-approve-highlight
  key -l 2; sleep 1; shot $c-g5-approve-sendline
  key Enter; sleep 4; shot $c-g5-approve-standing
  start x approve $1 $2; pick; sleep 1; key -l 1; sleep 1; key Enter; sleep 4; shot $c-g5-approve-sent
  start x approve $1 $2; pick; sleep 1; key -l 3; sleep .8; key -l 'keep the newest one'; sleep .8; shot $c-g5-approve-deny
  key Enter; sleep 1; shot $c-g5-approve-deny-sendline

  # The longest input the stand-in holds: the question with six options first, then the page
  # behind it once the card is put off, with the long thought, output and diff read back.
  start x long $1 $2; pick; sleep 1; shot $c-g4-long
  key Escape; sleep 1.5; shot $c-g3-long

  # Approvals and the other bots: the approval card, the bots list, another bot's page, the
  # cue for a question waiting on a bot whose page is not shown, a masked command, and a
  # question whose wait has run out.
  start x approve $1 $2; pick; sleep 1; shot $c-g5-approve
  key M-s; sleep .8; shot $c-g5-switch; key Escape; sleep .5
  key M-j; sleep 1.5; shot $c-g5-switch-page; key M-k; sleep 1.5
  start x attention $1 $2; pick; sleep 1; shot $c-g5-attention
  start x masked $1 $2; pick; sleep 1; shot $c-g5-masked
  start x expired $1 $2; pick; sleep 1; shot $c-g5-expired
done
tm kill-session -t s
