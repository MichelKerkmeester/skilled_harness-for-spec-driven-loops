---
title: "Implementation Plan: A cut chat can search its own older lines"
description: "The search function gets one optional argument and the command stops refusing the pair. The cut note then names the command with the id of the chat. Two chats with the same word prove the limit."
trigger_phrases:
  - "chat searches its own older lines plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: A cut chat can search its own older lines

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node |
| **Framework** | None |
| **Storage** | Files under the state root |
| **Testing** | Vitest |

### Overview
The search function gets one optional argument and the command stops refusing the pair. The cut note then names the command with the id of the chat. Two chats with the same word prove the limit.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The operator said yes to the build
- [x] The first task gave its result

### Definition of Done
- [x] `npx vitest run tests/conversation.vitest.ts tests/cli-chat.vitest.ts` in `backend` exits 0 on macOS and on Linux.
- [x] The user guide, the feature catalog, the playbook and the changelog say the same
- [x] `validate.sh --strict` prints `RESULT: PASSED` for this folder
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One optional argument on the reader that exists.

### Key Components
- **`searchConversations`**: reads only the named conversation when one is given
- **`cutNote`**: names the command, or keeps the old words

### Data Flow
A cut block carries the note. The bot runs the command, which reads the same file the block came from and prints the matching lines.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`npx vitest run tests/conversation.vitest.ts tests/cli-chat.vitest.ts` in `backend` exits 0 on macOS and on Linux.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a line of another chat appears in a limited search. Revert the one commit. No stored file changes its form.
<!-- /ANCHOR:rollback -->

---

