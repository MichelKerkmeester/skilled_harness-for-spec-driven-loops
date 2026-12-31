#!/bin/zsh
# check.sh: run in a folder with template.html. Runs all page checks side by side, prints only failures and the result. Pictures land in shots/.
K=${0:A:h}; H=$PWD; mkdir -p pub log walk
python3 - $K <<'P' || exit 1
import json,sys
s=open('template.html').read()
for m in ('/*DATA*/','/*VIEW*/'): assert s.count(m)==1, m+' must stand in the template exactly once'
for n,d in (('m','sample.json'),('m-301','sample-301.json')):
    j=json.dumps(json.load(open(sys.argv[1]+'/'+d)),ensure_ascii=False).replace('<','\\u003c')
    open(f'pub/{n}.html','w').write(s.replace('/*DATA*/',j).replace('/*VIEW*/','overview'))
P
(node $K/shoot.cjs template.html shots >log/shoot 2>&1; echo "exit $?" >>log/shoot) &
(node $K/walk3.cjs $H/pub/m.html walk >log/walk 2>&1; echo "exit $?" >>log/walk) &
(node $K/ring.cjs $H/pub/m.html >log/ring 2>&1; echo "exit $?" >>log/ring) &
(swift $K/ring-webkit.swift $H/pub/m.html >log/webkit 2>&1; grep -q 'tap opens.*ring=false' log/webkit && grep -q 'tap closes.*ring=false' log/webkit && grep -q 'key opens.*ring=true' log/webkit && grep -q 'key closes.*ring=true' log/webkit; echo "exit $?" >>log/webkit) &
wait; bad=0
for f in shoot walk ring webkit; do grep -q '^exit 0$' log/$f || { bad=1; echo "== $f"; grep -v '^ok' log/$f; }; done
[ $bad = 0 ] && echo ALL PASS || echo FAILED; exit $bad
