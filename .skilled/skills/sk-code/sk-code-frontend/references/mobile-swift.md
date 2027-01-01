---
title: Swift Screen Review for iPhone, iPad and Mac
description: Native building blocks and platform fit for SwiftUI and UIKit screens on iPhone, iPad and macOS.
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

### Boundaries

- React Native and Expo screens: [mobile-react-native-expo.md](mobile-react-native-expo.md).
- Jetpack Compose and Android XML views: [mobile-android.md](mobile-android.md).
- macOS gets its own section at the end of this file.
- The signs that hold on every platform are in [generic-design-signs.md](generic-design-signs.md) and the order of work is in [improve-existing-screen.md](improve-existing-screen.md).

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

- A hamburger menu or drawer for the main destinations. Top-level places belong in a tab bar.
- A trail of breadcrumb links. Show the title and a back button.
- A broken edge-swipe back or a custom back button that costs the gesture.
- Content that sits under the Dynamic Island or the home indicator or inside the rounded corners.
- A card or rounded rectangle behind every row instead of a real list.
- Small labels in tracked capitals above every section.

---

## 4. TOUCH TARGETS AND TEXT SIZE

- Keep every tappable control clear of the home indicator, the Dynamic Island and the rounded corners.
- Backgrounds may ignore the safe area, content may not. The example to check is `.background(Color.surface.ignoresSafeArea())`.
- The minimum touch target is 44 by 44 points. `.contentShape` makes the whole row or its padding tappable.
- Text scales with the user's setting through Dynamic Type and text styles.
- Look at the screen with the largest text size set.

---

## 5. STATES AND KEYBOARD

- Previews full of invented data must not ship as the real empty state.
- Errors say what went wrong and what the user can do next.
- Destructive actions use the destructive role. Confirm only when real loss is at stake.
- Reduce Motion asks for less movement. Swap slides and parallax for a crossfade when it is on. Read the setting with `@Environment(\.accessibilityReduceMotion)` in SwiftUI and `UIAccessibility.isReduceMotionEnabled` in UIKit.
- Keyboard: SwiftUI moves a focused field above the keyboard by itself inside a scroll view or form. `.scrollDismissesKeyboard` lets a drag close it. `@FocusState` moves focus between fields. `.submitLabel` and `.onSubmit` set the return key. `.keyboardType` and `.textContentType` choose the keyboard and autofill. UIKit uses `keyboardLayoutGuide`. The defect to look for is `.ignoresSafeArea(.keyboard)` on a screen with fields.

---

## 6. WHAT CODE CANNOT SHOW AND NEEDS A DEVICE

- A simulator answers layout questions. Gestures, haptics and performance only show themselves on a device. Record which you used.
- Scroll performance needs profiling on a real device.
- Try the screen on a small iPhone such as an SE and on an iPad in Split View when iPad is a target.
- Check dark mode, Reduce Motion behavior and haptics on a device.

---

## 7. macOS APPS IN SWIFTUI OR APPKIT

A Mac target is a real target. Mac and iPhone apps are both written in Swift, so check which target a screen belongs to and review the Mac target as its own platform.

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
- Hover is normal on a Mac, so hover behavior is not a defect there. Edge-swipe back and safe-area advice for a phone do not apply.
