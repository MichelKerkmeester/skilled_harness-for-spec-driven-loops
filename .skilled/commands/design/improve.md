---
description: Find and fix weak or generic design in an existing web or mobile screen, then check and report. :auto/:confirm.
argument-hint: "[screen, folder or URL] [--platform web|mobile|universal] [:auto|:confirm]"
allowed-tools: Read, Write, Edit, Bash, Glob, Grep, Task
---

# /design:improve

## 1. PURPOSE

Find and fix weak or generic design in a screen that already exists. The mode covers web screens and mobile screens in React Native, Expo, Swift and native Android.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---|---|
| Mode skill | `.skilled/skills/sk-design/sk-design-improver/SKILL.md` |
| Workflow steps | `.skilled/skills/sk-design/sk-design-improver/references/improve-workflow.md` |

The mode skill and its workflow reference own every step. This command loads them and follows their steps. It adds no steps of its own.

---

## 3. EXECUTION TARGETS

| Mode | Target |
|---|---|
| `:confirm` (default) | Show the diagnosis and wait for a yes before the first edit |
| `:auto` | For a light or healthy case the report with the offers is the finished result and no file in the project is changed or created. General worker instructions are no acceptance. Stop for a heavy case or an "ask first" finding |

---

## 4. PRESENTATION BOUNDARY

The report format lives in the mode skill. This command adds no screen text of its own.

---

## 5. INSTRUCTIONS

1. Read `.skilled/skills/sk-design/sk-design-improver/SKILL.md` and follow `references/improve-workflow.md` for every step.
2. Accept a screen file, a folder or a URL as the target. Accept `--platform web|mobile|universal` to set the platform.
3. A URL alone can only be diagnosed. Edits need the source files. Say so in the report when only a URL is given.
4. With `:confirm` or no suffix, show the diagnosis and wait for a yes before the first edit.
5. With `:auto`, a light or healthy case ends with the report that lists the offers and no file in the project is changed or created. General worker instructions are no acceptance. Still stop for a heavy case or an "ask first" finding and return the proposed direction.
