. /private/tmp/claude-501/s/289729554013/scratchpad/today/cap.sh
openbot() { i=0; while [ $i -lt 4 ]; do tm capture-pane -p -t s | grep -q '× *$\|shop-helper ×' && tm capture-pane -p -t s | grep -q 'Message shop-helper\|Queue\|cart total is wrong\|twice\|PERMISSION\|combine' && return; tm send-keys -t s Tab; sleep .3; tm send-keys -t s Up; tm send-keys -t s Up; sleep .3; tm send-keys -t s Enter; sleep 1.5; i=$((i+1)); done; }
shot() { start x $2 $3 $4; openbot; sleep 1.5; [ -n "$5" ] && { eval "$5"; sleep .8; }; snap $1; echo "== $1"; cat $R/out/$1.txt; }
if [ -n "$1" ]; then eval "$1"; exit; fi
shot today-120-rest rest 120 40; shot today-120-work work 120 40; shot today-120-edit edit 120 40; shot today-120-command command 120 40; shot today-120-ask ask 120 40; shot today-120-approve approve 120 40
shot today-120-think think 120 40; shot today-120-slash rest 120 40 'tm send-keys -t s -l /'
shot today-80-rest rest 80 24; shot today-80-edit edit 80 24; shot today-80-ask ask 80 24
