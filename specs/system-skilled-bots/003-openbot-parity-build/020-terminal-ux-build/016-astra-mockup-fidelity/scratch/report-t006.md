RETURN: FAIL | escalation=VERIFY_FAIL | confidence=LOW

## Code Implementation Result

**Mode:** Surgical Fix  
**Verification:** FAIL  
**Quality Gate:** NOT RUN | p0_blocking=unknown | unverified=quality-gate.cjs

The heading change is on disk. Counts share their title’s ink, open groups align without a marker and folded groups retain `▸ `. All four heading unit tests pass.

**Files changed** under `.skilled/skills/system-skilled-bots/runtime/bots-tui/`

- `src/components/group_heading.rs`
- `tests/golden/{chat,lists,mockups,panels,tiers,withdrawn}.txt`

### Verification

Commands ran from the repository root with `C=.skilled/skills/system-skilled-bots/runtime/bots-tui`.

- `BOTS_GOLDEN_WRITE=1 cargo test --locked --manifest-path C/Cargo.toml --test golden --test panes --test gallery --test answer_flow`  
  Exit **101**. `error: test failed, to rerun pass --test answer_flow`
- `git diff --stat`  
  Exit **0**. Final output `7 files changed, 623 insertions(+), 825 deletions(-)`
- `cargo test --locked --manifest-path C/Cargo.toml --lib`  
  Exit **101**. `628 passed; 2 failed` Both failures involve the sandbox’s `/bin/ps` restriction.
- `cargo test --locked --manifest-path C/Cargo.toml --test architecture`  
  Exit **0**. `6 passed; 0 failed`
- `cargo clippy --locked --manifest-path C/Cargo.toml --all-targets -- -D warnings`  
  Exit **0**. `Finished dev profile [unoptimized + debuginfo] target(s) in 1.92s`
- `cargo fmt --manifest-path C/Cargo.toml --check`  
  Exit **0**. No output.

Separately, golden and gallery passed with 16 tests and one ignored. Panes returned 83 passed and one failed.

### Remaining blockers

- `design/mockups.md:544` expects `▾ DONE  2`.
- `tests/panes/panel.rs:279` explicitly expects `▾ DONE`.

Both files fall outside the packet’s frozen file list. I left them unchanged. The Node quality runner was outside the dispatch’s command allowlist.

**Routing:** `sk-code` → SKILLED Rust → implementation and verification, using the Rust standards, universal checklist and Rust checklists.

The orchestrator needs to reconcile the two stale expectations and run the unrestricted gate. No commit was made.

FILES READ: Packet `spec.md`, `plan.md`, `tasks.md`, `goal.md`, sk-code hub, router, registry, shared workflow references, Rust standards and checklists, sk-doc routing references, `src/components/{group_heading,mod}.rs`, `src/state/attention.rs`, `src/screens/bot_panel.rs`, `src/style/sheet.rs`, `tests/answer_flow/{support,refusal}.rs`, `tests/common/frames.rs`, `tests/panes/panel.rs`, `tests/fixtures/bots`, `tests/golden/*.txt`, `design/mockups.md`, `design/write-frames.sh`.