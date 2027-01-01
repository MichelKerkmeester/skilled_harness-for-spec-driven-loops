---
description: Run a single-pass read-only design review with the review-design agent and show the report.
argument-hint: "[target] [--spec-folder=PATH] [--figma=URL] [--source=PATH]"
allowed-tools: Read, Write, Bash, Grep, Glob, Task
---

# /review:design

Thin router for a single-pass design review. It resolves the target, finds the design sources, starts a Figma reader when a link exists, starts the review-design agent once and shows the returned report. A review changes nothing, so the command fixes no finding and writes nothing except a saved report.

## 1. ROUTER CONTRACT

Do not review inline. The workflow asset owns the steps and the agent dispatch, and the agents load the skills. Load the presentation contract before showing any question, result or next-step text. If `.skilled/agents/review-design.md` is missing in the runtime, stop and say which file is missing.

Inputs: an optional target, an optional `--spec-folder=PATH`, an optional `--figma=URL` and an optional `--source=PATH` for a named design source. The target is optional because the shared review contract resolves it, so there is no input gate for a required argument.

The user typed these arguments after the command, and they are the real input of this run, not an example: `$ARGUMENTS`.
Empty backticks mean the user typed nothing.

1. Before any other step, bind each input from that text and keep it for the whole run.
2. target = the text that is no flag, used as given. Only when there is none does the shared review contract resolve the target.
3. spec_folder = the value of `--spec-folder`. When it is set the report is saved there.
4. figma = the value of `--figma`. When it is set the Figma reader is started before the reviewer.
5. source = the value of `--source`.

A run that nobody can answer, such as AI_SESSION_CHILD=1 or a print mode, asks nothing and follows the contract.

Output: the review report in the chat and `STATUS=OK` when it is shown.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---------|-------|
| Presentation source of truth | `.skilled/commands/review/assets/review-design-presentation.txt` |
| Workflow | `.skilled/commands/review/assets/review-design.yaml` |

---

## 3. MODE ROUTING

No modes. A review changes nothing, so the command offers no `:auto` or `:confirm` suffix and asks for none. The plain command is the only invocation form. Treat every argument and flag as a workflow input, never as a mode.

---

## 4. EXECUTION TARGETS

| Mode | Target |
|------|--------|
| Plain command, no suffix | `.skilled/commands/review/assets/review-design.yaml` |

---

## 5. PRESENTATION BOUNDARY

The following content lives only in `.skilled/commands/review/assets/review-design-presentation.txt`:

- The question wording for a missing target or an open design source and its reply format.
- The result display, the Figma line and the next-step choices after the report.

The router must not invent visible wording for those surfaces.

---

## 6. WORKFLOW SUMMARY

1. Resolve the target by the shared review contract and ask only what that contract allows.
2. Find the design sources in the fixed search order the workflow asset writes down, and ask the one question only when none is found or two disagree.
3. When a Figma link exists, start the Figma reader once and wait for it before the reviewer. The reader is the general-purpose agent of the runtime, because no registered agent may use the Figma tools, and it reads through the `mcp-figma` mode of the `mcp-tooling` hub. Its brief lives in the workflow asset.
4. Start the agent `review-design` once with the target, the sources, the Figma facts and any pictures the user gave, and pass the text the Figma reader returned into the reviewer prompt word for word.
5. Check the returned report with both checker scripts, show it and save it only as the contract says.
6. Offer the next-step choices as plain text and start none of them.
