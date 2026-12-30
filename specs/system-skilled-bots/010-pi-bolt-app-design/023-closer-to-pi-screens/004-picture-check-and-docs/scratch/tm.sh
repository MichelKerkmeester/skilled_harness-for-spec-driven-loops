# tmux helpers, self-contained: S is the folder this file stands in.
S="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
tm() { tmux -L "$SOCK" -f "$S/tmux.conf" "$@"; }
up() { SOCK=$1; tm new-session -d -s s -x $2 -y $3 "$4"; tm set -g status off; tm set -g default-terminal tmux-256color; tm set -ga terminal-features ',*:RGB'; tm set -g remain-on-exit on; tm set -g escape-time 0; }
waitfor() { i=0; while [ $i -lt ${2:-60} ]; do tm capture-pane -p -t s | grep -qF -- "$1" && return 0; sleep 0.2; i=$((i+1)); done; echo "never showed: $1"; return 1; }
snap() { tm capture-pane -e -N -p -t s > "$OUT/$1.ans"; { tm capture-pane -p -t s; echo "cursor $(tm display -p -t s '#{cursor_x} #{cursor_y} #{cursor_flag}')"; } > "$OUT/$1.txt"; [ -n "${CAP_TEXT_ONLY:-}" ] || python3 "$S/render_wide.py" "$OUT/$1.ans" "$OUT/$1.png"; }
