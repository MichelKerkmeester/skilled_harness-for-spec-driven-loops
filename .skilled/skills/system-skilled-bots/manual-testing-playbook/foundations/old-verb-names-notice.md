---
title: "BOT-203 -- An old read name prints one notice and the same rows"
description: "This scenario validates the verb aliases for `BOT-203`. It focuses on `bots status` and `bots activity` printing one stderr line that names `bots list`, the same stdout as before, no notice under `--json`, and bare `bots` printing the list when piped."
version: 1.0.2.0
---

# BOT-203 -- An old read name prints one notice and the same rows

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-203`.

---

## 1. OVERVIEW

`bots list` replaced four reads, and the old names keep working. Typed by hand, an old name prints one line on stderr naming its new verb and its rows exactly as before. Under `--json` it prints no notice, so a script or the screen reading the document sees nothing new. Bare `bots` with its output piped prints what `bots list` prints.

### Why This Matters

Scripts, notes and muscle memory carry the old names. A rename that broke them, or that wrote a notice into a JSON document, would cost more than the shorter help saves.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-203` and confirm the expected signals without contradictory evidence.

- Objective: Prove an old read name prints one stderr notice and unchanged stdout, `--json` prints no notice, and piped bare `bots` matches `bots list`.
- Real user request: `I still type bots status out of habit. Does that keep working?`
- Prompt: `I still type bots status out of habit. Does that keep working?`
- Expected execution process: build a world with one bot, read `status` and `activity` with stderr apart from stdout, read `status --json`, compare bare `bots` with `bots list`, then remove the world.
- Expected signals: `status` prints `bots: 'status' is now 'bots list'; the old name keeps working` on stderr and exits 0; `activity` prints the same line with `'activity'`. `status --json` prints no `is now` line. Bare `bots` piped prints the same stdout as `bots list`.
- Desired user-visible outcome: the old name works, says once what replaced it, and never pollutes a JSON read.
- Pass/fail: PASS if every signal holds. FAIL if an old name prints no notice or more than one, a notice reaches stdout or `--json`, or bare `bots` differs from `bots list`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `I still type bots status out of habit. Does that keep working?`

### Commands

Run from the repository root in a POSIX shell.

```bash
# 1. Build a throwaway world with one manual bot.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-alias" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-alias\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\n---\nSay hello.\n' > "$W/checkout/bots/pb-alias/BOT.md"
pbots() {
  SKILLED_BOTS_STATE_ROOT="$W/state" HOME="$W/acct" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"
}
# 2. Read the old names with stderr kept apart, then the JSON form, then bare bots.
pbots status 2> "$W/status.err"; echo "exit=$?"; cat "$W/status.err"
pbots activity 2> "$W/activity.err" > /dev/null; echo "exit=$?"; cat "$W/activity.err"
pbots status --json 2>&1 >/dev/null | grep -c "is now"
pbots | cat > "$W/bare.out"; pbots list > "$W/list.out"; cmp "$W/bare.out" "$W/list.out"; echo "same=$?"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots
```

### Expected

- The status rows, `exit=0`, then `bots: 'status' is now 'bots list'; the old name keeps working`.
- `exit=0`, then `bots: 'activity' is now 'bots list'; the old name keeps working`.
- `0`, because the JSON read printed no notice.
- `same=0`, because bare `bots` piped printed what `bots list` printed.

### Evidence

Both stderr files, the JSON notice count and the `cmp` result.

### Pass / Fail

- **Pass**: one notice per old name, none under `--json`, and `same=0`.
- **Fail**: a missing or doubled notice, a notice under `--json`, or bare `bots` differing from `bots list`.
- **Skip**: only when node, git or the SQLite binding is unavailable, naming that blocker.

### Failure Triage

1. No notice: read `VERB_ALIASES` and `aliasNotice` in `.skilled/bin/bots.cjs`.
2. A notice under `--json`: `aliasNotice` must return null when `--json` or `--with` is given.
3. Bare `bots` opened the screen: stdout was a terminal; pipe it as the command does.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `foundations/old-verb-names-notice.md` | Canonical per-feature execution contract |
| [../../feature-catalog/foundations/cli-short-help-and-aliases.md](../../feature-catalog/foundations/cli-short-help-and-aliases.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | The alias table, the notice and bare `bots` |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-verb-aliases.vitest.ts` | Automated alias, silence and bare-verb coverage |

---

## 5. SOURCE METADATA

- Group: Foundations
- Playbook ID: BOT-203
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `foundations/old-verb-names-notice.md`
