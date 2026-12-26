mkdir -p /tmp/w && cd /tmp/w; export npm_config_prefix=/tmp/n PATH=/tmp/n/bin:$PATH HOME=/tmp/w
npm i -g agent-browser@0.45.1 >/dev/null 2>&1; echo secret-local >f.txt
printf '#!/bin/bash\na=(); for x in "$@"; do [ "$x" = --no-sandbox ] || a+=("$x"); done; exec /usr/bin/chromium "${a[@]}"\n' >safe; chmod +x safe; export AGENT_BROWSER_EXECUTABLE_PATH=/tmp/w/safe
for u in https://example.com file:///tmp/w/f.txt chrome://version; do timeout 45 agent-browser open $u 2>&1 | tr '\n' ' '; echo "| text: $(agent-browser get text body 2>&1 | tr '\n' ' ' | cut -c1-120)"; done; agent-browser close
