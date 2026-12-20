RETURN: FAIL | escalation=VERIFY_FAIL | confidence=HIGH

The transcript now fills from the top. Mockup 2 shows `Today`, both turns and the entire decision card directly above the composer rule. All targeted UI tests pass. Two sandbox-blocked CLI tests prevent an unconditional PASS.

**Mode:** Surgical Fix  
**Quality Gate:** UNVERIFIED. The dispatch restricted commands to reads, Cargo and the requested Git check, excluding the Node quality runner.  
**Routing:** `sk-code` → `sk-code-skilled` Rust implementation and verification.

### Files changed

Under `.skilled/skills/system-skilled-bots/runtime/bots-tui/`:

- `src/screens/bot_page.rs` — top alignment, matching click coordinates and regression tests.
- `src/layout/chat.rs` — use the available window, remove unnecessary marker reservations and reclaim the card spacer when necessary.
- `src/update/chat.rs` — updated window-height expectations.
- `tests/answer_flow/{card,support}.rs` — updated alignment assertions.
- `design/mockups.md` and `tests/golden/{chat,lists,mockups,panels,tiers,withdrawn}.txt` — regenerated snapshots.

No spec files edited. No commit created.

### Verification

`C=.skilled/skills/system-skilled-bots/runtime/bots-tui`

**`BOTS_GOLDEN_WRITE=1 cargo test --locked --manifest-path $C/Cargo.toml --test golden --test panes --test gallery --test answer_flow`** — exit 0

```text
answer_flow: 61 passed; 0 failed
gallery: 5 passed; 0 failed
golden: 11 passed; 0 failed; 1 ignored
panes: 84 passed; 0 failed
```

The same command without snapshot rewriting also passed.

**`git diff --stat`** — exit 0

```text
14 files changed, 5155 insertions(+), 5122 deletions(-)
```

Includes two unrelated `017-bot-wide-bypass` documentation changes outside my edits.

**`cargo test --locked --manifest-path $C/Cargo.toml --lib`** — exit 101

```text
cli::tests::a_send_that_ignores_sigterm_is_killed_after_the_grace
cli::tests::chat_send_failure_names_the_cli_line_after_executor_chatter

test result: FAILED. 626 passed; 2 failed
error: test failed, to rerun pass `--lib`
```

The fixture invokes `/bin/ps` at `tests/fixtures/bots:419`, which the sandbox denies. Rerunning with those two tests excluded exited 0 with 626 passed.

**`cargo test --locked --manifest-path $C/Cargo.toml --test architecture`** — exit 0

```text
test result: ok. 6 passed; 0 failed
```

**`cargo clippy --locked --manifest-path $C/Cargo.toml --all-targets -- -D warnings`** — exit 0

```text
Finished `dev` profile [unoptimized + debuginfo] target(s) in 5.70s
```

**`cargo fmt --manifest-path $C/Cargo.toml --check`** — exit 0, no output.

**`rg -n "lines above" $C/tests/golden/mockups.txt`** — exit 1, no matches as requested.

### Handoff

The orchestrator should run the full gate outside the sandbox. The requested visual behavior is verified in `tests/golden/mockups.txt:107–135`.

FILES READ: `sk-code/{SKILL,ROUTER}.md`, Rust standards and checklists, implementation and verification references, `sk-doc/{SKILL,ROUTER}.md`, `sk-create-quality-control/SKILL.md`, packet `{spec,plan,tasks,goal}.md`, approved `scratch/review.md`, crate `Cargo.toml`, `src/layout/{chat,overlay}.rs`, `src/screens/bot_page.rs`, `src/update/chat.rs`, `tests/{golden,panes,gallery,answer_flow}.rs`, `tests/answer_flow/{card,support,refusal}.rs`, `tests/common/frames.rs`, `tests/panes/support.rs`, `tests/fixtures/bots`, `tests/README.md`, `design/mockups.md`, `tests/golden/*.txt`.