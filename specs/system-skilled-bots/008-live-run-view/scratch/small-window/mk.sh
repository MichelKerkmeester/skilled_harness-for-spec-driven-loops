python3 page/build.py && python3 - <<'P'
b=open('page/small-width-review.html').read()
sk='<!doctype html><html data-theme="%s"><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:0}[hidden]{display:none!important}</style></head><body>%s</body></html>'
for t in('light','dark'): open(f'page/v-{t}.html','w').write(sk%(t,b))
P
