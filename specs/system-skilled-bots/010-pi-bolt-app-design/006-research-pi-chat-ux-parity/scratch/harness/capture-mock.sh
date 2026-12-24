# Takes every mock picture. Usage: capture-mock.sh <output folder> [group 1 to 4]. Without a group all four run at once,
# each on its own tmux server, so that no group can touch the screen of another.
A=/private/tmp/claude-501/s/289729554013/scratchpad
. "$A/pi-ref/tm.sh"
if [ -z "$2" ]; then mkdir -p "$1/out"; for g in 1 2 3 4; do bash "$0" "$1" $g & done; wait; exit; fi
R=$1; SOCK=mockcap$2; BIN=$A/mock-target/debug/examples/pi_chat; CW=120; CH=40
go() { tm kill-server 2>/dev/null; sleep .2; up $SOCK $1 $2 "$BIN $3"; sleep .8; }
k() { for x in "$@"; do tm send-keys -t s "$x"; sleep .15; done; }
t() { tm send-keys -t s -l "$1"; sleep .25; }
one() { n=$1; go $2 $3 "$4 --still"; shift 4; [ $# -gt 0 ] && k "$@"; sleep .3; snap $n; }
case $2 in
1)
one mock-120-01-empty $CW $CH empty
one mock-120-02-work $CW $CH work
one mock-120-03-rest $CW $CH rest
one mock-120-04-rest-open $CW $CH rest C-o
one mock-120-05-rest-thoughts-folded $CW $CH "rest --variant b"
one mock-120-06-edit $CW $CH edit
one mock-120-07-command $CW $CH command
one mock-120-07b-command-tail $CW $CH "command --variant b"
one mock-120-08-command-open $CW $CH command C-o
one mock-120-09-steer $CW $CH steer
one mock-120-10-failed $CW $CH failed
one mock-120-13-failed-open $CW $CH failed C-o
;;
2)
one mock-120-11-slash $CW $CH slash
go $CW $CH "slash --still"; t re; snap mock-120-12-slash-filter
one mock-120-14-multiline $CW $CH multiline
go $CW $CH "empty --still"; t "Check the receipt mail."; k M-Enter; t "Then the tax line."; k C-j; t "Keep gift cards as they are."; snap mock-120-15-multiline-typed
go $CW $CH "ask --still"; snap mock-120-20-ask-single
k n; t "Also for gift cards."; snap mock-120-21-ask-note; k Enter; sleep .5; k Enter; snap mock-120-22-ask-multi
k Space Down Space; snap mock-120-23-ask-multi-checked
k Down Down Down; sleep .5; k Enter Down; snap mock-120-24-ask-preview
sleep .5; k Enter; snap mock-120-25-ask-review; sleep .5; k Enter; snap mock-120-26-ask-sent
go $CW $CH "ask --still"; k C-]; snap mock-120-27-ask-folded
one mock-120-30-ask-one $CW $CH ask-one
one mock-120-31-ask-one-confirm-a $CW $CH ask-one Enter
one mock-120-32-ask-one-confirm-b $CW $CH "ask-one --variant b" Enter
go $CW $CH "ask-one --still"; k Enter; sleep .5; k Enter; snap mock-120-33-ask-one-sent
go $CW $CH "ask-one --still"; tm send-keys -t s 1 Enter; sleep .3; snap mock-120-34-ask-one-burst
go $CW $CH "ask-one --still"; k 1; sleep .5; k n; t "Also gift cards."; k Enter; snap mock-120-35-ask-one-note
;;
3)
one mock-120-40-approve $CW $CH approve
one mock-120-40b-approve-two-enters $CW $CH approve Enter Enter
one mock-120-41-approve-confirm $CW $CH approve Down Enter
one mock-120-42-approve-deny $CW $CH approve Up
go $CW $CH "approve --still"; k 3; t "Keep the December builds."; sleep .5; k Enter; snap mock-120-43-approve-deny-typed
go $CW $CH "approve --still"; k Down Enter; sleep .5; k Enter; snap mock-120-44-approve-sent
go $CW $CH "approve --still"; tm send-keys -t s 1 Enter; sleep .3; snap mock-120-45-approve-burst
one mock-120-50-bots-a $CW $CH bots
one mock-120-51-bots-b $CW $CH "bots --variant b"
one mock-120-51b-bots-b-chat $CW $CH "bots --variant b" Escape
go $CW $CH "bots --variant b --still"; k Escape; t "Check taxes"; snap mock-120-51c-bots-b-typing
one mock-120-51d-bots-b-switched $CW $CH "bots --variant b" Enter
one mock-120-51e-bots-b-reopen $CW $CH "bots --variant b" Escape M-s
one mock-120-52-other-asks $CW $CH other-asks
one mock-120-53-other-asks-opened $CW $CH other-asks M-n
one mock-120-54-bots-key $CW $CH other-asks M-s
;;
4)
for s in rest work edit command ask-one approve slash failed bots empty multiline; do one mock-80-$s 80 24 $s; done
one mock-80-command-tail 80 24 "command --variant b"
one mock-80-bots-b 80 24 "bots --variant b"
one mock-80-approve-confirm 80 24 approve Down Enter
go 80 24 "ask --still"; snap mock-80-ask; k Enter; snap mock-80-ask-multi; k Down Down Space Down Down; sleep .5; k Enter Down; snap mock-80-ask-preview; sleep .5; k Enter; snap mock-80-ask-review
;;
esac
tm kill-server 2>/dev/null
