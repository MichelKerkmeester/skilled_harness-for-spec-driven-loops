---
title: Swift Screen Review for iPhone, iPad and Mac
description: Native building blocks, platform fit and detector rules for SwiftUI and UIKit screens on iPhone, iPad and macOS.
trigger_phrases:
  - "swiftui screen review"
  - "uikit design fix"
  - "ios screen looks generic"
importance_tier: important
contextType: implementation
version: 1.0.0.0
---

# Swift Screen Review for iPhone, iPad and Mac

Open this when a SwiftUI or UIKit screen has a control that feels almost right but not quite.

---

## 1. OVERVIEW

### Purpose

This guide helps you review and fix SwiftUI and UIKit screens on iPhone, iPad and Mac. The test is whether an experienced iPhone user would trust the screen or hesitate at a control.

### When to Use

- Reviewing a SwiftUI or UIKit screen before it ships
- Fixing a screen that feels generic or web-like
- Checking native fit on iPhone, iPad and Mac
- Reading detector findings for swift stack files

### Boundaries

- React Native and Expo screens: mobile-react-native-expo.md.
- Jetpack Compose and Android XML views: mobile-android.md.
- macOS gets its own section at the end of this file.

---

## 2. NATIVE BUILDING BLOCKS TO PREFER

- Navigation: `NavigationStack` in SwiftUI and `UINavigationController` in UIKit. `TabView` or `UITabBarController` holds the top-level places. A tab switches to a place and does not run an action.
- Large titles sit on top-level screens and collapse on scroll. Deeper screens use inline titles.
- Lists: `List` with `.swipeActions` and `.refreshable` in SwiftUI. `UICollectionView` lists with `UIRefreshControl` in UIKit. Settings-style content belongs in an inset grouped `List` rather than a column of cards.
- Sheets: `.sheet` with `.presentationDetents` for short self-contained tasks. UIKit uses `UISheetPresentationController`. Reserve full-screen covers for immersive flows.
- Controls: prefer system controls over custom ones. Choose from `Toggle`, `Picker`, `Stepper`, `Menu`, a segmented control, context menus, swipe actions and confirmation dialogs.
- Icons: SF Symbols at the weight and scale of the text style. Avoid mixing in a web icon set.
- Type: text styles from `.largeTitle` down to `.caption2`. Scale custom fonts with `relativeTo:` or `UIFontMetrics`. UIKit uses `preferredFont(forTextStyle:)`.
- Color: semantic colors such as `label`, `secondaryLabel`, `systemBackground`, `separator` and the tint. Raw hex values fall apart in dark mode and increased contrast. Use one tint for interactive elements only. Keep content surfaces opaque, with materials behind bars and sheets.
- Empty states: `ContentUnavailableView` in SwiftUI and `UIContentUnavailableConfiguration` in UIKit.
- Haptics: `.sensoryFeedback` or `UIFeedbackGenerator`. Fire them on confirmations and selection changes, not on every tap.

---

## 3. SIGNS OF A WEBSITE INSIDE A PHONE

- A hamburger menu or drawer for the main destinations (`drawer-nav`). Top-level places belong in a tab bar.
- A trail of breadcrumb links (`breadcrumbs-in-app`). Show the title and a back button.
- A broken edge-swipe back or a custom back button that costs the gesture (`back-gesture`).
- Content that sits under the Dynamic Island or the home indicator or inside the rounded corners (`safe-area-off`).
- A card or rounded rectangle behind every row instead of a real list.
- Small labels in tracked capitals above every section (`tracked-caps-label`).

---

## 4. TOUCH TARGETS AND TEXT SIZE

- Keep every tappable control clear of the home indicator, the Dynamic Island and the rounded corners.
- Backgrounds may ignore the safe area, content may not. The rule's example is `.background(Color.surface.ignoresSafeArea())` (`safe-area-off`).
- The minimum touch target is 44 by 44 points. `.contentShape` makes the whole row or its padding tappable.
- Text scales with the user's setting through Dynamic Type and text styles (`fixed-text-size`).
- Look at the screen with the largest text size set.

---

## 5. STATES AND KEYBOARD

- Previews full of invented data must not ship as the real empty state (`placeholder-content`).
- Errors say what went wrong and what the user can do next (`oops-error`).
- Destructive actions use the destructive role. Confirm only when real loss is at stake.
- Reduce Motion asks for less movement. Swap slides and parallax for a crossfade when it is on. Read the setting with `@Environment(\.accessibilityReduceMotion)` in SwiftUI and `UIAccessibility.isReduceMotionEnabled` in UIKit.
- Keyboard: SwiftUI moves a focused field above the keyboard by itself inside a scroll view or form. `.scrollDismissesKeyboard` lets a drag close it. `@FocusState` moves focus between fields. `.submitLabel` and `.onSubmit` set the return key. `.keyboardType` and `.textContentType` choose the keyboard and autofill. UIKit uses `keyboardLayoutGuide`. The defect to look for is `.ignoresSafeArea(.keyboard)` on a screen with fields.

---

## 6. WHICH DETECTOR RULES APPLY

Swift files sit on the swift stack. Rules whose Stacks line names swift or all apply.

- Looks generated: slop-gradient, gradient-text, template-theme, glow-shadow, status-dot, nested-cards, glass-everywhere, sparkle-icon, emoji-icon, tracked-caps-label, icon-tile, decorative-blob, heavy-weight
- Performance: unvirtualized-list
- Accessibility: fixed-text-size
- Native fit: back-gesture, drawer-nav, breadcrumbs-in-app, safe-area-off
- Truthfulness: unverified-claim, invented-stat, placeholder-content
- Copy: oops-error, buzzword-copy, welcome-back, vague-button, narrated-ui, reassurance-note, staccato-slogan, em-dash

No interaction or motion rule names swift in its Stacks line, so keyboard-cover and the motion rules do not apply here.

---

## 7. WHAT CODE CANNOT SHOW AND NEEDS A DEVICE

- A simulator answers layout questions. Gestures, haptics and performance only show themselves on a device. Record which you used.
- Scroll performance needs profiling on a real device (`unvirtualized-list`).
- Try the screen on a small iPhone such as an SE and on an iPad in Split View when iPad is a target.
- Check dark mode, Reduce Motion behavior and haptics on a device.

---

## 8. macOS APPS IN SWIFTUI OR APPKIT

A Mac target is a real target. The detector cannot tell a Mac app from an iPhone app, because both are swift files.

### Structure and commands

- Every frequent action has a menu command through `.commands` with a `.keyboardShortcut`. AppKit uses `NSMenu` and key equivalents.
- Settings live in a `Settings` scene, opened with Command and comma, not in a page inside the main window.
- Main navigation uses `NavigationSplitView` with a sidebar. Window actions sit in `.toolbar`. Tables use `Table` or `NSTableView` with sortable columns and multiple selection.
- Icon-only buttons need an accessibility label and `.help("...")`, which shows a tooltip. Context menus use `.contextMenu`.

### Windows, keyboard and appearance

- Windows resize. Check the smallest size set by `.frame(minWidth:minHeight:)` or `NSWindow.contentMinSize` and also a very wide window.
- Every control is reachable with the keyboard when the system setting Keyboard navigation is on. Do not remove the focus ring.
- Controls and text react to an inactive window. Check dark mode, increased contrast and Reduce Motion. AppKit reads it through `NSWorkspace.shared.accessibilityDisplayShouldReduceMotion`.
- macOS has no system-wide Dynamic Type like iOS. Fixed point sizes are less serious there, but text styles such as `.body` keep the app consistent.

### Signs of a phone or web app in a Mac window

- A bottom tab bar, a hamburger menu, full-width buttons or large touch-sized rows.
- Sheets for simple choices, no menu commands and no hover or selection state.
- Hover can reveal extra controls on a Mac, but each of them also needs a menu or keyboard path.

### Detector rules on a Mac

- Rules whose Platforms line says all still apply. That covers the looks generated rules, the copy rules, the truthfulness rules and `fixed-text-size`.
- `hover-only` and `breadcrumbs-in-app` list Platforms mobile. A Mac user hovers with a pointer, so hover behavior is not a defect there.
- `keyboard-cover` does not name the swift stack, so it does not fire on swift files. Treat `safe-area-off`, `back-gesture` and `drawer-nav` hits as probably not relevant in a Mac target.
