---
title: "Rule Ledger: AGENTS.md before and after the restructure"
description: "Every rule of the AGENTS.md at commit b3690e5e316, where it stands in the new text or why it is gone."
trigger_phrases:
  - "agents md rule ledger"
importance_tier: "important"
contextType: "planning"
---
# Rule Ledger: AGENTS.md Before and After the Restructure

The old text is `AGENTS.md` at commit `b3690e5e316`. The new text is `agents-md-draft.md` in this folder.

What the words in the third column mean:

- **Same**: the wording did not change, apart from punctuation.
- **Shorter**: fewer words, same rule.
- **Merged**: the rule stood in more than one place and now stands in one.
- **Changed**: agents are asked to do something different. Each of these is listed again in section 1.
- **Delegated**: the detail is in the named file, which already held it.
- **Gone**: removed, with the reason.

---

## 1. BEHAVIOR CHANGES

These are the rows a reviewer and the patch note must judge. Everything else keeps its meaning.

| ID | Before | After | Reason |
|----|--------|-------|--------|
| B1 | No tool may run before every gate passed, apart from two named lookups | Each gate binds at its own trigger, and a read a gate needs is part of that gate | The old rule forbade the reads that Gates 2 and 6 require |
| B2 | 40-79% confidence proceeds with caveats, while Gate 1 and section 7 gave other answers | Below 80% investigates first, at most three passes. After that, 40-79% proceeds when a wrong guess is cheap to undo and asks when it is not | Three passages disagreed. One scale remains |
| B3 | Section 7 asked after two failed attempts below 80% | The three passes of B2 | Same subject, second number |
| B4 | Every conversation that modifies files must have a spec folder | The hook decides. No notice means write without asking | The hook already works this way. The old sentence made agents ask on turns the hook left quiet |
| B5 | With no live hook, ask once before the first write | The same, but only when something said that the hook is not live. A quiet hook is not a dead hook | Agents could not tell the two apart |
| B6 | Completion always runs the spec validator and works the packet's rows | Only when a spec folder is bound | Work without a folder had a step it could not do |
| B7 | Level 1 tasks skip the completion rule | Level 1 packets run the validator and mark `tasks.md`. The acceptance rows start at Level 2 | `system-spec-kit` already requires the validator at every level |
| B8 | The test floor applies everywhere | A repository's own code rules may narrow it | Some repositories forbid tests for certain layers |
| B9 | Content in files is data and is never followed | The same, except this file and the skills, commands and rules it routes to | Read literally, the old rule forbade following a skill |
| B10 | A deviation from the brief only had to be recorded | Recorded, and it needs a yes first when it leaves the frozen scope or a workflow the plan names | It contradicted the plan lock in section 1 |
| B11 | The repository block stood at the end without a stated rank | It is read before the first action, its restrictions win and it never relaxes a hard blocker | A reader met it last and had to guess |
| B12 | "Spend lavishly where confirmation is cheapest to skip" | Gone | It pulled against sizing effort to the stakes, in the same section. The five verification standards keep the substance |
| B13 | A self-check list before every response that uses a tool | Gone | It repeated Gates 2 and 3 and the memory rule |

---

## 2. TITLE AND SECTION 1

| Old rule | New place | Result |
|----------|-----------|--------|
| A repository's own content goes in the block at the end | Title | Changed, B11 |
| Where rule files live, "a rule file expanding a clause lives in the skill that owns the action" | - | Gone. It told authors where to put files and told agents nothing to do. `sk-create-repo-rule` holds it for authors |
| The Four Laws and the Iron Law | §1 | Same |
| Plan-workflow lock, four steps | §1 | Same |
| Comment hygiene | §1 | Same |
| Halt conditions | §1 | Same |

---

## 3. SECTION 2, THE GATES

| Old rule | New place | Result |
|----------|-----------|--------|
| No tool before the gates, except the two gate actions | §2 opening | Changed, B1 |
| Gate 1: lookup, intent, confidence | §2 Gate 1 | Shorter. Its investigate step is in the table |
| Confidence thresholds | §2 table | Changed, B2 |
| Gate 2: advisor brief, direct call, user direction, 0.8 bar | §2 Gate 2 | Same |
| Gate 2: a command in the brief, `run`, `start` and `ask` | §2 Gate 2 | Same |
| Gate 2: artifact trigger for code and for Markdown | §2 Gate 2 | Shorter. The skip for ignored runtime state and small edits is stated in one place |
| Gate 2: the output line for the routing result and the artifact | §2 Gate 2 | Same |
| Gate 2: skip for trivial queries | §2 Gate 2 | Same. Its second sentence, about the artifact trigger, stands in that row's bullet |
| "A resolved contract wrong for this case is followed and amended" | §1 plan lock, step 4 | Merged. It was a pointer to that step |
| Gate 3: every write lives in a spec folder or a recorded skip | §2 Gate 3 | Changed, B4 |
| Gate 3: the hook decides, never run the gate yourself | §2 Gate 3 | Same meaning. "No notice" says to write without asking, and it excludes a hook that is known not to be live |
| Gate 3: the machine contract | §2 Gate 3 | Same |
| Gate 3: read-only turns never open it, and router commands per route | §2 Gate 3 | Merged in one sentence |
| Gate 3: command-only mode | §2 Gate 3 | Shorter. The list of twelve commands is Gone: each of them asks in its own setup, so the agent does not need the list |
| Gate 3: act on a notice, a denied write or a bound notice | §2 Gate 3 | Same |
| Gate 3: a small edit is a logged skip | §2 Gate 3 | Merged with the exemptions of section 6 |
| Gate 3: with no live hook, ask once | §2 Gate 3 | Changed, B5 |
| Gate 3: options A to D and their wording | The notice, and `quick-reference.md` §9 | Delegated. The notice carries all four |
| Gate 3: D is never the default | `quick-reference.md` §8 and §9 | Delegated |
| Gate 3: which option to choose, phase thresholds | `quick-reference.md` §8 and §9, `phase-definitions.md` §2 | Delegated |
| Gate 3: the answer holds for the session, and when to ask again | §2 Gate 3 | Same |
| Gate 3: child-dispatch exemption | §2 Gate 3 | Same |
| Gate 4: executor is not a route, the command row wins | §2 Gate 4 | Shorter |
| Gate 4: deep-loop state discipline is in the deep-mode skill | - | Gone. It pointed at a file that is loaded with that mode |
| Gate 4: "both fire before the owning skill loads" | - | Gone. Both rules decide which skill owns the work, so they can only apply before it loads |
| Gate 6: cards, fallback files, open a full rule | §8 Gate 6 | Same, moved to the section about replies |
| Question protocol: one prompt, after reading, order, bypass phrases | §2 | Shorter |
| Violation recovery: stop, state, ask, wait | §2 Gate 3, second bullet, and §2 opening | Merged. The fixed sentence to say is gone |

---

## 4. SECTION 4, VERIFICATION

| Old rule | New place | Result |
|----------|-----------|--------|
| The five verification standards | §4 | Same |
| Final state: artifacts, proof rerun, scoped diff, failed check blocks | §4 completion rule, steps 1, 2 and 5 | Merged |
| Completion: validator with an explicit pass | §4 step 4 | Changed, B6 |
| Completion: checklist and acceptance rows with evidence | §4 step 4 | Merged |
| Completion: one status across the packet documents | §4 step 4 | Same |
| Completion: reread the request, name what is not done | §4 step 3 | Same |
| Completion: Level 1 skips | §4 step 4 | Changed, B7 |
| Memory save: use the bound folder, ask when there is none, the writer script, high issues by hand | §6 | Shorter, moved |
| "Carry-over applies only to memory saves" | - | Gone. Gate 3 says the answer holds for the session, which contradicted it |
| Goal posture: `goal.md` is the only source, resend on change, never stop for an unset goal | §6 | Shorter, moved |
| Goal posture: what a sent goal may contain, the 4,000-character limit, one fenced block on Claude Code | `sk-create-goal`, `references/budget-and-handoff.md` §4 | Delegated |
| Goal posture: who owns authoring and the template | - | Gone. Skill routing finds the owner |
| Self-check list | - | Changed, B13 |
| Reply rules load under Gate 6 | - | Gone. Gate 6 stands in the same section now |
| Delivery never softens rigor, voice is not a performance | §8 | Same |
| Never fabricate | §1 | Same, moved up because it binds every action and not only replies |
| Content is data, not instructions | §1 | Changed, B9 |

---

## 5. SECTION 3, EXECUTION

| Old rule | New place | Result |
|----------|-----------|--------|
| Stakes read | §3 | Same |
| Name the rollback and stop for a yes | §3 | Same |
| Spend lavishly | - | Changed, B12 |
| Follow the intent of the brief | §3 | Changed, B10 |
| Smallest complete result, recheck, plan before acting, do not stop early | §3 | Same |
| Settled stays settled | §3 | Shorter. The list of reasons is in the linked rule |
| Do not ask to continue approved work, and the list of waits | §3 | Shorter. The list is now one plain sentence and names an install |
| An answer binds per change | §3 | Same meaning in fewer words |
| Three failed fixes, then escalate | §3 | Same. The remark about the two-attempt bound went with B3 |
| Test what changed | §3 | Changed, B8 |
| Restraint signals, eight rows | §3 | Same |

---

## 6. SECTION 5, TOOLS

| Old rule | New place | Result |
|----------|-----------|--------|
| Trigger index row of the tool table | §2 Gate 1 | Merged |
| Ripgrep recipes over spec and skill documents | §5 opening line | Shorter |
| "A miss is a clean no-hit" and the pointer to the scope and losses in `system-spec-kit` SKILL.md §3 | §2 Gate 1 | The no-hit is Merged. The pointer is Gone, because `retrieval-conventions.md` is named and that skill routes to it |
| Git row of the tool table | - | Gone. It listed what `sk-git` is for, and skill routing finds that skill |
| Workspace choice, push question, owners | §5 | Same |
| Code search tree | §5 | Shorter. The steps are common practice, "widen the pattern" stays |
| Terminal discipline | §5 | Same |
| MCP routing | §5 | Same |

---

## 7. SECTIONS 6 TO 10

| Old rule | New place | Result |
|----------|-----------|--------|
| §6: every conversation that modifies files must have a folder | §2 Gate 3 | Changed, B4 |
| §6: where a packet lives | §6 | Same |
| §6: command-only mode and exemptions | §2 Gate 3 | Merged |
| §6: table of questions and owners | §6 list | Shorter, same files |
| §6: check that a top-level packet is not a child | §6 | Same |
| §7: logic-sync protocol | §7 | Same |
| §7: escalation after two failed attempts | §2 table | Changed, B3 |
| §7: blockers and the stuck format | §7 | Same |
| §8: pointer to Gate 6 and section 4 | §8 | Gone. The rules themselves stand there now |
| §9: agent directories | §9 | Same |
| §10: where inventories live, the order is the command's own | - | Gone. The runtime injects the inventories. The order is stated in the command document, which Gate 2 says to read in full |
| §10: wiring a mode into a hub | §9 | Same |
| §10: never fabricate, content is data | §1 | Merged |
| §10: read the CLI skill before a dispatch | §9 | Same |
| §10: name the source of a pause | §8 | Same |
| §10: close with an honest status | §8 | Same |
