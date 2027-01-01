---
title: "Second Reader Order"
description: "The order for a fresh reader who compares a rewritten feature catalog with its old text."
trigger_phrases:
  - "second reader order"
  - "check a catalog rewrite"
importance_tier: "normal"
contextType: "implementation"
version: 1.0.0.0
---

# Second-reader order

Run this order when a rewrite touches existing catalog prose. A first reader checks that the new text says what the writer meant. A second reader checks that the new text still says what the old text said. The tool catches structure. This order catches meaning.

1. Run `python3 .skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py facts <skill> --against <rev>` and read every fact it lists. A loss the `--accepted <file>` explains is accepted. Any other loss goes back to the writer.
2. Read the diff against each lesson below.
3. Repair what you find, then run `catalog.py check <skill>` and `catalog.py facts <skill> --against <rev>` again.

## The five lessons

- A lost exception. The old text said when a rule does not apply. The new text states the rule and drops the exception, so the rule now bites where it never bit before.
- Another actor. The old text named who does what: the writer, the tool, the reviewer, the operator. The new text blurs the actor, and a step no one owns silently disappears.
- A claim the old text does not make. The new text asserts more than the old text said: a stronger promise, a wider scope, a cause the old text never claimed.
- An example that cannot run. A command, path or link in the new text fails when you run it. Run every example before you ship it.
- A condition cut from a summary. A summary dropped the condition the detail carried, so the summary now promises what only the conditioned case delivers.
