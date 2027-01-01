---
title: Improve an Existing Screen
description: The order of work for improving a screen that already exists, from scope and picture to the final check.
trigger_phrases:
  - "improve an existing screen"
  - "how to improve a screen that already exists"
  - "order of work for a screen improvement"
importance_tier: important
contextType: implementation
version: 1.0.1.0
---

# Improve an Existing Screen

Open this when a screen already exists and the task is to improve it.

---

## 1. OVERVIEW

### Purpose

This packet is read-only. The acting mode makes the edits. This file gives the order of work.

### When to Use

- Improving a screen that already exists
- Deciding the order of work before any edit

---

## 2. SCOPE AND PICTURE

Use the screens the person named and the one or two tasks people do there. Look at a picture of the screen before any edit. Name the one element that should lead. When nothing leads or the wrong thing leads, that is the first visual finding. Without a picture, say so and make no claim about how it looks.

---

## 3. DIAGNOSE

Check [generic-design-signs.md](generic-design-signs.md), then the symptom tables in section 3 of [web-visual-hierarchy.md](web-visual-hierarchy.md). For a mobile or Mac app read the guide of its stack: [mobile-swift.md](mobile-swift.md), [mobile-react-native-expo.md](mobile-react-native-expo.md) or [mobile-android.md](mobile-android.md). A blocked or slowed task comes before anything visual.

---

## 4. WEIGH THE SCREEN

- **Heavy.** Generic signs across color, type, icons, copy and layout or a blocked core task call for the full treatment.
- **Light.** A mostly designed screen with a few signs left keeps its palette, type and layout.
- **Healthy.** A healthy screen is said to be healthy.

For a light or healthy screen the planned edits are offers and only the ones the person accepts are made. General worker instructions or a request to improve the screen accept no offer. When nobody can answer, the list of offers is the result and no project file changes. Never change a good screen to make it different.

---

## 5. LIST THE EDITS

One table row per edit with Before, After and Why, in words about what a person sees or can do. Leave out an edit nobody can see or use.

---

## 6. WORK ORDER

Biggest visible change first, through shared tokens where they exist. Then type size and weight, spacing and grouping, colour, motion. A step between type sizes needs a ratio of about 1.25 to be seen. A ratio of 1.125 to 1.2 is enough in a dense app screen.

---

## 7. CHECK

Run the lost-control check from the project root: `node <packet>/assets/scripts/check-lost-controls.cjs --base <git ref> [paths]`. Here `<packet>` is the sk-code-frontend folder and the ref is the state before the edits. It prints each link, handler, button or field label that was in the old files and is gone from the new ones. Exit 0 means none, exit 2 means at least one. Restore it or ask first.

Then put before and after next to each other at the same size. When the biggest visible difference is not the one you meant, make one more pass and no more. End with a Not checked list.
