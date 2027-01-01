---
title: "sk-doc: Skill format"
description: "What each feature of sk-doc does and which files hold it."
trigger_phrases:
  - "skill format check and convert"
importance_tier: "normal"
contextType: "general"
version: 2.3.16.0
---

# sk-doc: Skill format

[All features](feature-catalog.md) · [Skill Format Check And Convert](#skill-format-check-and-convert)

---

## Skill Format Check And Convert

Use `/doctor:sk-skill` when a skill may not match the current Skilled format. It answers two questions about one skill: how far it sits from the format, and what it takes to close that gap. `check` reports the distance row by row, and `convert` closes it after a plan and an explicit yes.

**Example:** `/doctor:sk-skill check`

### How it works

- `check` reads one skill or the whole fleet, and `convert` takes exactly one.
- The command is a doctor route rather than a create route because it reports before it writes.
- A conversion also touches surfaces no create command owns: the advisor graph, the runtime mirrors, the changelog index and the regression corpus.

#### The check report

- `check` binds by default and writes nothing, so a bare `/doctor:sk-skill` and `/doctor:sk-skill check` run the same read-only report.
- With no skill name or path it prints one row per direct child of `.skilled/skills`.
- Each row carries the format verdict, the root metadata verdict, the codes behind them and one overall status.
- With a skill name or a path it prints rows `C1` to `C13`: location, input kind, format, root metadata, intent signals, derived freshness, router equivalence, advisor home, runtime mirrors, changelog, description budget, collisions and regression coverage.
- A row reports `PASS`, `FINDING`, `UNKNOWN`, `INFO` or `N/A`. Only a `FINDING` fails the run.
- `--json` prints the same report as one document and nothing else.
- `--into-hub <hub>` replaces the format rows with the eleven surfaces a skill or mode must land on under that hub.
- Each row carries the command it ran or the file it read.
- `--into-hub <hub>` registers nothing and edits no hub surface.

#### The conversion plan

- `/doctor:sk-skill convert` reduces the distance the check reported. It prints a plan, writes only after an explicit yes, and refuses an input it should not convert.
- It takes an older Skilled skill, whose machine router still sits in `SKILL.md`.
- It also takes a plain agent skill, which the check recognises by having no four-part version, no root metadata and no `allowed-tools` field.
- Either input becomes a class S standalone root.
- The plan comes first and names every write.
- It lists each file the run would create, each file it would overwrite, the gitignored backup directory at the skills root that receives the bytes it replaces and the integration rows it would run.
- `--apply` prints the same plan and then writes. `--dry-run` at the route ends after the plan instead.
- Three follow-ups are questions rather than refusals, and each is asked with its own yes.
- A plain skill needs at least eight approved intent phrases before any plan prints.
- A description over 130 characters needs a trim.
- A skill with no `allowed-tools` field needs a list.
- The approved value goes back to the plan as `--approved-phrase`, `--description-trim` or `--allowed-tools`, so the field appears as its own plan line before anything is written.
- The plan proposes `[Read, Grep, Glob]`, plus `Bash` when the skill folder holds a `scripts/` folder. The question offers that list and no other.
- A field declared twice is a refusal instead, with `ALLOWED_TOOLS_DUPLICATE` naming the count.

#### An older Skilled skill

- The write moves the trailing `MACHINE ROUTER` section and any machine block left inside Smart Routing verbatim into a sibling `ROUTER.md` under `## 3. MACHINE ROUTER`. It adds one link line to Smart Routing.
- Before editing it copies the pre-edit bytes to the backup.
- It creates `ROUTER.md` with an exclusive create so an existing file is never replaced.
- It compares the parsed router before and after.
- A different intent set, resource map or default rolls the step back and restores the backup.

#### A plain skill

- The run stages the source under its own frontmatter name.
- It renders `ROUTER.md` from the router template with one intent and a resource map built from the `references/` links the body already carries.
- The workflow reshapes `SKILL.md` into WHEN TO USE, SMART ROUTING, HOW IT WORKS, RULES and REFERENCES.
- A preservation check proves that every original non-blank, non-heading body line appears in the new `SKILL.md`, in `ROUTER.md` or in a reference file.
- A lost line stops the run.
- The agent output, the preservation snapshot and the staging copy share one scratch root under `.skilled/skills/.state/`, in `doctor-sk-skill/<name>/scratch/`.
- The run deletes it when a question is declined and again once it has reported.
- The reference and asset markdown gain the five-field frontmatter plus a version. A non-kebab path is renamed with its links rewritten.
- The root metadata comes from the scaffolder and is copied only where it is absent, so an authored file is never overwritten.
- The intent signals are the phrases the operator approved rather than the slug defaults.

#### Gates and integration

- The last steps run the root metadata generator, regenerate the derived blocks, then run the strict format gate and the completion gate.
- Integration runs only after both gates pass: the advisor scan, the compiled skill graph, a warm routing probe on three approved phrases plus the description budget row, proposed regression rows and the changelog file and link.
- The runtime mirror row reports `n/a`, because every runtime skills mirror is a whole-directory link to the canonical root.

### Limits

- An `UNKNOWN` row means the question could not be answered, never that it passed.
- A run that cannot start exits 2 with the provision command on its own line.
- A skill inside another repository's `.skilled/skills` is judged against that repository rather than the checkout that ran the command.
- A skill freshly converted in a second Skilled repository is read against its own changelog index and mirrors. Each of its rows names the repository it read.
- Fewer than eight approved phrases stops the plan.
- A conversion refuses a hub candidate rather than guessing.
- A `mode-registry.json` or `hub-router.json` declaration, a nested packet `SKILL.md`, a `local-` prefixed name, an `agent-` prefixed name, a name that collides with another root and a description past 130 characters each stop the run with its own reason and no write.
- The hub refusal prints the `/create:skill-parent` line because hub structure belongs to that command.
- A skill whose `ROUTER.md` already declares the router skips the move entirely and receives the frontmatter normalization alone.
- A run on an already converted skill reports that no conversion is needed.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/doctor/sk-skill.md` | Document | Router, target table and argument handling for `check` and `convert` |
| `.skilled/commands/doctor/_routes.yaml` | Config | The `check` route as read-only and the `convert` route as mutating |
| `.skilled/commands/doctor/assets/doctor-sk-skill-check.yaml` | Config | Runs the check engine and renders the fleet table or the deep report |
| `.skilled/commands/doctor/assets/doctor-sk-skill-presentation.txt` | Code | Result tables, the JSON passthrough note, failures and next-step text |
| `.skilled/commands/doctor/scripts/sk-skill-check.cjs` | Code | Rows `C1` to `C13`, the fleet form, the JSON report and the exit status |
| `.skilled/commands/doctor/scripts/sk-skill-convert.cjs` | Code | Plan, preserve, apply gate, backups, exclusive create, the router proof and the integration rows |
| `.skilled/commands/doctor/scripts/lib/sk-skill-surface.cjs` | Code | Locate, classify, frontmatter read, collisions, the hub gap probes and spawn wrappers |
| `.skilled/commands/doctor/scripts/lib/sk-skill-convert-transforms.cjs` | Code | Frontmatter normalization, the router move and the link line |
| `.skilled/commands/doctor/scripts/tests/sk-skill-check.test.cjs` | Test | Row coverage, the fleet form, the hub gap table, the JSON shape and the exit statuses |
| `.skilled/commands/doctor/scripts/tests/sk-skill-convert.test.cjs` | Test | Golden move, idempotence, refusals, no-replace, rollback and the plain-skill cases |
| `.skilled/commands/doctor/scripts/tests/doctor-sk-skill-contract.test.cjs` | Test | The route, the workflow statuses and the refusal strings |
| `.skilled/skills/sk-doc/sk-create-skill/manual-testing-playbook/standalone-skill/check-a-skill-against-the-skilled-format.md` | Playbook | Reads one skill and the fleet, and proves the report wrote nothing |
| `.skilled/skills/sk-doc/sk-create-skill/manual-testing-playbook/standalone-skill/convert-an-older-skilled-skill.md` | Playbook | Runs the plan, the apply gate, the backup, the router proof and the no-op rerun |
| `.skilled/skills/sk-doc/sk-create-skill/manual-testing-playbook/standalone-skill/convert-a-plain-skill.md` | Playbook | Runs the plain path through the preservation check and both gates |
| `.skilled/skills/sk-doc/sk-create-skill/manual-testing-playbook/standalone-skill/refuse-a-hub-candidate.md` | Playbook | Runs the refusals for a declared hub, a nested packet tree, a reserved prefix, a persona prefix and a name collision |

### Related

- [Packet-Authored, Registry-Projected Routing](features--modes-and-routing.md#packet-authored-registry-projected-routing) - how the hub routes an authoring request to the packet that owns the format these rows read
- [Upgrading a skill to v4](../../sk-create-skill/references/skill/upgrading-a-skill-to-v4.md) - the count-distinct-jobs rule and the parent-hub path a refused hub candidate follows
