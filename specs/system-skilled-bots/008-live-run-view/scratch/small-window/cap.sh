#!/bin/bash
# cap.sh NAME WORLD COLSxROWS "key key ..." [scenario] [extra flags]   keys: tmux names; "~N" waits N s; "=text" types literal; "@CxR" resizes
W=/private/tmp/claude-501/s/690702236049/scratchpad/ui-review
OUT=${REVIEW_OUT:-$W/caps}; SOCK=${REVIEW_SOCK:-bots-ux-review}; mkdir -p "$OUT"
N=$1 WO=$2 SZ=$3 K=$4 SC=${5:-fresh-expiry} FL=$6
C=${SZ%x*} R=${SZ#*x}; S=$(echo "s-$N-$SZ" | tr '.' '_'); T="/opt/homebrew/bin/tmux -L $SOCK -f $W/tmux.conf"
$T new-session -d -s "$S" -x $C -y $R "env -i HOME=$W/state PATH=$(dirname $(which node)):/usr/bin:/bin TERM=xterm-256color COLORTERM=truecolor LANG=en_US.UTF-8 BOTS_NO_MOTION=1 REVIEW_WORLD=$WO REVIEW_SCENARIO=$SC REVIEW_LOG=$REVIEW_LOG SKILLED_BOTS_STATE_ROOT=$W/state $W/target/release/bots-ui --repo $W/repo --skilled-tree $W/tree $FL; sleep 20"
$T resize-window -t "$S" -x $C -y $R
for i in $(seq 40); do sleep 0.15; $T capture-pane -p -t "$S" | grep -qE 'Updated|read .*ago|Failed to|No bots|small|resize|Enter' && break; done; sleep 0.8
for k in $K; do case "$k" in "~"*) sleep ${k#\~};; "="*) $T send-keys -t "$S" -l -- "${k#=}"; sleep 0.15;; "@"*) z=${k#@}; $T resize-window -t "$S" -x ${z%x*} -y ${z#*x}; SZ=$z; sleep 0.6;; *) $T send-keys -t "$S" "$k"; sleep 0.35;; esac; done; sleep 0.3
$T capture-pane -e -p -t "$S" > "$OUT/$N-$SZ.ans"; $T capture-pane -p -t "$S" > "$OUT/$N-$SZ.txt"
$T kill-session -t "$S"
