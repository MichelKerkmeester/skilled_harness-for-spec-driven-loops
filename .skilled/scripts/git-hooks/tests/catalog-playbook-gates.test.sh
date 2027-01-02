#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: CATALOG AND PLAYBOOK GATE TESTS
# ───────────────────────────────────────────────────────────────
# Test harness for the pre-commit feature-catalog and manual-testing-playbook gates.
#
# Runs entirely inside a throwaway git repo carrying a fixture skill and stub
# checkers, so it never touches the real clone's index or the operator's global git
# config. The gate is exercised through the real hook file beside this test, so a
# change to the block is covered here even when nobody remembers to update this
# harness.
#
# Each gate is a cheap path test plus one call: the hook runs its tool as
# `check --staged --new`, and the tool selects the packages with a staged file and
# judges the staged content against HEAD itself. The stubs honor that contract.
# A stub logs every invocation to STUB_CALL_LOG, so a case proves a tool ran or did
# not run, not just what the log says. The catalog stub reports an added FAULT line
# in a catalog file, and an added line that names a feature catalog in a playbook
# file, because a new scenario that names a feature adds a catalog fault. The
# playbook stub reports an added FAULT line in a playbook file. The other sub-gates
# are silenced through their own bypass flags.
#
# Exit 0 = all pass, 1 = any failure.
set -uo pipefail

# git resolves its repository from these in preference to -C/cwd. Clear them so the
# fixture stays hermetic even when the caller sits inside a worktree.
unset GIT_DIR GIT_WORK_TREE GIT_COMMON_DIR GIT_INDEX_FILE GIT_OBJECT_DIRECTORY \
      GIT_ALTERNATE_OBJECT_DIRECTORIES GIT_CONFIG GIT_CONFIG_SYSTEM \
      GIT_CONFIG_COUNT GIT_NAMESPACE GIT_CEILING_DIRECTORIES

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
REPO_ROOT="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel)"
HOOK="$(cd "$SCRIPT_DIR/.." && pwd -P)/pre-commit"

PASS=0; FAIL=0
export GIT_CONFIG_GLOBAL=/dev/null
# Every other gate stays off; a case names the one gate it exercises and nothing else.
export SPECKIT_SKIP_COMMENT_HYGIENE=1 SPECKIT_SKIP_MIRROR_PARITY=1 \
       SPECKIT_SKIP_CARD_SYNC=1 SPECKIT_SKIP_MCP_MUTATION_CLASS=1 \
       SPECKIT_SKIP_DOC_MODEL_VALIDATE=1 SPECKIT_SKIP_SKILL_AUTHORING=1 \
       SPECKIT_SKIP_DOC_VERSION_BUMP=1 SPECKIT_SKIP_README_MANIFEST=1 \
       SPECKIT_SKIP_CHANGELOG_LAYOUT=1 SPECKIT_SKIP_PHRASE_LINT=1 \
       SPECKIT_SKIP_ROUTE_REMINT=1 SPECKIT_SKIP_SPEC_REMINT=1 \
       SPECKIT_SKIP_CONTRACT_RECOMPILE=1

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
export STUB_CALL_LOG="$TMP/calls.log"

HUB=hub-a
CAT_REL=".skilled/skills/$HUB/references/feature-catalog/feature-catalog.md"
PB_REL=".skilled/skills/$HUB/manual-testing-playbook/manual-testing-playbook.md"
SC_REL=".skilled/skills/$HUB/manual-testing-playbook/scenarios/s1.md"
CAT_TOOL_REL=".skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py"
PB_TOOL_REL=".skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs"

write_stubs() {
  # Stub catalog checker: honors `check --staged --new` and nothing else, selects the
  # packages with a staged file itself, and reports the faults the staged change adds.
  cat > "$TMP/$CAT_TOOL_REL" <<'STUB'
#!/usr/bin/env python3
import os
import subprocess
import sys


def git(*args):
    return subprocess.run(['git', *args], capture_output=True, text=True).stdout


with open(os.environ['STUB_CALL_LOG'], 'a') as log:
    log.write('catalog\n')

if sorted(sys.argv[1:]) != ['--new', '--staged', 'check']:
    print('usage: catalog.py check --staged --new', file=sys.stderr)
    sys.exit(2)

staged = [rel for rel in git('diff', '--cached', '--name-only', '-z').split('\0') if rel]
skills = '.skilled/skills'
packages = []
if os.path.isdir(skills):
    for name in sorted(os.listdir(skills)):
        if os.path.isdir(os.path.join(skills, name, 'references', 'feature-catalog')):
            packages.append(f'{skills}/{name}/')
selected = [p for p in packages if any(rel.startswith(p) for rel in staged)]

faults = []
current = ''
for line in git('diff', '--cached', '--unified=0', '--').splitlines():
    if line.startswith('+++ b/'):
        current = line[6:]
    elif line.startswith('+') and not line.startswith('+++') \
            and any(current.startswith(p) for p in selected):
        if '/references/feature-catalog/' in current and 'FAULT' in line:
            faults.append(current)
        elif '/manual-testing-playbook/' in current and 'feature-catalog' in line:
            faults.append(current)
for path in faults:
    print(f'{path}: stub catalog fault | fix: edit the file')
sys.exit(1 if faults else 0)
STUB
  # Stub playbook checker: same contract, over the playbook files of the package.
  cat > "$TMP/$PB_TOOL_REL" <<'STUB'
#!/usr/bin/env node
const fs = require('fs');
const { execFileSync } = require('child_process');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });

fs.appendFileSync(process.env.STUB_CALL_LOG, 'playbook\n');

if (process.argv.slice(2).sort().join(' ') !== '--new --staged check') {
  console.error('usage: playbook.cjs check --staged --new');
  process.exit(2);
}

const staged = git('diff', '--cached', '--name-only', '-z').split('\0').filter(Boolean);
const skills = '.skilled/skills';
const packages = [];
if (fs.existsSync(skills)) {
  for (const name of fs.readdirSync(skills).sort()) {
    if (fs.existsSync(`${skills}/${name}/manual-testing-playbook`)) packages.push(`${skills}/${name}/`);
  }
}
const selected = packages.filter((p) => staged.some((rel) => rel.startsWith(p)));

const faults = [];
let current = '';
for (const line of git('diff', '--cached', '--unified=0', '--').split('\n')) {
  if (line.startsWith('+++ b/')) current = line.slice(6);
  else if (line.startsWith('+') && !line.startsWith('+++') && selected.some((p) => current.startsWith(p))) {
    if (current.includes('/manual-testing-playbook/') && line.includes('FAULT')) faults.push(current);
  }
}
for (const path of faults) console.log(`${path}: stub playbook fault | fix: edit the file`);
process.exit(faults.length ? 1 : 0);
STUB
}

setup_fixture() {
  rm -rf "$TMP"; mkdir -p "$TMP"
  git -C "$TMP" init -q
  git -C "$TMP" config core.hooksPath /dev/null
  # The hooks run tree scripts only for their own checkout or a repo that opts in locally.
  git -C "$TMP" config skilled.trustRepoHooks true
  git -C "$TMP" config user.email t@example.com
  git -C "$TMP" config user.name test
  mkdir -p "$TMP/.skilled/skills/system-spec-kit" \
           "$(dirname "$TMP/$CAT_TOOL_REL")" \
           "$(dirname "$TMP/$PB_TOOL_REL")" \
           "$(dirname "$TMP/$CAT_REL")" \
           "$TMP/.skilled/skills/$HUB/manual-testing-playbook/scenarios"
  echo "sentinel" > "$TMP/.skilled/skills/system-spec-kit/SKILL.md"
  echo "hub skill" > "$TMP/.skilled/skills/$HUB/SKILL.md"
  echo "scenario one" > "$TMP/$SC_REL"
  write_stubs
  printf 'version: 1.0.0.0\n# catalog\nrow one\n' > "$TMP/$CAT_REL"
  printf 'version: 1.0.0.0\n# playbook\nThis category covers 1 scenarios.\n' > "$TMP/$PB_REL"
  git -C "$TMP" add -A >/dev/null
  git -C "$TMP" commit -qm init
}

# Run the real hook inside the fixture. Prints nothing; the caller reads $? and the log.
# Extra arguments are environment assignments for this run only.
run_hook() { ( cd "$TMP" && env "$@" bash "$HOOK" >"$TMP/out.log" 2>&1 ); }

check() { # check <label> <expected-rc> <actual-rc> [<substring the log must contain>]
  local label="$1" want="$2" got="$3" needle="${4:-}"
  if [[ "$got" != "$want" ]]; then
    echo "FAIL  $label: expected rc $want, got $got"; sed 's/^/        /' "$TMP/out.log" | tail -5
    FAIL=$((FAIL + 1)); return
  fi
  if [[ -n "$needle" ]] && ! grep -q "$needle" "$TMP/out.log"; then
    echo "FAIL  $label: log did not contain '$needle'"; sed 's/^/        /' "$TMP/out.log" | tail -5
    FAIL=$((FAIL + 1)); return
  fi
  echo "PASS  $label"; PASS=$((PASS + 1))
}

check_absent() { # check_absent <label> <substring the log must not contain>
  local label="$1" needle="$2"
  if grep -q "$needle" "$TMP/out.log"; then
    echo "FAIL  $label: log contained '$needle'"; sed 's/^/        /' "$TMP/out.log" | tail -5
    FAIL=$((FAIL + 1)); return
  fi
  echo "PASS  $label"; PASS=$((PASS + 1))
}

check_call() { # check_call <label> <tool name the call log must contain, or empty for none>
  local label="$1" want="$2" got=""
  [[ -f "$STUB_CALL_LOG" ]] && got="$(sort -u "$STUB_CALL_LOG" | tr '\n' ' ')"
  if [[ "$want" == "" && -n "$got" ]] || [[ "$want" != "" && "$got" != *"$want"* ]]; then
    echo "FAIL  $label: expected calls '$want', got '$got'"
    FAIL=$((FAIL + 1)); return
  fi
  echo "PASS  $label"; PASS=$((PASS + 1))
}

check_no_call() { # check_no_call <label> <tool name the call log must not contain>
  local label="$1" name="$2" got=""
  [[ -f "$STUB_CALL_LOG" ]] && got="$(cat "$STUB_CALL_LOG")"
  if [[ "$got" == *"$name"* ]]; then
    echo "FAIL  $label: call log contained '$name'"
    FAIL=$((FAIL + 1)); return
  fi
  echo "PASS  $label"; PASS=$((PASS + 1))
}

# ── 1. nothing of a package staged: no gate fires and no tool runs ──
setup_fixture
echo "unrelated" > "$TMP/notes.md"; git -C "$TMP" add notes.md
run_hook; RC=$?
check "no package staged passes" 0 "$RC"
check_absent "no package staged names no catalog gate" "gate:catalog"
check_absent "no package staged names no playbook gate" "gate:playbook"
check_call "no package staged runs no tool" ""

# ── 2. a fault the staged content adds blocks, naming gate, file, Next and Bypass ──
setup_fixture
printf 'version: 1.0.0.0\n# catalog\nrow one\nFAULT row\n' > "$TMP/$CAT_REL"
git -C "$TMP" add -A
run_hook; RC=$?
check "a planted catalog fault blocks" 1 "$RC" "gate:catalog"
check "the catalog refusal names the faulty file" 1 "$RC" "feature-catalog.md"
check "the catalog refusal carries a Next line" 1 "$RC" "Next:"
check "the catalog refusal carries its Bypass line" 1 "$RC" "Bypass: SPECKIT_SKIP_CATALOG_CHECK"
check_call "the catalog gate ran its tool" "catalog"

# ── 3. a fault HEAD already has does not block an unrelated edit ──
setup_fixture
printf 'version: 1.0.0.0\n# catalog\nrow one\nFAULT old row\n' > "$TMP/$CAT_REL"
git -C "$TMP" add -A; git -C "$TMP" commit -qm "older fault"
printf 'version: 1.0.0.0\n# catalog\nrow one edited\nFAULT old row\n' > "$TMP/$CAT_REL"
git -C "$TMP" add -A
run_hook; RC=$?
check "a fault HEAD already has does not block" 0 "$RC"
check_absent "the older fault is not reported as new" "BLOCKED"

# ── 4. a clean catalog change passes ──
setup_fixture
printf 'version: 1.0.0.0\n# catalog\nrow one edited\n' > "$TMP/$CAT_REL"
git -C "$TMP" add -A
run_hook; RC=$?
check "a clean catalog change passes" 0 "$RC"
check_call "the clean catalog change ran the catalog tool" "catalog"

# ── 5. the playbook gate behaves the same way ──
setup_fixture
printf 'version: 1.0.0.0\n# playbook\nFAULT sentence\n' > "$TMP/$PB_REL"
git -C "$TMP" add -A
run_hook; RC=$?
check "a planted playbook fault blocks" 1 "$RC" "gate:playbook"
check "the playbook refusal names the faulty file" 1 "$RC" "manual-testing-playbook.md"
check "the playbook refusal carries a Next line" 1 "$RC" "Next:"
check "the playbook refusal carries its Bypass line" 1 "$RC" "Bypass: SPECKIT_SKIP_PLAYBOOK_CHECK"

setup_fixture
printf 'version: 1.0.0.0\n# playbook\nFAULT old sentence\n' > "$TMP/$PB_REL"
git -C "$TMP" add -A; git -C "$TMP" commit -qm "older fault"
printf 'version: 1.0.0.0\n# playbook\nedited sentence\nFAULT old sentence\n' > "$TMP/$PB_REL"
git -C "$TMP" add -A
run_hook; RC=$?
check "a playbook fault HEAD already has does not block" 0 "$RC"

setup_fixture
printf 'version: 1.0.0.0\n# playbook\nedited sentence\n' > "$TMP/$PB_REL"
git -C "$TMP" add -A
run_hook; RC=$?
check "a clean playbook change passes" 0 "$RC"
check_call "the clean playbook change ran both tools" "playbook"

# ── 6. a staged playbook path runs the catalog gate too ──
# A new scenario that names a feature adds a catalog fault, so the catalog gate must
# fire on a playbook path and refuse it.
setup_fixture
printf 'scenario one\nSee [the feature](../../references/feature-catalog/feature-catalog.md).\n' > "$TMP/$SC_REL"
git -C "$TMP" add -A
run_hook; RC=$?
check "a scenario naming a feature blocks at the catalog gate" 1 "$RC" "gate:catalog"
check "the catalog refusal names the scenario file" 1 "$RC" "s1.md"

# ── 7. each bypass lets its own fault through ──
setup_fixture
printf 'version: 1.0.0.0\n# catalog\nrow one\nFAULT row\n' > "$TMP/$CAT_REL"
git -C "$TMP" add -A
run_hook SPECKIT_SKIP_CATALOG_CHECK=1; RC=$?
check "the catalog bypass lets its fault through" 0 "$RC"
check_absent "the bypassed catalog gate names no block" "gate:catalog"
check_call "the bypassed catalog gate runs no tool" ""

setup_fixture
printf 'version: 1.0.0.0\n# playbook\nFAULT sentence\n' > "$TMP/$PB_REL"
git -C "$TMP" add -A
run_hook SPECKIT_SKIP_PLAYBOOK_CHECK=1; RC=$?
check "the playbook bypass lets its fault through" 0 "$RC"
check_absent "the bypassed playbook gate names no block" "gate:playbook"
check_call "the catalog gate still ran on the playbook path" "catalog"
check_no_call "the bypassed playbook gate runs no tool" "playbook"

# ── 8. a missing tool blocks only a repository that stages its package ──
setup_fixture
rm "$TMP/$CAT_TOOL_REL" "$TMP/$PB_TOOL_REL"
echo "unrelated" > "$TMP/notes.md"; git -C "$TMP" add notes.md
run_hook; RC=$?
check "no package staged passes with both tools missing" 0 "$RC"
check_call "no package staged runs no tool with the tools missing" ""

setup_fixture
rm "$TMP/$CAT_TOOL_REL"
printf 'version: 1.0.0.0\n# catalog\nrow one edited\n' > "$TMP/$CAT_REL"
git -C "$TMP" add -A
run_hook; RC=$?
check "a missing catalog tool blocks a staged package" 1 "$RC" "gate:catalog"
check "the missing-tool refusal names the tool" 1 "$RC" "catalog.py"

setup_fixture
rm "$TMP/$PB_TOOL_REL"
printf 'version: 1.0.0.0\n# playbook\nedited sentence\n' > "$TMP/$PB_REL"
git -C "$TMP" add -A
run_hook; RC=$?
check "a missing playbook tool blocks a staged package" 1 "$RC" "gate:playbook"
check "the missing-tool refusal names the tool" 1 "$RC" "playbook.cjs"

# ── 9. a deletion runs the gate, so a removed page is judged ──
setup_fixture
git -C "$TMP" rm -q "$CAT_REL"
run_hook; RC=$?
check "a deleted catalog page passes when it adds no fault" 0 "$RC"
check_call "a deleted catalog page still runs the catalog tool" "catalog"

setup_fixture
git -C "$TMP" rm -q "$SC_REL"
run_hook; RC=$?
check "a deleted scenario passes when it adds no fault" 0 "$RC"
check_call "a deleted scenario runs the catalog tool" "catalog"
check_call "a deleted scenario runs the playbook tool" "playbook"

# ── 10. the gate and CI call the same tool and command ──
# One tool path and one subcommand on both sides: the hook names the tool through
# SOURCE_ROOT and runs it with check --staged --new, and the workflow line names the
# same path with check --all. A drift between them fails here.
same_command() { # same_command <label> <hook var> <workflow file> <tool basename>
  local label="$1" var="$2" wf="$3" base="$4" rel line needle
  rel="$(grep -m1 "$var=" "$HOOK")"
  rel="${rel#*\"}"; rel="${rel%\"*}"
  rel="${rel#\$SOURCE_ROOT/}"
  line="$(grep -m1 "^[^#]*$base check --all" "$REPO_ROOT/.github/workflows/$wf")"
  if [[ -z "$rel" || -z "$line" ]]; then
    echo "FAIL  $label: the hook or the workflow names no $base check command"
    echo "        hook var: $rel"; echo "        workflow line: $line"
    FAIL=$((FAIL + 1)); return
  fi
  case "$line" in
    *"$rel"*) ;;
    *)
      echo "FAIL  $label: CI names a different tool path than the hook"
      echo "        hook: $rel"; echo "        ci:   $line"
      FAIL=$((FAIL + 1)); return
      ;;
  esac
  needle="\"\$$var\" check --staged --new"
  if ! grep -qF "$needle" "$HOOK"; then
    echo "FAIL  $label: the hook never runs $var with check --staged --new"
    FAIL=$((FAIL + 1)); return
  fi
  echo "PASS  $label"; PASS=$((PASS + 1))
}

same_command "gate and CI call the same catalog command" \
  CATALOG_CHECK_TOOL sk-doc-script-tests.yml catalog.py
same_command "gate and CI call the same playbook command" \
  PLAYBOOK_CHECK_TOOL playbook-operator-contract.yml playbook.cjs

echo
echo "catalog/playbook gates: $PASS passed, $FAIL failed"
[[ "$FAIL" -eq 0 ]]
