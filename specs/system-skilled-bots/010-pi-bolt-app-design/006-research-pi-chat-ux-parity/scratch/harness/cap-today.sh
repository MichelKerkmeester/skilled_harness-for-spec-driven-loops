. /private/tmp/claude-501/s/289729554013/scratchpad/pi-ref/tm.sh
T=/private/tmp/claude-501/s/289729554013/scratchpad/today; O=$R; R=$T
N=$(dirname $(readlink -f $(which node)))
start() { # name scene cols rows
  SOCK=today; tm kill-server 2>/dev/null; up today $3 $4 "env -i HOME=$T/home XDG_STATE_HOME=$T/xdg SKILLED_BOTS_STATE_ROOT=$T/state TMPDIR=$T/tmp PATH=$T/fakebin:$N:/usr/bin:/bin TERM=xterm-256color COLORTERM=truecolor LANG=en_US.UTF-8 SCENE=$2 ${BIN:-/private/tmp/claude-501/s/289729554013/scratchpad/mock-target/debug/bots-ui} --repo $T/repo --skilled-tree $T/tree"; waitfor shop-helper; sleep 2; }
