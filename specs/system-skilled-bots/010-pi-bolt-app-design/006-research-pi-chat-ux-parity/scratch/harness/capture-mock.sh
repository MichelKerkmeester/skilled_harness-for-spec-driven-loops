. /private/tmp/claude-501/s/289729554013/scratchpad/pi-ref/tm.sh
R=/private/tmp/claude-501/s/289729554013/scratchpad/mockcap; SOCK=mockcap
BIN=/private/tmp/claude-501/s/289729554013/scratchpad/mock-target/debug/examples/pi_chat
go() { tm kill-server 2>/dev/null; sleep .15; up mockcap $1 $2 "$BIN $3"; sleep .6; }
k() { for x in "$@"; do tm send-keys -t s "$x"; sleep .12; done; }
t() { tm send-keys -t s -l "$1"; sleep .2; }
one() { go $2 $3 "$4 --still"; shift 0; n=$1; shift 4; [ $# -gt 0 ] && k "$@"; sleep .2; snap $n; }
CW=120; CH=40
if [ -n "$1" ]; then eval "$1"; tm kill-server 2>/dev/null; exit; fi
one mock-120-01-empty $CW $CH empty
one mock-120-02-work $CW $CH work
one mock-120-03-rest $CW $CH rest
one mock-120-04-rest-open $CW $CH rest C-o
one mock-120-05-rest-thoughts-folded $CW $CH "rest --variant b"
one mock-120-06-edit $CW $CH edit
one mock-120-07-command $CW $CH command
one mock-120-08-command-open $CW $CH command C-o
one mock-120-09-steer $CW $CH steer
one mock-120-10-failed $CW $CH failed
one mock-120-11-slash $CW $CH slash; 
go $CW $CH "slash --still"; t re; snap mock-120-12-slash-filter
go $CW $CH "ask --still"; snap mock-120-20-ask-single
k n; t "Also for gift cards."; snap mock-120-21-ask-note; k Enter Enter; snap mock-120-22-ask-multi
k Space Down Space; snap mock-120-23-ask-multi-checked
k Down Down Down Enter; k Down; snap mock-120-24-ask-preview
k Enter; snap mock-120-25-ask-review; k Enter; snap mock-120-26-ask-sent
go $CW $CH "ask --still"; k C-]; snap mock-120-27-ask-folded
one mock-120-30-ask-one $CW $CH ask-one
one mock-120-31-ask-one-confirm-a $CW $CH ask-one Enter
one mock-120-32-ask-one-confirm-b $CW $CH "ask-one --variant b" Enter
one mock-120-33-ask-one-sent $CW $CH ask-one Enter Enter
one mock-120-40-approve $CW $CH approve
one mock-120-41-approve-confirm $CW $CH approve Enter
one mock-120-50-bots-a $CW $CH bots
one mock-120-51-bots-b $CW $CH "bots --variant b"
one mock-120-52-other-asks $CW $CH other-asks
one mock-120-53-other-asks-opened $CW $CH other-asks M-n
one mock-120-13-failed-open $CW $CH failed C-o
one mock-120-42-approve-deny $CW $CH approve Down
for s in rest work edit command ask-one approve slash failed bots empty; do one mock-80-$s 80 24 $s; done
go 80 24 "ask --still"; snap mock-80-ask; k Enter Down Down Space Down Down Enter Down; snap mock-80-ask-preview; k Enter; snap mock-80-ask-review
one mock-80-approve-confirm 80 24 approve Enter
tm kill-server 2>/dev/null
