---
title: React Native and Expo Screen Review
description: Native building blocks, platform fit and detector rules for React Native and Expo screens on iPhone, iPad and Android.
trigger_phrases:
  - "react native screen review"
  - "expo screen looks generic"
  - "react native design improver"
importance_tier: important
contextType: implementation
version: 1.0.0.0
---

# React Native and Expo Screen Review

Open this when a React Native or Expo screen reads like a web page shrunk into a phone frame.

---

## 1. OVERVIEW

### Purpose

This guide helps you review and fix React Native and Expo screens. One codebase can ship to iPhone, iPad and Android. Each of those platforms keeps its own expectations.

### When to Use

- Reviewing a React Native or Expo screen before it ships
- Fixing a screen that feels generic or web-like
- Checking native fit after a cross-platform change
- Reading detector findings for js stack files

### Boundaries

- SwiftUI and UIKit screens: mobile-swift.md.
- Jetpack Compose and Android XML views: mobile-android.md.
- Flutter, Ionic and other stacks have no guide in this set.

---

## 2. NATIVE BUILDING BLOCKS TO PREFER

- Navigation belongs to the native stack and to native tabs where the platform offers them. Rebuilding the native tab bar or stack in JS loses the native feel.
- Lists use `FlatList` or `FlashList`, with `RefreshControl` for pull to refresh. Mapping rows inside a plain scroll container renders every row up front (`unvirtualized-list`).
- Sheets use native modal presentation or a sheet library the project already carries, for example `presentation: 'formSheet'`.
- Press feedback comes from a `Pressable` whose style changes when pressed. `TouchableOpacity` with only the default fade gives no press feedback.
- Safe areas use `react-native-safe-area-context`. Watch a single root `SafeAreaView`: it can double-pad headers or tab bars and still leave content under the notch.
- Haptics use `expo-haptics`.
- If every error, success and confirmation goes through `Alert.alert`, ask whether each one must interrupt.

---

## 3. SIGNS OF A WEBSITE INSIDE A PHONE

- Hover styles or content that only appears on hover. Touch screens have no hover state (`hover-only`, `hover-scale`).
- A trail of breadcrumb links. Give the screen a title and a plain back control instead (`breadcrumbs-in-app`).
- A hamburger menu or navigation drawer that hides the top destinations (`drawer-nav`).
- A disabled or rerouted system back gesture. iOS keeps its edge swipe and Android keeps predictive back. Step in only when real data loss is at stake. Use `usePreventRemove` and note the reason (`back-gesture`).
- Starter leftovers from the Expo template: the default tint, `ParallaxScrollView`, `HelloWave` or `ThemedText` without a real type scale (`template-theme`).
- A web icon set such as Lucide at its default stroke (`default-lucide`).
- Web-style motion, such as sections that animate in when the screen mounts or numbers that animate from zero (`entrance-everywhere`, `count-up`).

---

## 4. TOUCH TARGETS AND TEXT SIZE

- Keep tappable controls clear of the notch, the home indicator, the rounded corners and the system bars.
- The minimum touch target is 44 by 44 points on iOS and 48 by 48 dp on Android. `hitSlop` enlarges the touch area of a small control while its look stays the same.
- `Text` follows the system text size by default. `allowFontScaling={false}` switches that off and is a defect. `maxFontSizeMultiplier` caps the growth and needs a reason.
- `fixed-text-size` flags text that ignores the user's text size setting. Use the project's type scale and scale custom sizes instead of fixing them.
- Look at the screen with the largest text size set.
- Rendered target sizes need a running app, not a code read.

---

## 5. STATES AND KEYBOARD

- Pressed state: the `style` function of `Pressable` receives `pressed`. `android_ripple` gives the Android ripple. A default fade alone is not enough.
- Errors say what went wrong and what the user can do next (`oops-error`).
- Empty and loading states come from real data. Placeholder people, images and hard-coded statistics mislead (`placeholder-content`, `invented-stat`).
- Keyboard: a screen with a text input and no keyboard handling can hide the field behind the keyboard (`keyboard-cover`). Give it `KeyboardAvoidingView` or `automaticallyAdjustKeyboardInsets`, plus `keyboardShouldPersistTaps` on the scroll view so taps still land.
- Reduced motion: respect the user's setting. The `reduced-motion` rule checks JS hooks and `AccessibilityInfo`.

---

## 6. WHICH DETECTOR RULES APPLY

React Native files sit on the js stack. Rules whose Stacks line names js or all apply. A few of these rules describe web markup and web defaults, such as div elements, alt text and Tailwind colors. Their Stacks line includes js, so the detector can raise them on shared code.

- Looks generated: slop-gradient, gradient-text, template-theme, default-accent, default-font, glow-shadow, status-dot, nested-cards, glass-everywhere, sparkle-icon, default-lucide, emoji-icon, tracked-caps-label, icon-tile, decorative-blob, accent-word, template-punctuation, static-badge, decorative-numbering, heavy-weight, off-grid-spacing, edge-stripe
- Performance: unvirtualized-list
- Accessibility: fixed-text-size, clickable-div, focus-removed, img-no-alt, placeholder-label, zoom-disabled
- Native fit: back-gesture, drawer-nav, breadcrumbs-in-app, hover-only, rtl-physical
- Interaction: keyboard-cover
- Motion: transition-all, hover-scale, decorative-pulse, reduced-motion, entrance-everywhere, animate-layout, count-up
- Truthfulness: unverified-claim, invented-stat, placeholder-content
- Copy: oops-error, buzzword-copy, welcome-back, vague-button, narrated-ui, reassurance-note, staccato-slogan, em-dash

Four rules do not apply here. safe-area-off names only swift. hover-no-focus, hidden-at-rest and token-sprawl name only web and css.

---

## 7. WHAT CODE CANNOT SHOW AND NEEDS A DEVICE

- A simulator or emulator answers layout questions. Gestures, haptics and scrolling performance only show themselves on hardware. Record which you used.
- Scroll performance needs profiling on a real device once a list can grow past a screen or two (`unvirtualized-list`).
- Verify the keyboard on a small phone (`keyboard-cover`).
- Edge-swipe back on iOS and predictive back on Android are gesture behavior. Code shows the handler, not how the gesture feels.
- Rendered touch target sizes and content sitting under system bars need a running app on a device or emulator.
