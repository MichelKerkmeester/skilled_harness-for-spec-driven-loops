---
id: CQ-024
category: quality_gate
title: 'Swift comment hygiene flags forbidden comments and skips strings'
description: "This scenario validates the Swift comment family for `CQ-024`. It runs scripts/check-comment-hygiene.sh over a seeded .swift fixture whose comment carries a forbidden id and over clean fixtures with a nested block comment, a raw string, a multi-line string and an interpolation."
expected_intent: QUALITY
expected_resources:
  - references/code-style-guide.md
  - assets/comment-syntax.json
  - scripts/check-comment-hygiene.sh
catalog_applicable: true
version: 1.0.0.0
---

# CQ-024: Swift Comment Hygiene Flags Forbidden Comments And Skips Strings

This document captures the Swift comment-hygiene contract, execution process, source anchors and metadata for `CQ-024`.

---

## 1. OVERVIEW

This scenario validates the Swift comment family for `CQ-024`. The comment-hygiene checker reads `assets/comment-syntax.json` to map a file's extension to a comment family. Swift is its own family with `//` line comments, nested `/* */` block comments, raw strings, multi-line strings and interpolation. Comments inside those strings are text, and code after a string resumes as code.

The scenario builds one seeded `.swift` fixture whose line comment carries a forbidden task id and four clean `.swift` fixtures covering a nested block comment, a raw string, a multi-line string and an interpolation. It runs `scripts/check-comment-hygiene.sh` over the seeded fixture and expects exit 1 with the matched rule named, then runs it over each clean fixture and expects exit 0.

### Why This Matters

A checker that skipped `.swift` files left Swift comments unscanned. A checker that misread a Swift string would either flag comment-like text inside it or lose the rest of the file after the string. The two directions are both expensive: a false positive blocks a clean Swift edit, and a missed comment lets an ephemeral artifact reference pass the gate. The fixtures keep both directions observable in one run.

---

## 2. SCENARIO CONTRACT

Operators confirm that a forbidden id in a Swift comment makes the checker exit 1 and that a nested block comment, a raw string, a multi-line string and an interpolation each read clean with exit 0.

- Objective: confirm the checker's exit code and text output for one seeded `.swift` fixture and four clean `.swift` fixtures.
- Real user request: `Run the quality gate on my Swift change and tell me whether a forbidden artifact reference in a comment blocks me while strings stay clean.`
- Prompt: `Run the quality gate on my Swift change and tell me whether a forbidden artifact reference in a comment blocks me while strings stay clean.`

**Exact prompt**:

```text
Run the quality gate on my Swift change and tell me whether a forbidden artifact reference in a comment blocks me while strings stay clean.
```

- Fixture: a scratch folder outside the repository holding five `.swift` files built by the commands below.

| Fixture part | Content | What the run must say |
| --- | --- | --- |
| `bad.swift` | a line comment carrying `T123` followed by a declaration | exit 1 and a finding on line 1 with `[task ID reference]` |
| `nested.swift` | `/* outer /* inner */ keeps the body text */` and a declaration | exit 0 and no output |
| `raw.swift` | a raw string whose interpolation holds a nested raw string and `// T123` text | exit 0 and no output |
| `multiline.swift` | a `"""` string holding a `// T123` line | exit 0 and no output |
| `interpolation.swift` | a string whose interpolation holds a nested string with `// T123` text | exit 0 and no output |

- Expected execution process: the operator runs the checker over the seeded fixture, reads the finding and exit status, then runs it over each clean fixture and reads its exit status. Every run only reads files in the scratch folder.
- Expected signals: the seeded run prints `bad.swift:1: // T123 stale task reference [task ID reference]` and `bad_exit=1`. Each clean run prints no checker output and reads `exit=0`.
- Desired user-visible outcome: a Swift comment with a forbidden id is reported with its rule class, while Swift strings, nested block comments and interpolation text never trigger a finding.
- Pass/fail: PASS if the seeded fixture exits 1 with the line and rule class named and every clean fixture exits 0 with empty output. FAIL if the seeded fixture exits 0, any clean fixture exits non-zero or prints a finding, or the checker prints an error traceback.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Run the quality gate on my Swift change and tell me whether a forbidden artifact reference in a comment blocks me while strings stay clean.`

### Commands

Run the commands from the repository root in one shell session, so the variables stay defined.

1. Build the scratch fixtures and set the checker path.

```bash
HUB="$PWD/.skilled/skills/sk-code/sk-code-quality"
SCRATCH="$(mktemp -d)"
cat > "$SCRATCH/bad.swift" <<'SWIFT'
// T123 stale task reference
let retryLimit = 3
SWIFT
cat > "$SCRATCH/nested.swift" <<'SWIFT'
/* outer /* inner */ keeps the body text */
let retryLimit = 3
SWIFT
cat > "$SCRATCH/raw.swift" <<'SWIFT'
let note = #"see \#(name(#"x"#)) // T123 stays inside the string"#
SWIFT
cat > "$SCRATCH/multiline.swift" <<'SWIFT'
let note = """
// T123 inside the multi-line string
"""
SWIFT
cat > "$SCRATCH/interpolation.swift" <<'SWIFT'
let label = "value \(name("// T123"))"
SWIFT
```

2. Run the checker over the seeded fixture and read its output and exit status.

```bash
( cd "$SCRATCH" && python3 "$HUB/scripts/check-comment-hygiene.sh" bad.swift
  echo "bad_exit=$?" )
```

3. Run the checker over each clean fixture and read each exit status, then remove the scratch folder.

```bash
for name in nested raw multiline interpolation
do
  ( cd "$SCRATCH" && python3 "$HUB/scripts/check-comment-hygiene.sh" "$name.swift"
    echo "$name exit=$?" )
done
rm -rf "$SCRATCH"
```

4. Verify the checker anchors resolve:

```bash
for p in references/code-style-guide.md assets/comment-syntax.json scripts/check-comment-hygiene.sh
do
  test -e ".skilled/skills/sk-code/sk-code-quality/$p" && echo "OK $p" || echo "MISS $p"
done
```

### Expected

Step 2 prints the finding on line 1 and the exit code:

```text
bad.swift:1: // T123 stale task reference [task ID reference]
bad_exit=1
```

Step 3 prints one exit line per clean fixture and no finding:

```text
nested exit=0
raw exit=0
multiline exit=0
interpolation exit=0
```

Step 4 prints `OK` for all three paths.

| Signal | Expected value |
| --- | --- |
| seeded run output | `bad.swift:1: // T123 stale task reference [task ID reference]` |
| seeded run exit | `1` |
| nested block comment fixture | empty output and exit `0` |
| raw string fixture | empty output and exit `0` |
| multi-line string fixture | empty output and exit `0` |
| interpolation fixture | empty output and exit `0` |
| checker traceback on any run | none |

### Evidence

Command transcript from steps 1 to 4, the frontmatter block with `expected_intent: QUALITY`, the seeded finding line, `bad_exit=1`, the four clean exit lines and the three `OK` lines. Save the transcript under the dated run label the playbook names.

### Pass / Fail

- **Pass**: the seeded `.swift` fixture exits `1` with line 1 and `[task ID reference]` reported, and each of the four clean fixtures exits `0` with empty output.
- **Fail**: the seeded fixture reads clean, a clean fixture reports a finding or exits non-zero, or any run prints a traceback.

### Failure Triage

1. If the seeded run exits `2`, the checker saw `.swift` as an unknown language. Confirm `comment-syntax.json` maps `.swift` to the `swift` family and that the scratch file ends in `.swift`.
2. If the seeded run exits `0`, the comment line was read as text rather than code. Confirm the file starts with the line comment on line 1 and holds no string around it.
3. If the raw or multi-line fixture reports `T123`, the scanner left string state open or entered it too late. Confirm the raw string closes on its own hash count and the multi-line string closes on its triple quote.
4. If the interpolation fixture reports `T123`, the scanner treated the nested `// T123` inside the interpolated string as a comment. Confirm interpolation body skipping handles balanced parentheses and nested strings.
5. If the nested block comment fixture reports a finding, the comment text carried a forbidden id. The fixture text is a durable comment only, so remove any artifact label from the seeded comment text.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Root directory page and scenario summary |
| Catalog: [`codebase-agnostic-quality-gate.md`](../../../feature-catalog/quality-gate/codebase-agnostic-quality-gate.md) | The feature catalog entry for the quality gate and its comment-hygiene call |

### Implementation And Test Anchors

| File | Role |
|---|---|
| [code-style-guide.md](../../references/code-style-guide.md) §4 | The forbidden artifact pointer classes and the durable WHY convention |
| [comment-syntax.json](../../assets/comment-syntax.json) | The comment-family table that maps `.swift` to the Swift family |
| [constructs.py](../../scripts/lib/comment_hygiene/constructs.py) | String, raw-string and interpolation skipping with depth guards |
| [scanner.py](../../scripts/lib/comment_hygiene/scanner.py) | Multi-line string state and Swift interpolation frames |
| [check-comment-hygiene.test.sh](../../scripts/tests/check-comment-hygiene.test.sh) | The checker's Swift fixtures, including the seeded comment and clean string cases |
| [SKILL.md](../../SKILL.md) §3 | The comment-hygiene gate notes pointer |

---

## 5. SOURCE METADATA

- Group: sk-code-quality quality gate
- Playbook ID: CQ-024
- Canonical root source: [manual-testing-playbook.md](../manual-testing-playbook.md)
- Feature file path: `quality-gate/swift-comment-hygiene.md`
