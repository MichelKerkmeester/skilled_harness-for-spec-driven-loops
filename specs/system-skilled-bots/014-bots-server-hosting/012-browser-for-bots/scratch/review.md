# Review of the browser build

This file sums the review rounds of the build.
It lists each P0 and each P1 fault from those rounds.
Each fault stands with its repair and with proof in the code of today.
The last line counts only the faults that stay open today by a check of the code in this copy.

## Rounds per part

| Part | Review rounds | Last round in the review files |
|------|---------------|--------------------------------|
| browser | 3 | COUNTS p0=0 p1=0 |
| field | 2 | COUNTS p0=0 p1=0 |
| image-lead | 2 | COUNTS p0=0 p1=0 |
| image | 0 review files in its folder | No count in its folder. The image-lead rounds judged the image orders. |

The browser rounds counted p0=2 and p1=2 in round 1.
They counted p0=0 and p1=2 in round 2.
They counted p0=0 and p1=0 in round 3.
The field rounds counted p0=0 and p1=1 in round 1.
They counted p0=0 and p1=0 in round 2.
The image-lead rounds counted p0=0 and p1=1 in round 1.
They counted p0=0 and p1=0 in round 2.

## Browser faults

### Killed run leaves the outer forwarder behind

Round 1 P0-1 held that a hard kill left the outer forwarder and its listening socket behind.
The repair spawns the outer forwarder with a stdin pipe at `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts:758`.
The outer mode ends on stdin end or close at `.skilled/skills/system-skilled-bots/runtime/browser/forward.mjs:56`.
It drops open clients and removes its socket file at `.skilled/skills/system-skilled-bots/runtime/browser/forward.mjs:43`.
The killed run in `scratch/browser-controls.txt:11` leaves zero programs.

### Bound host proc opens the runtime process

Round 1 P0-2 held that the shipped setting binds the host proc read-write.
Round 2 P1-1 held that the first check still left the runtime process writable through that bind.
The lead kept the pid space and added a refusal for an open bound proc.
The builder binds the host proc and mounts a tmpfs mask over the runtime pid at `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts:355`.
The supervisor proves the mask in mountinfo at `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts:230`.
It then proves a witness process with a readable cmdline and a refused environ open and a refused root listing at `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts:234`.
The comment at `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts:351` states that other same-user processes stay reachable through the writable bind.
No P0 or P1 fault of this line stays open in the code of today.
The fresh proc form on a plain host stays unproven and the probe falls back to the bind form.

### Killed run test cannot see the leaked forwarder

Round 1 P1-1 held that the killed case checked too little.
The case at `.skilled/skills/system-skilled-bots/runtime/tests/browser.vitest.ts:1335` now scans for the forwarder script and for the socket folder.
It requires the proxy socket file to be gone at `.skilled/skills/system-skilled-bots/runtime/tests/browser.vitest.ts:1389`.
It requires both sockets to refuse a connection at `.skilled/skills/system-skilled-bots/runtime/tests/browser.vitest.ts:1390`.
It finds no process with the profile path at `.skilled/skills/system-skilled-bots/runtime/tests/browser.vitest.ts:1392`.

### Folds stay off on a missing or wrong path

Round 1 P1-2 held that the state and checkout folds depended on the caller.
Round 2 P1-2 held that a missing or empty path still started the space with no fold.
The checkout root is a required field at `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts:178`.
Validation refuses a missing checkout folder at `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts:555`.
It refuses a missing state root at `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts:567`.
It also refuses a root that is the file system root at `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts:561` and at `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts:571`.
The builder mounts tmpfs folds for the named roots at `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts:342`.

## Field fault

### Null browser value reads as off

Round 1 P1-1 held that `browser: null` and an empty browser value read as off.
The parser now reads only an absent key as off at `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts:582`.
Each other non-boolean value refuses as browser-invalid at `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts:583`.
The definition tests refuse the empty value and null at `.skilled/skills/system-skilled-bots/runtime/tests/definition.vitest.ts:888`.

## Image lead fault

### Dormant tunnel devices pass the network check

Round 1 P1-1 held that nine tunnel names passed at zero counters with no limit.
The start script now reads routes and IPv6 routes and IPv6 addresses into one in-use list at `.skilled/skills/system-skilled-bots/runtime/browser/start-chromium.sh:65`.
A tunnel name passes only at zero counters and with no entry in that list at `.skilled/skills/system-skilled-bots/runtime/browser/start-chromium.sh:78`.
Each other interface or usable tunnel ends the start with exit 4 at `.skilled/skills/system-skilled-bots/runtime/browser/start-chromium.sh:85`.
The tests refuse a tunnel with an IPv4 route at `.skilled/skills/system-skilled-bots/runtime/tests/start-chromium.vitest.ts:211` and with an IPv6 route at `.skilled/skills/system-skilled-bots/runtime/tests/start-chromium.vitest.ts:212`.
The readme wording at `.skilled/skills/system-skilled-bots/docker/README.md:174` now names traffic and route and IPv6 address as the pass conditions.
A down tunnel with one IPv4 /32 address still passes and needs a rights holder for a route.
That rest stays a P2 limit and no P1 fault of this line stays open.

## Last repair checked today

A hard kill left Chromium Singleton marks in the profile.
Each later container was then refused with exit 1 in `scratch/profile-lock.txt:16` and in `scratch/profile-lock.txt:21`.
The repair takes a kernel lock on a profile file with flock at `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts:250`.
It clears the three Singleton marks only after that lock is held at `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts:259`.
It refuses while another run holds the lock at `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts:255`.
The unit cases stand at `.skilled/skills/system-skilled-bots/runtime/tests/browser.vitest.ts:606` and at `.skilled/skills/system-skilled-bots/runtime/tests/browser.vitest.ts:618`.
The sign-in on the volume from the killed run passes at `scratch/login.txt:1` and the new container passes at `scratch/login.txt:7`.
Without the flock program the marks stay and that limit stands in a comment at `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts:249`.

## Checked today and not counted as a review fault

The default setup probes carry no browser read at `.skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts:684` and at `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts:161`.
The host browser row therefore stays dormant in a real setup walk.
The field reviews named that wiring as a later order and counted no fault for it.
That gap keeps one acceptance criterion open and it is not a reopened review fault in this count.
The round 3 P2 faults of the browser part stand repaired in the code of today by the root refusal and by the pidfile check before the ready line and by the guarded folder creation.
Each repair was read in the code of today for this file.

COUNTS p0=0 p1=0
