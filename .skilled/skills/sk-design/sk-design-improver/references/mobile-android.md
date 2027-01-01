---
title: Android Screen Review
description: Native building blocks, platform fit and detector rules for Jetpack Compose and Android XML views.
trigger_phrases:
  - "jetpack compose screen review"
  - "android design fix"
  - "android screen looks generic"
importance_tier: important
contextType: implementation
version: 1.0.0.0
---

# Android Screen Review

Open this when an Android screen makes an experienced Android user stumble on a control shaped for another platform.

---

## 1. OVERVIEW

### Purpose

This guide helps you review and fix Jetpack Compose and Android XML view screens on phones, tablets and foldables. The test is whether someone who knows Android well would trust the screen or stumble on a control shaped for a different platform.

### When to Use

- Reviewing a Compose or XML view screen before it ships
- Fixing a screen that feels generic or shaped for another platform
- Checking native fit on phones, tablets and foldables
- Reading detector findings for kotlin and xml stack files

### Boundaries

- React Native and Expo screens: mobile-react-native-expo.md.
- SwiftUI and UIKit screens: mobile-swift.md.

---

## 2. NATIVE BUILDING BLOCKS TO PREFER

- Navigation: `Scaffold`, `TopAppBar`, `NavigationBar` and `NavigationSuiteScaffold`. On a phone, three to five top destinations belong in a navigation bar. Wide windows take a navigation rail or a permanent drawer. A tablet or foldable gets its own wide layout, not a stretched phone one.
- Back: leave system Back alone. Predictive back should preview the destination. Step in only when real data loss is at stake, using `OnBackPressedCallback` or `BackHandler`.
- Lists: `LazyColumn` with `key` and `PullToRefreshBox` for refresh.
- Sheets: `ModalBottomSheet`.
- Edge to edge: window insets keep content clear of the status bar, the navigation bar, the display cutout and the IME. The named tools are `WindowInsets.safeDrawing` and `Modifier.imePadding()`.
- Controls: Material 3 components such as filled, tonal, outlined and text buttons, plus chips, switches, snackbars and bottom sheets. Use dialogs only when a decision must interrupt.
- Feedback: transient messages go in a snackbar. Offer an action when the user can undo.
- Icons: Material Symbols, kept to one style across the app.
- Images: TalkBack reads `contentDescription`. A decorative image sets it to null in Compose or uses `android:importantForAccessibility="no"` in XML.
- Type: use the Material type scale through `MaterialTheme.typography`. Sizes in sp follow the user's font size setting.
- Color: roles such as `primary`, `onPrimary`, `surface`, `surfaceContainer`, `outline` and `error`. Components take color roles, not raw hex values. Use dynamic color when the brand allows it, with a static fallback scheme. Design the dark theme rather than inverting it. Show elevation with tonal surfaces.
- Motion: Material motion such as container transform, shared axis and fade through. Respect the Remove animations setting.
- Haptics: `HapticFeedbackConstants` or `LocalHapticFeedback`. They mark confirmations and long presses.
- XML views: `MaterialToolbar`, `BottomNavigationView` and `NavigationRailView` for navigation, `RecyclerView` for lists, `SwipeRefreshLayout` for refresh, `BottomSheetDialogFragment` for sheets and `Snackbar` for messages. Insets and the keyboard come through `ViewCompat.setOnApplyWindowInsetsListener` with `WindowInsetsCompat.Type.ime()`.

---

## 3. SIGNS OF A WEBSITE INSIDE A PHONE

- Controls shaped for iOS, like its switches, action sheets and back chevrons.
- A hamburger menu or drawer that hides the top destinations on a phone (`drawer-nav`).
- A trail of breadcrumb links (`breadcrumbs-in-app`).
- Back handled the deprecated way or predictive back broken (`back-gesture`). Never `onBackPressed`.
- Leftover template colors such as `Purple40` and `Purple80` in `Color.kt`, which mean no color decision has been made (`template-theme`).
- A phone layout stretched across a tablet or foldable.
- Small labels in tracked capitals above every section (`tracked-caps-label`).

---

## 4. TOUCH TARGETS AND TEXT SIZE

- Window insets keep the screen edge to edge, so tappable controls clear the status bar, the navigation bar and the display cutout (`WindowInsets.safeDrawing`).
- Sizes in sp make text follow the user's font size setting (`fixed-text-size`). In XML, text uses `textAppearance` with sizes in sp. A size in dp does not follow the user's font setting.
- The minimum touch target is 48 by 48 dp. Compose offers `Modifier.minimumInteractiveComponentSize()`.
- Look at the screen with a large font scale set.
- Allow one FAB at most. Use it only for a screen with a single clear primary action.

---

## 5. STATES AND KEYBOARD

- Previews full of invented data must not ship as the real empty state (`placeholder-content`).
- Hard-coded statistics mislead. Render them from real data (`invented-stat`).
- Errors say what went wrong and what the user can do next (`oops-error`).
- Keyboard: a screen with a text input and no keyboard handling can hide the field behind the IME (`keyboard-cover`). Compose handles the IME with window insets such as `Modifier.imePadding()`. XML views use the insets listener from section 2 or the older `android:windowSoftInputMode="adjustResize"`. Verify on a small phone.

---

## 6. WHICH DETECTOR RULES APPLY

Android files sit on the kotlin and xml stacks. Rules whose Stacks line names kotlin, xml or all apply.

- Looks generated: slop-gradient, gradient-text, template-theme, glow-shadow, status-dot, nested-cards, glass-everywhere, sparkle-icon, emoji-icon, tracked-caps-label, icon-tile, decorative-blob, heavy-weight
- Performance: unvirtualized-list
- Accessibility: fixed-text-size
- Native fit: back-gesture, drawer-nav, breadcrumbs-in-app
- Interaction: keyboard-cover
- Truthfulness: unverified-claim, invented-stat, placeholder-content
- Copy: oops-error, buzzword-copy, welcome-back, vague-button, narrated-ui, reassurance-note, staccato-slogan, em-dash

Rules that name xml in their Stacks line: nested-cards, emoji-icon, fixed-text-size, back-gesture, keyboard-cover, tracked-caps-label and invented-stat, plus every rule marked all. Rules that name only kotlin, such as unvirtualized-list, breadcrumbs-in-app, icon-tile and decorative-blob, sit on the Compose side. No motion rule names kotlin or xml, so the motion rules do not apply here.

---

## 7. WHAT CODE CANNOT SHOW AND NEEDS A DEVICE

- An emulator answers layout questions. Gestures, refresh rate and performance only show themselves on hardware. Record which you used.
- Scroll performance needs profiling on a real device (`unvirtualized-list`).
- Run the screen on a small phone and on a tablet or foldable when those are targets.
- Check the dark theme on a running app.
- Predictive back is gesture behavior. Code shows the callback, not how the preview feels.
