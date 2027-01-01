---
title: Review Vocabulary
description: Terms for verifying numbers, live indicators, keyboard use and zoom during a screen review.
trigger_phrases:
  - "review vocabulary"
  - "how to verify metrics in a design review"
  - "keyboard and zoom checks for a screen review"
importance_tier: important
contextType: reference
version: 1.0.0.0
---

# Review Vocabulary

Use these terms when you review a screen. Each entry says what to do and what result counts as a pass.

---

## Metric provenance

**A figure with no provenance.** A number without a source misleads decisions. Any number on the screen should trace to a source, carry a unit and name its time window. A hard-coded figure needs a source check `invented-stat`. The figure may come from a published historical result, so ask for its origin before you call it invented.

- **What to do:** Trace each figure back to a query, a dated report or a sample marked as such. For a live metric, change a single input and check the result against the rows behind it. Pull the plug on the data source and watch what the number does.
- **Pass:** Each figure traces to a real source. A feed that goes down shows an unknown state instead of quietly dropping to zero. Sample data carries a sample label. Figures with sources and contractual targets stay.

## Live status

**A dot with no stated meaning.** A dot that means nothing reads as information. The dot may signal an active connection, an unread row or may just be color the designer wanted `status-dot`. Find out which event controls it.

- **What to do:** Cut the feed, then reconnect and watch what the label says. Find the event that drives the indicator. Look for a text or shape backup next to any signal that relies on color alone. Check whether a parent container hides the entire badge.
- **Pass:** A feed that is down stops claiming to be live. A cached reading may keep its timestamp but must not claim to be fresh. Indicators that matter keep a text or shape backup. Decoration with no information gets removed. Screen readers stay quiet between polls.

## Keyboard activation

**A control only a pointer can reach.** Keyboard and screen reader users cannot use it. Any target a pointer can hit also needs a keyboard route `clickable-div`. A landmark like a navigation region only labels a section of the page. Give the region a real link or button that carries the task.

- **What to do:** Tab through each action and look for visible focus. Press Enter on a link. Press Enter and Space on a button. Open a dialog, dismiss it and check where focus returns. Examine composite widgets while the app runs.
- **Pass:** Every action can be reached by Tab and shows a visible focus ring. Enter activates a link. Enter and Space each fire a button once. Focus returns to a sensible place after a dialog closes. An ARIA role on its own adds no keyboard behavior, so test in the live app.

## Pinch zoom

**Zoom blocked page-wide.** Users cannot enlarge what they need to read. A surface you drag may need gestures of its own. A restriction applied across the whole page can stop zoom everywhere `zoom-disabled`.

- **What to do:** Try to zoom the page on a touch device. Check the viewport meta for maximum-scale or user-scalable settings. Look for touch-action rules that apply across the page. Zoom to 200% and look for clipped or overlapping content. Try a viewport 320 CSS pixels wide with enlarged text. On a phone, zoom in on a ticket or receipt and reach the main action.
- **Pass:** The page zooms. At 200% nothing overlaps or vanishes. Controls stay reachable at 320 pixels wide with enlarged text. Gesture handling for a drag surface stays local to that control. Report device results only when a real device was used.

## Review prompt

A reusable prompt for a fresh-eyes pass on one screen.

- **What to do:** Choose a single screen and a single task. Trace every prominent number and status back to where it comes from. Test the main action using only the keyboard and again at a narrow width. For each issue, name the trigger, give the smallest fix and add a check that fails before the fix.
- **Pass:** The review separates what was observed from what still needs a device. Every issue names its trigger, its fix and a way to verify. Verified claims, controls that carry meaning and the untouched task data all stay.
