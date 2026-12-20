RETURN: FAIL | escalation=VERIFY_FAIL | confidence=HIGH

## Code Implementation Result

**Mode:** Surgical Fix  
**Verification:** FAIL, two sandbox-dependent CLI unit tests  
**Quality Gate:** UNVERIFIED | p0_blocking=unknown | unverified=Node quality runner

Both ink fixes are implemented. Every footer key uses text ink, with bold reserved for the first key. Schedule values use secondary ink. The golden diff contains only style records, preserving glyphs and columns.

### Files changed

Under `.skilled/skills/system-skilled-bots/runtime/bots-tui/`:

- `src/components/footer_keys.rs` and `src/components/schedule_line.rs`
- `src/style/look.rs` and `src/style/sheet.rs`
- `tests/gallery.rs` and `tests/render_keys.rs`
- `tests/golden/tiers.txt` and `tests/golden/withdrawn.txt`

### Verification

Commands use `C` as the crate path above.

- `BOTS_GOLDEN_WRITE=1 cargo test --locked --manifest-path C/Cargo.toml --test golden --test panes --test gallery --test answer_flow` — **exit 0**
  - `answer_flow`: 61 passed
  - `gallery`: 5 passed
  - `golden`: 11 passed, 1 ignored
  - `panes`: 84 passed
- `git diff --stat` — **exit 0**
  - `8 files changed, 374 insertions(+), 187 deletions(-)`
- `cargo test --locked --manifest-path C/Cargo.toml --lib` — **exit 101**
  - `test result: FAILED. 628 passed; 2 failed`
  - `error: test failed, to rerun pass --lib`
- `cargo test --locked --manifest-path C/Cargo.toml --test architecture` — **exit 0**
  - `test result: ok. 6 passed; 0 failed`
- `cargo clippy --locked --manifest-path C/Cargo.toml --all-targets -- -D warnings` — **exit 0**
  - `Finished dev profile [unoptimized + debuginfo] target(s) in 2.50s`
- `cargo fmt --manifest-path C/Cargo.toml --check` — **exit 0**, no output.

Additional checks passed. The focused footer rendering test passed, the library suite excluding CLI and chat passed 548 tests and `git diff --check` exited 0.

**First failing assertion:** `src/cli/mod.rs:946` received `/bin/ps: Operation not permitted`. The second failure at `src/cli/mod.rs:837` lacked the fixture process-group log.

**Not checked:** The Node quality runner was outside the dispatch command allowlist. The full crate gate remains with the orchestrator as requested.

**Routing:** `sk-code` → SKILLED Rust, implementation and verification, using `sk-code-skilled/references/rust/` and `sk-code-skilled/assets/checklists/rust-checklist/`.

No spec files changed. No commit created. The orchestrator needs to run the unrestricted verification gate.

FILES READ: `spec.md`, `plan.md`, `tasks.md`, `goal.md`, `sk-code/SKILL.md`, `sk-code/ROUTER.md`, `shared/references/stack-detection.md`, Rust guidance and checklists, `src/components/footer_keys.rs`, `src/components/schedule_line.rs`, `src/style/look.rs`, `src/style/sheet.rs`, `src/cli/mod.rs`, `tests/gallery.rs`, `tests/render_keys.rs`, `tests/golden/tiers.txt`, `tests/golden/withdrawn.txt`.