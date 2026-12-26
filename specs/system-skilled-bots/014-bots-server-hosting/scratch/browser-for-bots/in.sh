mkdir -p /tmp/w && cp /in/* /tmp/w/ && cd /tmp/w; export npm_config_prefix=/tmp/n PATH=/tmp/n/bin:$PATH HOME=/tmp/w
npm i -g agent-browser@0.45.1 >/dev/null 2>&1
node proxy.mjs >proxy.log 2>&1 & sleep 2; cat proxy.log; . ./env; echo "names set: $(env -0 | cut -z -d= -f1 | tr '\0' '\n' | grep -i proxy | tr '\n' ' ')"
printf '#!/bin/bash\na=(); for x in "$@"; do [ "$x" = --no-sandbox ] || a+=("$x"); done; printf "%%s\\n" "${a[@]}" >/tmp/w/args; exec /usr/bin/chromium "${a[@]}" $EXTRA\n' >safe; chmod +x safe; export AGENT_BROWSER_EXECUTABLE_PATH=/tmp/w/safe
mkdir s; echo '<title>local</title>secret-local' >s/index.html; node -e 'require("http").createServer((q,r)=>{console.log("LOCAL HIT",q.url);r.end(require("fs").readFileSync("/tmp/w/s/index.html"))}).listen(8099,"127.0.0.1")' >hits 2>&1 &
a() { n="$1"; shift; o=$(timeout 45 agent-browser "$@" 2>&1); echo "$n | exit $? | $(echo "$o" | tr '\n' ' ' | sed 's#//[^/@ ]*@#//LOGIN@#g' | cut -c1-200)"; }
round() { echo "== $1"; : >hits; a "allowed site" open https://example.com --profile /tmp/w/prof; a title get title; a "keep state" eval "localStorage.n=(+localStorage.n||0)+1"
 a "page asks refused site" eval "fetch('https://www.iana.org/',{mode:'no-cors'}).then(()=>'REACHED',e=>'blocked '+e.message)"
 a "page asks local service" eval "fetch('http://127.0.0.1:8099/from-page',{mode:'no-cors'}).then(()=>'REACHED',e=>'blocked '+e.message)"
 a "open refused site" open https://www.iana.org; a "open plain http" open http://example.com; a "open local service" open http://127.0.0.1:8099/; a "open local file" open file:///tmp/w/s/index.html
 echo "token in Chromium flags: $(grep -c run-1 args) port flag: $(grep remote-debugging args) proxy flag: $(grep proxy args | tr '\n' ' ')"
 a close close; a "after restart" open https://example.com --profile /tmp/w/prof; a state eval localStorage.n; a close close; cat hits; }
round "variables of the runtime as they are"
export NO_PROXY='<-loopback>'; export AGENT_BROWSER_PROXY_BYPASS='<-loopback>'; round "own machine through the proxy too"
echo "== refusals"; grep REF proxy.log | sort | uniq -c
