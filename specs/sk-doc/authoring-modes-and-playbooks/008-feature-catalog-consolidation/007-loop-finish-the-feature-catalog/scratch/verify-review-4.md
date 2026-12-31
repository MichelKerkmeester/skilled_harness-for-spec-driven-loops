I've reviewed `check.py` against the loop contract (`loop.md`), the phase specs 001–006 that own each evidence bar, and the goal's decisions D1–D6. Key findings from the grounding: every check reads git history, files, or the harness session record rather than worker reports (workers run Vibe with `--auto-approve` and never commit; the lead lands diffs); the loss checks compare against the pinned base commit, not the converter's output; the drop exemptions in `converted()` mirror the phase-2 spec's allowed drops (metadata lines, repeated group/path lines in the root index); the approval check deliberately reads the Claude Code session record instead of the forgeable `scratch/pilot-answer.md` note that phase 2's task T010 proposed; batch membership matches the phase-3 task batches exactly (14/3/5/1/6 = 29 plus ClickUp = 30); the index count range contains the spec's 169; and every check fails pre-work (old folders present, uncommitted work, missing remote state, no session answer), exiting 1 via the `problems` list.

ITEM tooling independent=yes covers=yes fails_on_wrong=yes
ITEM converter independent=yes covers=yes fails_on_wrong=yes
ITEM pilot independent=yes covers=yes fails_on_wrong=yes
ITEM approval independent=yes covers=yes fails_on_wrong=yes
ITEM batch-tools independent=yes covers=yes fails_on_wrong=yes
ITEM batch-advisor independent=yes covers=yes fails_on_wrong=yes
ITEM batch-deep-loop independent=yes covers=yes fails_on_wrong=yes
ITEM batch-spec-kit independent=yes covers=yes fails_on_wrong=yes
ITEM batch-bots independent=yes covers=yes fails_on_wrong=yes
ITEM index independent=yes covers=yes fails_on_wrong=yes
ITEM land-catalog independent=yes covers=yes fails_on_wrong=yes
ITEM barter independent=yes covers=yes fails_on_wrong=yes
ITEM benchmark-tools independent=yes covers=yes fails_on_wrong=yes
ITEM benchmark-move independent=yes covers=yes fails_on_wrong=yes
ITEM merge-mode independent=yes covers=yes fails_on_wrong=yes
ITEM land-rest independent=yes covers=yes fails_on_wrong=yes
