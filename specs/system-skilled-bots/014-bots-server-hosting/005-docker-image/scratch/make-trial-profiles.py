import json
import sys
from copy import deepcopy
from pathlib import Path

here = Path(__file__).resolve().parent
root = here
# scratch is specs/.../005-docker-image/scratch, repo root is five levels up from scratch
repo = here.parents[4]
base_path = repo / "specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing/checks/docker-default-seccomp.json"
base = json.loads(base_path.read_text())

groups = {
    "stage1": ["clone", "clone3", "unshare"],
    "stage2": ["mount", "umount", "umount2"],
    "stage3": ["setns"],
    "stage4": ["pivot_root", "chroot"],
}

def write_profile(name, names):
    profile = deepcopy(base)
    if names:
        profile["syscalls"].append({
            "names": names,
            "action": "SCMP_ACT_ALLOW",
        })
    out = here / f"seccomp-{name}.json"
    out.write_text(json.dumps(profile, indent="\t") + "\n")
    print(out)

write_profile("stage0", [])
cumulative = []
for stage in ["stage1", "stage2", "stage3", "stage4"]:
    cumulative = cumulative + groups[stage]
    write_profile(stage, list(cumulative))
