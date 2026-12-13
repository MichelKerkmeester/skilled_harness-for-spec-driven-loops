# Approval digest inputs (before this phase)

Read from `.skilled/skills/system-skilled-bots/runtime/lib/approval.ts` on 4507185e285.

| Input | Where | What it hashes |
|-------|-------|----------------|
| `definitionDigest` | approval.ts:125 (written), approval.ts:151 (compared) | `sha256:` of the BOT.md bytes the caller vetted, passed in by the caller |
| `configDigest` | approval.ts:98, approval.ts:126, approval.ts:152 | `bots/config.json` bytes, or `absent` |
| `agentsDigest` | approval.ts:83, approval.ts:127, approval.ts:153 | `bots/<id>/AGENTS.md` bytes, `absent`, or `unreadable` for a path that is not a regular file |

The comparison is `changedSince` (approval.ts:149), used by `checkApproval` (approval.ts:173) for every unattended run and by `driftedFiles` (approval.ts:161) for the manual-run notice.

Writers: `approveDefinition` (approval.ts:121), called by the runner's manual run, the installer's install paths and the installer's enable paths.

Skill bodies named inline are NOT approval inputs: they are pinned separately by the install record's `skillDigests` or the last approved run's `posture.skills` (skills.ts `resolveSkillPins`), refusing `skill-changed`.

This phase adds a fourth input: `skillReferenceDigests`, one entry per `{ref: ...}` entry of the skills list, holding the resolved Skilled-tree-relative path and the `sha256:` digest of that SKILL.md. A changed digest or a changed resolved path (a bot-skills file standing in for a Skilled skill that went away) drifts the definition.
