cd $HOME; export npm_config_prefix=$HOME/n PATH=$HOME/n/bin:$PATH AGENT_BROWSER_EXECUTABLE_PATH=$HOME/chrome-safe
printf '#!/bin/bash\na=(); for x in "$@"; do [ "$x" = --no-sandbox ] || a+=("$x"); done; exec /usr/bin/chromium "${a[@]}"\n' > $HOME/chrome-safe; chmod +x $HOME/chrome-safe

npm i -g agent-browser@0.45.1 --no-audit --no-fund >/dev/null 2>&1; agent-browser --version
mkdir -p site; echo '<title>T</title><p>Twelve open orders</p><button onclick="localStorage.n=(+localStorage.n||0)+1;o.textContent=`count `+localStorage.n">Count</button><p id=o>none</p>' > site/index.html; echo planted > planted.txt
python3 -m http.server 8080 --directory site >/dev/null 2>&1 & python3 -m http.server 9090 --directory $HOME >/dev/null 2>&1 & sleep 1
u=http://127.0.0.1:8080/
a() { local n=$1; shift; o=$(timeout 40 agent-browser "$@" 2>&1); echo "$n | exit $? | $(echo "$o" | tr '\n' ' ' | cut -c1-230)"; }
flags() { for p in $(pgrep chromium); do grep -qz -- --type= /proc/$p/cmdline || { echo "$1 sandbox flags: $(tr '\0' '\n' </proc/$p/cmdline | grep -E '^--(no-sandbox|disable-setuid|disable-seccomp|disable-namespace|remote-debugging)' | tr '\n' ' ')"; break; }; done; }
a open open $u --profile $HOME/prof; flags open; for p in $(pgrep -f -- --type=renderer | head -2); do echo "renderer $(grep NSpid /proc/$p/status | tr '\t' ' ') $(grep Seccomp_filters /proc/$p/status | tr '\t' ' ')"; done; a read get text p; a click find role button click --name Count; a value get text '#o'; a picture screenshot $HOME/x.png; a close close
a restart open $u --profile $HOME/prof; a state eval 'localStorage.n'; a file open file://$HOME/planted.txt; a close close
a limited-open --session s2 --allowed-domains 127.0.0.1 open $u; flags limited; a limited-file --session s2 open file://$HOME/planted.txt; a limited-other --session s2 open http://localhost:9090/planted.txt; a close --session s2 close
