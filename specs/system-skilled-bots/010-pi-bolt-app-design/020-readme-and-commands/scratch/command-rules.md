# Rules for commands beside the four bots commands

Rules from `sk-create-command/SKILL.md`, steps 6 to 13. Lengths were measured on 2026-12-27.

| Rule | create | run | schedule | status |
|---|---|---|---|---|
| Description on one line, starts with a verb, 110 characters or fewer | Yes, 99 | Yes, 109 | Yes, 107 | Yes, 100 |
| Hint of 140 characters or fewer, required parts in angle brackets | Yes, 82 | Yes, 121 | Yes, 96 | Yes, 104 |
| Every verb and flag listed under EXECUTION TARGETS | Yes | Yes | Yes | Yes |
| Tools list without an unused tool, no bare MCP name | Yes | Yes | Yes | Yes |
| Input gate after the title, before any step, without guessing | Yes | Yes | Yes | Yes, only `show` needs an input |
| The six router sections with their fixed names and whole numbers | Yes | Yes | Yes | Yes |
| No question, result or next step wording in the router | Yes | Yes | Yes | Yes |
| `:auto` and `:confirm` each have a workflow file and a row | Yes | Yes | Yes | Yes |
| No bare echo of the arguments | Yes | Yes | Yes | Yes |
| `validate_document.py --type command` exits 0 | Yes | Yes | Yes | Yes |

One thing differs from the letter: a call without a suffix uses the confirm workflow and does not ask for a mode. That is the safe mode, the `create` and `design` commands do it too and it is not changed here.
