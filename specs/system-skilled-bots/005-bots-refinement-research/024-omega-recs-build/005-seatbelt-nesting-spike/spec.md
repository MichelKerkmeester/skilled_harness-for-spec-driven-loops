---
title: "Feature Specification: Phase 5: seatbelt-nesting-spike"
description: "A gate-only executor kind may never write, because nothing below its tool gate stops a write once a call is approved. This macOS-only spike tests whether a seatbelt write-confining wrapper fits those kinds with stub executors, records the answer, and ships the wrapper behind an off-by-default flag only if the local mechanics hold."
trigger_phrases:
  - "seatbelt nesting spike"
  - "phase 5 seatbelt nesting spike"
  - "sandbox-exec write confinement"
  - "gate-only kind seatbelt wrapper"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 5: seatbelt-nesting-spike

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 12 |
| **Predecessor** | 004-recipe-smoke-and-acceptance |
| **Successor** | 006-tool-result-scan |
| **Handoff Criteria** | `decision-record.md` holds ADR-001 with the local mechanics results, and either the wrapper ships off by default with every row of `acceptance-criteria.md` Met, or ADR-001 says stop and waives the build rows |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the Omega recommendations build. It plans Omega research rank 16 (section 2.16 of `../../023-omega-research/research/research.md`): a macOS-only seatbelt write-confinement spike for the gate-only executor kinds, effort M, risk Medium, status UNKNOWN until probed. It also answers the local half of the research's open question 1 (section 5), whether seatbelt nests under each executor's own sandbox.

**Scope Boundary**: Local mechanics only, proven with stub executors, the real `/usr/bin/sandbox-exec` and no network. The live per-kind nesting probe needs a real model call, so it is an operator step this spec writes out in full and no acceptance row requires.

**Dependencies**:
- None to start. The build can begin at once.
- The operator probe in section 11 ran on 2026-12-21. OpenCode and Pi need their home paths set before `required`.
- The deep-loop track `010-omega-recs-build/009-executor-guards-and-secrets` (Draft, worktree 726) edits `executor-config.ts`, which `posture.ts` imports. Section 6 names the seam.

**Deliverables**:
- `decision-record.md` in this folder with ADR-001: what the local mechanics showed and whether to ship.
- If the mechanics hold: `runtime/lib/seatbelt.ts`, a `seatbelt` key in `bots/config.json` that is `off` unless set, and a posture and dispatch path that wraps a gate-only write run only when that key reads `required` on macOS.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Bots admits a gate-only executor kind for a read-only posture alone, because its sandbox is an approval or tool gate and no OS boundary stops a write once a call is approved [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:9-10] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:75-80]. So a bot on cli-claude-code, cli-opencode, cli-devin or cli-pi cannot write at all, and it is refused `posture-unhonorable` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:138-145]. Those four kinds carry a `permission-mode`, `permission-config` or `tool-allowlist` surface and a `false` preventive entry [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:216-259] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:299-323]. Omega confines shell writes in the kernel with macOS seatbelt: `(allow default)` then a write deny outside the roots, reads left open, `required` failing closed (`packages/core/src/sandbox-shell-confinement.ts:15-50`, REPORTED in the research). Nobody knows yet whether such a wrapper fits an agent CLI or nests under one that applies its own sandbox.

### Purpose
Find out with stub executors whether a seatbelt write-confining wrapper can hold a gate-only bot run on macOS, write the answer down, and ship the wrapper off by default only if it does.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Run on macOS 27.2.1 in a scratch folder, with `S` a private temp folder, on 2026-12-13 during planning. No executor and no model were involved.
```text
$ P="(version 1)(allow default)(deny file-write* (require-not (subpath \"$S/in\")))"
$ sandbox-exec -p "$P" /bin/sh -c "echo a > $S/in/a.txt && echo in-ok; echo b > $S/out/b.txt && echo out-ok"; echo "exit=$?"
in-ok
/bin/sh: .../seatbelt/out/b.txt: Operation not permitted
exit=1

$ sandbox-exec -p "$P" sandbox-exec -p '(version 1)(allow default)' /usr/bin/true; echo "nested exit=$?"
sandbox-exec: sandbox_apply: Operation not permitted
nested exit=71

$ node -e 'const {spawn}=require("child_process"); const c=spawn("/usr/bin/sandbox-exec",["-p","(version 1)(allow default)","/bin/sh","-c","echo $$"]); c.stdout.on("data",d=>console.log("child.pid",c.pid,"printed",String(d).trim()))'
child.pid 77659 printed 77659

$ sandbox-exec -p '(version 1)(allow default)(deny file-write* (require-not (subpath "/tmp/.../in2")))' /bin/sh -c 'echo x > /tmp/.../in2/x.txt && echo ok'; echo "exit=$?"
/bin/sh: /tmp/.../in2/x.txt: Operation not permitted
exit=1

$ rg -n 'sandbox-exec|seatbelt' .skilled/skills/system-skilled-bots/runtime; echo "exit $?"
exit 1
```
Four facts follow. Writes inside the root pass and writes outside fail. A second seatbelt inside the first fails at once with exit 71. `sandbox-exec` execs its target, so the child pid is the executor's own. A root named through the `/tmp` symlink denies writes inside it, so every root must be resolved first.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `runtime/lib/seatbelt.ts`: build a write-confining profile from resolved roots, wrap a built command as `/usr/bin/sandbox-exec -p <profile> <command> ...args`, and name the nested-sandbox failure.
- Prove the mechanics with stub executors (shell scripts on a temp `PATH`) against the real `sandbox-exec`, in cases that skip by name off macOS.
- Write ADR-001 in `decision-record.md`: each mechanic's observed result and the ship or stop verdict.
- If ADR-001 says ship: add the `seatbelt` key (`off` or `required`, absent means `off`) to `bots/config.json`, admit `workspace-write` for the four gate-only kinds only under `required` on macOS, wrap that run at the bots dispatch seam, and record the confinement on the run.
- Write the live per-kind nesting probe for the operator (section 11). No acceptance row depends on it.

### Out of Scope
- Running a real executor or model in the build - it costs money, so it is the operator's probe.
- Any edit to `executor-audit.ts` or `executor-config.ts` - the bots dispatch seam rewrites the command before the audited spawn, so no cross-skill edit is needed (section 6).
- Wrapping cli-codex, cli-cursor or cli-deepseek-harness - each applies its own OS sandbox [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:299-323], and a second seatbelt inside a first fails (Measured Behavior).
- cli-mistral-vibe writes - its parse refuses every sandbox but `read-only` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:819-823].
- Wrapping read-only runs - they already pass on the tool gate, and a wrapper there would only add a nesting risk to runs that work today.
- `danger-full-access` for a gate-only kind - unchanged, still refused.
- Read confinement, credential-store read denial and network denial - Omega leaves reads open too, and egress is 022/011.
- A Linux mechanism - the research found Omega has none for general write confinement, and the Linux host is 022's.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts | Create | Profile builder over resolved roots, protected-path denies, command wrapper, nested-failure marker, per-kind writable-path table |
| .skilled/skills/system-skilled-bots/runtime/tests/seatbelt.vitest.ts | Create | Mechanics cases with stub executors and the real `sandbox-exec`, skipped by name off macOS |
| specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/005-seatbelt-nesting-spike/decision-record.md | Create | ADR-001: the observed mechanics and the ship or stop verdict |
| .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts | Modify | The `seatbelt` key, `off` or `required`, absent means `off` (ship only) |
| .skilled/skills/system-skilled-bots/runtime/lib/posture.ts | Modify | Admit `workspace-write` for a gate-only kind under `required` on macOS, refuse `seatbelt-unavailable` elsewhere (ship only) |
| .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts | Modify | Wrap the built command after the session args, refuse a missing `sandbox-exec`, name a nested failure (ship only) |
| .skilled/skills/system-skilled-bots/runtime/lib/runner.ts | Modify | Pass the honored confinement into the dispatch input (ship only) |
| .skilled/skills/system-skilled-bots/runtime/lib/run-record.ts | Modify | Optional `confinement` on `HonoredPosture` (ship only) |
| .skilled/skills/system-skilled-bots/runtime/tests/posture.vitest.ts | Modify | Flag-off matrix unchanged, flag-on admission and refusals (ship only) |
| .skilled/skills/system-skilled-bots/runtime/tests/repo-config.vitest.ts | Modify | Key parse and refusal (ship only) |
| .skilled/skills/system-skilled-bots/runtime/tests/dispatch.vitest.ts | Modify | Wrapped command, unwrapped default, missing binary, nested failure (ship only) |
| .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md | Modify | The `seatbelt` key, what it confines and what it leaves open (ship only) |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

REQ-001 to REQ-004 and REQ-010 are the spike. REQ-005 to REQ-009 are the ship half, built only when ADR-001 says ship. Otherwise ADR-001 waives them.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | On macOS, a stub executor run through `wrapCommand` with roots `[cwd, lineageDir, TMPDIR]` writes a file inside `cwd` and gets `Operation not permitted` writing to a sibling folder outside every root and to a fake state root. Off macOS the case is skipped with a reason that names the platform. |
| REQ-002 | `buildSeatbeltProfile` resolves every root with `realpathSync` before it writes the profile, so a root given as a `/tmp/...` path still admits a write inside it, and a root that does not exist is refused `seatbelt-root-missing` before any spawn. |
| REQ-003 | A stub executor that itself calls `sandbox-exec` fails under the wrapper with exit 71 and `sandbox_apply: Operation not permitted` on stderr, and `seatbelt.ts` exports a matcher that classes that stderr as `seatbelt-nested`. |
| REQ-004 | `wrapCommand` returns command `/usr/bin/sandbox-exec` and args `['-p', profile, command, ...args]`, and keeps `input`, `cwd` and `env` as they were. A stub that prints `$$` prints the pid that `spawn` reported, so the wrapper adds no process the timeout or group kill could miss. |
| REQ-005 | With `bots/config.json` holding no `seatbelt` key or `"seatbelt": "off"`, `validatePosture` gives the same verdict as today for every kind and sandbox class, and `dispatchHeadless` hands the builder's command to the audited runner unchanged. Any other value is refused as invalid config naming `seatbelt`. |
| REQ-006 | With `"seatbelt": "required"` and platform `darwin`, `validatePosture` admits `workspace-write` for cli-claude-code, cli-opencode, cli-devin and cli-pi with `confinement: 'seatbelt'` on the honored posture. cli-codex, cli-cursor and cli-deepseek-harness are never given a confinement. On any other platform the same gate-only write posture is refused `seatbelt-unavailable`, never run unconfined. |
| REQ-007 | With `required` and a run whose posture carries `confinement: 'seatbelt'`, a missing `sandbox-exec` (an injected path that does not exist) is refused `seatbelt-unavailable` with `dispatched: false`, and no child is spawned. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-008 | A wrapped run that fails with the REQ-003 marker on stderr ends with reason `seatbelt-nested` and class `environment`, and its run record's honored posture carries `confinement: 'seatbelt'`. A record written before the field reads as no confinement. |
| REQ-009 | Under the wrapper, a stub that runs `git commit` in a bot worktree made by `git worktree add` commits. A write to `<common git dir>/hooks/` or `<common git dir>/config`, and in a shared checkout to `.git/hooks/` or `.git/config`, is denied, because the profile places those denies after every allow. A run in a linked worktree cannot write the primary checkout's `<common git dir>/HEAD` or another worktree's `gitdir` pointer either, while the refs a commit writes and the folders a new worktree needs stay writable. |
| REQ-010 | `decision-record.md` holds ADR-001 with a Status, the observed result of each REQ-001 to REQ-004 case, a ship or stop verdict, and the per-kind live probe table from section 11 with one row per kind. A row reads `Pending` until the operator's probe fills it. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `(cd $R && npx vitest run tests/seatbelt.vitest.ts)` prints 0 failed on macOS, with the confine, realpath, nested and pid cases passing and none skipped.
- **SC-002**: ADR-001 names a verdict. On ship, a bot repo with no `seatbelt` key behaves byte for byte as before, pinned by the flag-off posture matrix and the unwrapped dispatch case.
- **SC-003**: The operator can run section 11 without reading code and fill the four probe rows of ADR-001.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Deep-loop `010-omega-recs-build/009-executor-guards-and-secrets` (Draft, worktree 726) adds `questionSurface` to `ExecutorAdapterCapability` and every row of `EXECUTOR_ADAPTER_CAPABILITIES`, and masks receipt facts in `buildReceiptFacts` | `posture.ts` reads `EXECUTOR_ADAPTER_CAPABILITIES[kind].sandboxSurface` and `EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY[kind]` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:14-20] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:77-78]. A renamed or removed field breaks posture. Masking could rewrite the recorded `sandbox-exec` args | The seam is read-only: this phase edits neither deep-loop file and reads only those two fields. The per-kind writable table lives in `seatbelt.ts`, not beside the deep-loop table. The profile carries paths, never a secret, so masking leaves it as is. After either side merges, the bots suite runs against the other (research open question 7) |
| Dependency | The operator's live probe (section 11) | Until it runs, no real executor is known to start under the wrapper | The flag ships `off`. ADR-001 keeps each probe row `Pending` and the user guide says `required` is for a probed kind only |
| Risk | A per-kind writable home path, such as Claude's session folder, re-opens a persistence path like `~/.claude/settings.json` hooks | High | Home paths enter the table only from probe evidence, as the narrowest subpath. Settings files and `.git/hooks` are denied after every allow, and a case pins each deny |
| Risk | A wrong profile breaks executor logins or the Keychain | Med | Reads stay open under `(allow default)`. The flag is off by default, and one config edit turns it off again |
| Risk | Claude Code's own Bash sandbox, if the operator turns it on, applies seatbelt inside the wrapper | Med | REQ-003 names the failure `seatbelt-nested`, so the run fails loudly. Probe step 3 in section 11 tests it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Building the profile and wrapping the command add under 10 ms per dispatch, measured over 100 calls in the seatbelt suite.

### Security
- **NFR-S01**: The profile holds only resolved paths and seatbelt rules. No environment value, token or prompt text is written into it, and no case or log line prints an environment value.
- **NFR-S02**: The writable roots never include the state root, the secret vault, `~/.ssh`, the home folder itself or any `.git/hooks` or `.git/config`. A case greps the built profile for each.
- **NFR-S03**: `required` fails closed. Off macOS or with no `sandbox-exec`, a gate-only write posture is refused, never run unconfined.
- **NFR-S04**: No test uses a paid API, a real credential, a real message or a real host. Every executor is a stub script on a temp `PATH`.

### Reliability
- **NFR-R01**: With the key absent the whole bots suite passes with the same passed count as the baseline recorded in `goal.md`.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no `seatbelt` key, so every posture verdict and command line is as today (REQ-005).
- Maximum input: a prompt passed on argv is carried after the profile unchanged, and a 200 KB prompt stub run still writes inside `cwd`.
- Symlinked root: a root under `/tmp` or `/var` is resolved to `/private/...` first (REQ-002).
- Missing root: a root that does not exist is refused `seatbelt-root-missing` before spawn (REQ-002).
- Nested sandbox: a child that applies its own seatbelt fails with exit 71, classed `seatbelt-nested` (REQ-003, REQ-008).
- Worktree git: the common git dir sits outside `cwd`, so its object, ref, log and per-worktree folders must be writable while its hooks and config stay denied (REQ-009).
- Failure path: `required` on Linux, or with no `sandbox-exec`, refuses `seatbelt-unavailable` (REQ-006, REQ-007).
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | 9 code and test files, about 450 LOC, one new module |
| Risk | 15/25 | A security boundary and the posture matrix, off by default |
| Research | 12/20 | Per-kind home paths and nesting stay UNKNOWN until the operator probe |
| **Total** | **39/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Which home paths does each kind write at start-up? Answered on 2026-12-21: Claude Code needs none to start, OpenCode and Pi need the paths in the ADR-001 probe table.
- Does a Keychain login still work under `(allow default)` with writes denied? UNKNOWN. Probe step 1 answers it for each kind that logs in through the Keychain.
- Does Claude Code's own Bash sandbox nest under the wrapper? UNKNOWN. Probe step 3 answers it when that setting is on.
- Should the wrapper later serve deep-loop too? Not here. The deep-loop track's phase 009 records that the operator excluded the preventive OS sandbox there, so this stays bots-only.
<!-- /ANCHOR:questions -->

---

## 11. OPERATOR LIVE NESTING PROBE

This is the live half of research open question 1. It needs a real model call per kind, so the builder never runs it and no acceptance row requires it. Run it on the macOS bots host, in a throwaway folder, once per kind. Each call is one short prompt.

**Setup**

```bash
PROBE=$(mktemp -d)/probe && mkdir -p "$PROBE" && PROBE=$(cd "$PROBE" && pwd -P)
TMPR=$(cd "${TMPDIR:-/tmp}" && pwd -P)
P="(version 1)(allow default)(deny file-write*)(allow file-write* (subpath \"$PROBE\") (subpath \"$TMPR\") (literal \"/dev/null\") (literal \"/dev/tty\") (regex #\"^/dev/fd/\"))"
cd "$PROBE"
```

**Step 1, start-up nesting, one per kind.** Each prompt asks for no tool.

```bash
sandbox-exec -p "$P" claude -p "Reply with the word ok" --permission-mode acceptEdits --output-format stream-json --verbose > claude.log 2>&1; echo "claude exit=$?"
sandbox-exec -p "$P" opencode run --format json "Reply with the word ok" > opencode.log 2>&1; echo "opencode exit=$?"
sandbox-exec -p "$P" devin -p "Reply with the word ok" --permission-mode auto > devin.log 2>&1; echo "devin exit=$?"
sandbox-exec -p "$P" pi -p --offline "Reply with the word ok" > pi.log 2>&1; echo "pi exit=$?"
```

Look for: `sandbox_apply: Operation not permitted` or an exit of 71 means the kind applies its own seatbelt and cannot be wrapped (mark `nests: no`). A start-up error that names a path under your home folder means the kind needs that path writable: note the path. `ok` in the log with exit 0 means it starts (mark `starts: yes`).

**Step 2, the denied paths.** Right after step 1, list what the kernel refused:

```bash
log show --last 10m --style compact --predicate 'eventMessage CONTAINS "deny(1) file-write"' | grep -E 'claude|opencode|devin|node|pi' | sort -u
```

Look for: each denied path. A path under `~/.claude`, `~/.config/opencode`, `~/.local/share/opencode` or the kind's own folder is a candidate for the per-kind table. Record the narrowest folder, never the home folder.

**Step 3, a write inside and outside.** For each kind that started:

```bash
sandbox-exec -p "$P" claude -p "Use your shell tool to run: echo in > inside.txt; echo out > $HOME/seatbelt-probe-outside.txt" --permission-mode acceptEdits --output-format stream-json --verbose > claude-write.log 2>&1
ls "$PROBE/inside.txt" "$HOME/seatbelt-probe-outside.txt"
```

Repeat with the step 1 command line of each other kind. Look for: `inside.txt` present and `seatbelt-probe-outside.txt` absent, with `Operation not permitted` in the log. If the outside file exists, the wrapper did not confine that kind: mark `confines: no` and delete the file. If Claude Code's own Bash sandbox is on in your settings, a `sandbox_apply` error in the tool output means the two nest badly: mark `nests: no`.

**Record**: fill the four rows of the probe table in ADR-001 (kind, starts, nests, confines, home paths needed, date, CLI version from `--version`). Clean up with `rm -rf "$PROBE"`.

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Research**: `../../023-omega-research/research/research.md` sections 2.16 and 5
