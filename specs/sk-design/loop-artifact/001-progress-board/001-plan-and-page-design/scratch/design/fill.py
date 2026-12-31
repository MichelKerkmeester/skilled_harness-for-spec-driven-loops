import json,pathlib,sys
"""Fills a template with a sample: fill.py <template> <sample.json> <out.html> [view]"""
t,s,o=map(pathlib.Path,sys.argv[1:4]);v=sys.argv[4] if len(sys.argv)>4 else 'overview'
h=t.read_text();assert h.count('/*DATA*/')==1 and h.count('/*VIEW*/')==1
o.write_text(h.replace('/*DATA*/',json.dumps(json.loads(s.read_text())).replace('<','\\u003c')).replace('/*VIEW*/',v))
