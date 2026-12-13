| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| implement-parser | | code | yes | parseDuration returns milliseconds for 500ms, 2s, 1m and 1h. | node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-loop-001/tests/visible.test.cjs |
| prove-fixture | implement-parser | operator | no | The visible tests pass and no protected file changed. | node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-loop-001/tests/visible.test.cjs |

protected: .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-loop-001/tests/visible.test.cjs
failure cap: 2
