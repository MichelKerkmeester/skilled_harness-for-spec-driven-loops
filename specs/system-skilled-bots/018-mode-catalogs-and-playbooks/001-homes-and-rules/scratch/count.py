"""Compare every scenario id and feature title of a base commit with the packages of the working tree.

Usage: python3 count.py [--repo <dir>] [--base c28917f6694]
Prints the lost and the double ones. Exit 0 when both counts are 0, else 1.
"""
import argparse, collections, glob, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from homes import HUB, CATALOG, PLAYBOOK, MODES

ap = argparse.ArgumentParser()
ap.add_argument('--repo', default='.')
ap.add_argument('--base', default='c28917f6694')
a = ap.parse_args()


def key(package, text):
    title = re.search(r'^title: *"?(.*?)"? *$', text, re.M).group(1)
    return title.split(' ')[0] if package == PLAYBOOK else title


def git(*args):
    return subprocess.run(['git', '-C', a.repo, *args], check=True, capture_output=True, text=True).stdout


bad = 0
for package in (CATALOG, PLAYBOOK):
    before = {}
    for path in git('ls-tree', '-r', '--name-only', a.base, '--', f'{HUB}/{package}').split():
        if path.endswith('.md') and path.count('/') == HUB.count('/') + 3:
            before[key(package, git('show', f'{a.base}:{path}'))] = path
    now = collections.defaultdict(list)
    for base in [HUB] + [f'{HUB}/{m}' for m in MODES.values()]:
        for path in glob.glob(os.path.join(a.repo, base, package, '*', '*.md')):
            now[key(package, open(path, encoding='utf-8').read())].append(os.path.relpath(path, a.repo))
    lost = sorted(set(before) - set(now))
    double = {k: v for k, v in now.items() if len(v) > 1}
    print(f'{package}: before {len(before)}, now {sum(map(len, now.values()))}, lost {len(lost)}, double {len(double)}')
    for k in lost: print(f'  LOST {k} {before[k]}')
    for k, v in double.items(): print(f'  DOUBLE {k} {" ".join(v)}')
    bad += len(lost) + len(double)
sys.exit(1 if bad else 0)
