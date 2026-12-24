# usage: source; T <socket>; helpers around a private tmux server
R=/private/tmp/claude-501/s/289729554013/scratchpad/pi-ref
H=/Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/specs/system-skilled-bots/005-bots-refinement-research/012-tui-style-trials/scratch/harness
tm() { tmux -L "$SOCK" -f /dev/null "$@"; }
up() { SOCK=$1; tm new-session -d -s s -x $2 -y $3 "$4"; tm set -g status off; tm set -g default-terminal tmux-256color; tm set -ga terminal-features ',*:RGB'; tm set -g remain-on-exit on; tm set -g escape-time 0; }
waitfor() { i=0; while [ $i -lt ${2:-60} ]; do tm capture-pane -p -t s | grep -qF -- "$1" && return 0; sleep 0.2; i=$((i+1)); done; echo "never showed: $1"; return 1; }
snap() { tm capture-pane -e -N -p -t s > $R/out/$1.ans; { tm capture-pane -p -t s; echo "cursor $(tm display -p -t s '#{cursor_x} #{cursor_y} #{cursor_flag}')"; } > $R/out/$1.txt; /usr/bin/python3 $H/render_wide.py $R/out/$1.ans $R/out/$1.png; }
