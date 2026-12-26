import json
from copy import deepcopy
from pathlib import Path

here = Path(__file__).resolve().parent
repo = here.parents[4]
base_path = repo / "specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing/checks/docker-default-seccomp.json"
base = json.loads(base_path.read_text())

full = ["clone", "clone3", "unshare", "mount", "umount", "umount2", "pivot_root", "chroot"]

def write_profile(name, names):
    profile = deepcopy(base)
    if names:
        profile["syscalls"].append({"names": names, "action": "SCMP_ACT_ALLOW"})
    here.joinpath(f"seccomp-{name}.json").write_text(json.dumps(profile, indent="\t") + "\n")
    print(name, names)

write_profile("full8", full)
for name in full:
    write_profile(f"minus-{name}", [item for item in full if item != name])
