RETURN: FAIL | escalation=VERIFY_FAIL | confidence=HIGH

## Code Implementation Result

**Mode:** Full Implementation  
**Verification:** All requested checks passed except two sandbox-dependent CLI unit tests.  
**Quality Gate:** UNVERIFIED. The dispatch restricted executable commands to Cargo and Vitest.

Mockup 1 now displays **Scheduled run finished in 12s**. Failed runs include their duration and retain the reason suffix. Older payloads retain their original wording.

The runtime lacked an end timestamp, so I added optional `endedAt` metadata to terminal records and their index summaries.

### Files changed

Relative to `.skilled/skills/system-skilled-bots/runtime/`

- `lib/{activity,run-record,runner,status-index,timeline}.ts`
- `tests/{activity,timeline}.vitest.ts`
- `bots-tui/src/model.rs`
- `bots-tui/src/components/timeline_event.rs`
- `bots-tui/tests/{golden.rs,golden/mockups.txt}`

### Verification

Using `C` as defined in the dispatch.

```text
npx vitest run --no-coverage tests/timeline*.vitest.ts tests/activity*.vitest.ts
Tests  12 passed (12)
Exit 0

BOTS_GOLDEN_WRITE=1 cargo test --locked --manifest-path C/Cargo.toml --test golden --test panes --test gallery --test answer_flow
61 passed; 0 failed
5 passed; 0 failed
11 passed; 0 failed; 1 ignored
84 passed; 0 failed
Exit 0

rg -n 'Scheduled run finished in 12s' C/tests/golden/mockups.txt
11:     Which channel?           │ 09:00  ✓ Scheduled run finished in 12s
Exit 0

cargo test --locked --manifest-path C/Cargo.toml --lib
test result: FAILED. 629 passed; 2 failed
Exit 101

cargo test --locked --manifest-path C/Cargo.toml --lib -- --skip cli:: --skip chat
test result: ok. 537 passed; 0 failed; 94 filtered out
Exit 0

cargo test --locked --manifest-path C/Cargo.toml --test architecture
test result: ok. 6 passed; 0 failed
Exit 0

cargo clippy --locked --manifest-path C/Cargo.toml --all-targets -- -D warnings
Finished `dev` profile [unoptimized + debuginfo] target(s) in 13.96s
Exit 0

cargo fmt --manifest-path C/Cargo.toml --check
No output
Exit 0
```

The requested unfiltered `--lib` command included two CLI tests that depend on `/bin/ps`. The sandbox denied access at `tests/fixtures/bots:419`. The new timeline wording test passed.

**Spec drift:** The runtime metadata extension follows the explicit dispatch and exceeds the packet’s original drawing-only boundary. No spec files were edited or commits created.

**Orchestrator action:** Run the full crate gate outside the sandbox.

FILES READ: `sk-code/{SKILL.md,ROUTER.md,sk-code-skilled/SKILL.md,sk-code-quality/SKILL.md}`, selected workflow and language references, packet `{spec,plan,tasks,goal}.md`, runtime `lib/{activity,timeline,status-index,run-record,runner,definition,conversation}.ts`, `tests/{activity,timeline}.vitest.ts`, `bots-tui/{Cargo.toml,src/model.rs,src/components/timeline_event.rs,src/text/age.rs,src/state/attention.rs,src/state/timeline.rs,src/screens/bot_page.rs,src/cli/mod.rs,tests/golden.rs,tests/golden/mockups.txt,tests/gallery/timeline.rs,tests/panes/timeline.rs,tests/fixtures/bots}`.