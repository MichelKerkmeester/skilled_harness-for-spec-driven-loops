RETURN: FAIL | escalation=VERIFY_FAIL | confidence=LOW

## Code Implementation Result

**Mode:** Surgical Fix  
**Verification:** FAIL  
**Quality Gate:** NOT RUN. The dispatch restricted shell commands to reads, Cargo and the specified verification commands.

Implemented the 64-column cap and card surface fill. Selection stays inside the borders. All 11 question-card tests passed, including the new cell-level test across five display modes.

**Files changed** under `.skilled/skills/system-skilled-bots/runtime/bots-tui/`

- `src/components/question_card.rs`
- `src/layout/overlay.rs`
- `design/mockups.md`
- `tests/golden/{chat,mockups,panels,tiers,withdrawn}.txt`

### Verification

The requested golden command exited **101**. A rerun with `--no-fail-fast` regenerated all snapshots and confirmed the fill sweep passed.

```text
test dl_sweep_every_recorded_state_keeps_its_cells ... ok
error: 1 target failed:
    `--test chat`
```

The four other integration targets passed independently, with 160 tests passing and one ignored.

The crate gate exited **1**.

```text
passed 626 failed 2 test_rc=101
```

Both CLI failures and the chat failure trace to the fixture at `tests/fixtures/bots:419`, where the sandbox denies `/bin/ps` with `Operation not permitted`. I left those tests unchanged.

**Golden diff caveat:** The narrower card also changes wrapping in long-question fixtures, moving the day heading and updating scroll counts in `panels.txt:2491,2622`. I cannot confirm that exclusively card rows changed.

The remaining action is to rerun the crate gate in an environment permitting `/bin/ps`. No commit was made.

FILES READ: `sk-code/{SKILL.md,ROUTER.md}`, `sk-code/shared/references/{workflow-implement,workflow-verify,universal/{scope-discipline,prevent-overengineering,evidence-and-proof}}.md`, Rust formatting and build guidance, `sk-doc/{SKILL.md,ROUTER.md}` and validation references, packet `{goal,spec,plan,tasks}.md`, `crate-gate.sh`, crate `src/{components/{question_card,pane_frame},layout/{overlay,chat},style/{look,sheet},screens/{bot_page,mod},cli/mod}.rs`, `design/{mockups.md,write-frames.sh}`, `tests/{golden,panes,chat,gallery,answer_flow/support,common/frames,chat/flow}.rs`, `tests/fixtures/bots`, `tests/golden/*.txt`.