# Records every "sleep 300" of the container with its numbers from outside to inside, then says which still run.
import glob, sys, time, subprocess
def look():
    found = {}
    for d in glob.glob('/proc/[0-9]*'):
        try:
            if open(d + '/cmdline').read().split('\0')[:2] == ['/bin/sleep', '300']:
                names = [l for l in open(d + '/status') if l.startswith('NSpid')][0].split()[1:]
                found[d[6:]] = names
        except OSError: pass
    return found
seen = {}
run = subprocess.Popen(sys.argv[1:])
while run.poll() is None:
    for pid, names in look().items():
        if pid not in seen: seen[pid] = names; print('WATCH seen outer', pid, 'all numbers', names, flush=True)
    time.sleep(0.02)
left = look()
for pid, names in seen.items(): print('WATCH after: outer', pid, 'still runs' if pid in left else 'ended')
print('WATCH still running at the end:', left or 'none')
sys.exit(run.returncode)
