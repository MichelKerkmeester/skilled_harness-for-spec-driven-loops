---
title: "create-changelog: Manual Testing Playbook"
description: "Operator playbook for the create-changelog workflow across global component entries, the deprecated packet-local route, version bumps, format selection and release-note preparation."
version: 1.3.8.0
---

# create-changelog: Manual Testing Playbook

This playbook validates the `sk-create-changelog` workflow as an authoring tool. It checks source resolution, the global-only topology and the `--nested` refusal, four-part versioning, canonical format selection and the boundary around release mechanics. The package covers topology, version and format behavior, release boundaries, the Skilled release line and the search metadata every entry carries. There is no feature catalog for this mode. Each scenario carries the full execution contract in one category file.

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into the skill benchmark reports folder. The run folder is written by `record-playbook-run.cjs`, never by hand.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| topology | CHG-001 | [Route a global component changelog](topology/route-global-component.md) | A component or git-history source maps to an existing component folder or a hub folder link, with a unique four-part version. | single |
| topology | CHG-002 | [Route a phase child to a global entry and refuse --nested](topology/route-phase-child-nested.md) | A phase-child source resolves to a global component entry, and a --nested request is refused because packet-local changelogs are deprecated. | single |
| version-and-format | CHG-003 | [Choose the four-part bump](version-and-format/choose-four-part-bump.md) | four-part bump selection for CHG-003. Major, minor, patch and build each map to a documented change type and auto detection follows the stated order. | single |
| version-and-format | CHG-004 | [Avoid a version collision](version-and-format/avoid-version-collision.md) | When the calculated global changelog path exists, the build segment increases until the target is unique and no file is overwritten. | single |
| version-and-format | CHG-005 | [Select the canonical prose format](version-and-format/select-canonical-format.md) | Changelog format selection for CHG-005. Compact and expanded entries use the shared template and plain category vocabulary. | single |
| version-and-format | CHG-015 | [Check the expanded entry shape](version-and-format/check-expanded-shape.md) | An expanded entry fails when a sentence runs past its ceiling, it lists glance rows out of order or labels its spec line with a level. | single |
| release-and-boundaries | CHG-006 | [Prepare release notes without publishing](release-and-boundaries/prepare-release-notes.md) | The release-note boundary for CHG-006. Without --release, the run prepares the body and the full-changelog line and runs no tag, push or release command. | single |
| release-and-boundaries | CHG-007 | [Pause on an ambiguous component](release-and-boundaries/pause-on-ambiguous-component.md) | The workflow asks for a component choice when path and hint evidence do not resolve one and writes nothing to a guessed folder. | single |
| release-and-boundaries | CHG-014 | [Choose the component after clarification](release-and-boundaries/pause-on-ambiguous-component-conversation.md) | Proposing the named component's global changelog directory after an ambiguous mixed-change request. | conversation |
| release-line | CHG-008 | [Route a Skilled release entry to the release line](release-line/route-skilled-release-entry.md) | Naming the skilled component writes the entry to the release line with a version above every existing entry, generation folders included. | single |
| release-line | CHG-009 | [Never infer the release line from a changed path](release-line/never-infer-release-line.md) | Changed files under a skill resolve to that skill's folder and never to the skilled release line, even though every path starts with .skilled/. | single |
| release-line | CHG-010 | [Skip the release for a component other than skilled](release-line/skip-release-for-component.md) | A component changelog written with --release keeps its file, and no tag or GitHub release is created because only the skilled release line publishes. | single |
| release-line | CHG-013 | [Extend the open release instead of numbering a new one](release-line/extend-open-release.md) | The open-release rule for CHG-013. When the latest skilled entry has no release tag on origin, the run folds the new work into that entry and keeps its version. | single |
| search-metadata | CHG-011 | [Write search metadata into a global entry](search-metadata/write-global-entry-metadata.md) | The frontmatter contract for CHG-011. A global entry opens with the five-key block, both identity phrases for its path and a topic phrase from its own words. | single |

Scenarios: 14 across 5 categories. Next free ID: CHG-016.
<!-- playbook-index:end -->

The negative checks matter because a changelog can look polished while landing in the wrong place or using the wrong version. A correct run also publishes only on an explicit request for the `skilled` release line.

## How to run

### Command notation

- `bash:` marks a shell command.
- `agent:` marks a read or reasoning step.
- `->` separates sequential steps.
- Paths are repository-relative.
- Commands are read-only unless a scenario names a recovery path.

### Run order

Run source and topology scenarios first. Run version and format scenarios after the output mode is known. Run the release boundary and release-line scenarios after those, and the search-metadata scenarios last. Record the source, output mode, target path and evidence for each wave.

## Rules

### Preconditions

1. Run commands from the repository root.
2. Resolve `source_type` before choosing an output path.
3. Discover existing global component folders before selecting one.
4. Packet-local changelogs are deprecated. Resolve a phase child or a folder with an existing `changelog/` to a global component, and expect `--nested` to be refused.
5. Never overwrite an existing changelog file. Extending an untagged `skilled` release entry adds to it and is the one exception.
6. A `SKIP` verdict is valid only when a named sandbox or runtime blocker prevents the command from running.

### Evidence

- The exact user request and exact operator prompt.
- The source type and source files inspected.
- The output mode and the topology rule that selected it.
- The version inputs, bump choice and collision check when global mode applies.
- The selected template sections and the format decision.
- The exact validation command, output and exit status.
- A `PASS`, `FAIL` or `SKIP` verdict with a reason.

An answer without source evidence does not pass. A packet-local file written for a phase child does not pass. A release command that was invented from incomplete source material does not pass.

### Review

For each scenario, confirm that the prompt was used as written, the source topology was inspected, the selected output mode matches the contract and every claim has evidence. A scenario passes only when its output path, version behavior and prose format match the named rule.

## Release

The package is releasable when all mapped scenarios pass, no packet-local changelog is written, no existing file is overwritten and no unresolved triage item remains.

## Automated test cross-reference

| Check | Coverage | Playbook overlap |
|---|---|---|
| `validate_document.py` | Changelog structure and required prose sections | Direct on CHG-005 |
| `check_changelog_shape.py` | Expanded entry ceilings, glance order, the spec line, the How It Was Checked section and sentence length | Direct on CHG-015 |
| `check_authored_name_kebab.py` | Component and phase slug shape | Direct on CHG-001 and CHG-002 |
| Existing global changelog folders | Version sequencing and collision review | Direct on CHG-001, CHG-004 and CHG-008 |
| `git ls-remote --exit-code --tags origin` | Release tag check for the open release | Direct on CHG-013 |
| `validate_document.py` entry frontmatter check | Entry block, canonical keys, trigger phrases and the version phrase | Direct on CHG-011 |

This playbook records changelog authoring behavior and the release step's gates. Branch, commit and pull request work stays with `sk-git`.
