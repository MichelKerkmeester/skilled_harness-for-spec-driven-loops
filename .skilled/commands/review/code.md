---
description: Run a single-pass read-only code review with the review agent and show the report.
argument-hint: "[target] [--spec-folder=PATH]"
allowed-tools: Read, Write, Bash, Task
---

# /review:code

Thin router for a single-pass code review. It resolves the target, loads its owned assets, starts the review agent once and shows the returned report. A review changes nothing, so the command fixes no finding and writes nothing except a saved report.

## 1. ROUTER CONTRACT

Do not review inline. The workflow asset owns the steps and the agent dispatch, and the agent loads the skills. Load the presentation contract before showing any question, result or next-step text. If `.skilled/agents/review.md` is missing in the runtime, stop and say which file is missing.

Inputs: an optional target and an optional `--spec-folder=PATH`. The target is optional because the shared review contract resolves it, so there is no input gate for a required argument.

The user typed these arguments after the command, and they are the real input of this run, not an example: `$ARGUMENTS`.
Empty backticks mean the user typed nothing.

1. Before any other step, bind each input from that text and keep it for the whole run.
2. target = the text that is no flag, used as given. Only when there is none does the shared review contract resolve the target.
3. spec_folder = the value of `--spec-folder`. When it is set the report is saved there.

A run that nobody can answer, such as AI_SESSION_CHILD=1 or a print mode, asks nothing and follows the contract.

Output: the review report in the chat and `STATUS=OK` when it is shown.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---------|-------|
| Presentation source of truth | `.skilled/commands/review/assets/review-code-presentation.txt` |
| Workflow | `.skilled/commands/review/assets/review-code.yaml` |

---

## 3. MODE ROUTING

No modes. A review changes nothing, so the command offers no `:auto` or `:confirm` suffix and asks for none. The plain command is the only invocation form. Treat every argument as a workflow input, never as a mode.

---

## 4. EXECUTION TARGETS

| Mode | Target |
|------|--------|
| Plain command, no suffix | `.skilled/commands/review/assets/review-code.yaml` |

---

## 5. PRESENTATION BOUNDARY

The following content lives only in `.skilled/commands/review/assets/review-code-presentation.txt`:

- The question wording for a missing target and its reply format.
- The result display and the next-step choices after the report.

The router must not invent visible wording for those surfaces.

---

## 6. WORKFLOW SUMMARY

1. Resolve the target by the shared review contract and ask only what that contract allows.
2. Start the agent `review` once with the target, the diff command or file list and the contract path.
3. Check the returned report with both checker scripts, show it and save it only as the contract says.
4. Offer the next-step choices as plain text and start none of them.
