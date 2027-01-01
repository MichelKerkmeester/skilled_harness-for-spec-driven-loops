---
title: Generic Design Signs
description: What to look for when a screen reads as generic, ordered by what hurts users most.
trigger_phrases:
  - "generic design signs"
  - "design smells to check on a screen"
  - "what makes a screen look like a template"
importance_tier: important
contextType: reference
version: 1.0.0.0
---

# Generic Design Signs

Check in this order. Friction and truth before looks. Users complain about broken tasks and false claims far more than about style.

A real brand choice wins over a sign on this list. When the product truly uses a pattern, that pattern stays. A healthy screen stays as it is.

---

## 1. User friction

- **Frequent controls moved or buried in settings.** People cannot find what they use daily. Keep frequent controls where they are.
- **A known gesture reassigned a new meaning.** Muscle memory betrays the user mid-task. Leave standard gestures alone.
- **Extra steps added to core tasks or the task buried screens deep.** Every added step loses people. Put the main task one step away.
- **An AI feature that cuts in on the core task or squats on the best spot with no dismiss** `sparkle-icon`. The assistant blocks the tool. Hand the core task its spot back.
- **Marketing that breaks into a task: ads, promos, rating prompts or popups.** The interruption breaks concentration. Keep marketing out of the task flow.
- **Destructive or upsell icons sitting beside a common tap target.** One mis-tap costs money or data. Keep destructive actions away from frequent ones.
- **Frequent actions beyond easy thumb reach.** Stretching strains the hand. Keep frequent actions low on the screen.
- **Controls that appear fine but do nothing, answer late or fire the wrong item.** False affordance destroys trust. Make each control respond or look disabled.
- **Key actions clipped or unreachable on certain screen sizes.** Some users cannot act at all. Test every size.
- **Read, unread, selected and active states that look identical.** Users cannot see what is new. Give every state its own look.
- **Layouts where padding and chrome eat most of the screen.** Content shrinks while chrome grows. Hand the space back to the content.

## 2. Untrue content

- **A failed load presented as an empty state.** A failure looks like absence. Show the error with a retry.
- **A total computed from a single page of results.** The number misleads. Compute over all data or state the scope.
- **Stale lists labeled "recent" and cached data labeled "live".** The label lies. Make the label match the data.
- **A button that lands somewhere other than its label says.** The label breaks trust. Make the destination match the label.
- **Stat tiles carrying invented or placeholder numbers** `invented-stat`. Fake numbers mislead decisions. Use real data or mark it as a sample.
- **Social proof or speed claims that nobody supplied** `unverified-claim`. Unverified claims erode trust. Remove them or cite a source.
- **Placeholder people and content still in place** `placeholder-content`. Placeholders look like real content. Swap in real data or clearly marked samples.
- **Claims about trust or privacy that the code contradicts.** The claim and the code fight. Bring the code in line with the claim.
- **Logos that are wrong or approximate.** A wrong logo misrepresents a brand. Use the right asset.

## 3. A website inside a phone

- **A hamburger menu where the few top destinations should be tabs** `drawer-nav`. Hiding main destinations slows navigation. Put the top destinations in tabs.
- **Hero banners, feature grids or footers from marketing inside the app.** Marketing content wastes app space. Keep the app for tasks.
- **Breadcrumbs inside the app** `breadcrumbs-in-app`. Breadcrumbs belong to websites. Use the platform back pattern.
- **Tables too wide for the screen or controls that depend on hover** `hover-only`. Hover does not exist on touch. Design for tap.
- **Hand-built back buttons or nav bars that drop native gestures** `back-gesture`. Custom chrome breaks platform habits. Use the system back.
- **A centered modal where a sheet or pushed screen fits better.** The wrong container disorients. Pick the container that fits the task.
- **Text links doing the job of buttons.** Small targets frustrate taps. Use real buttons.
- **A single long form on one screen, fields in no sensible order and no input types.** Long forms exhaust. Split the form into steps with good defaults.

## 4. Interaction and states

- **Tappable things with no pressed state.** Without feedback users wonder if the tap registered. Give every tap a visible pressed state.
- **Just the happy path, with no loading, empty, error or offline states.** Real data is messy. Design for every state.
- **One spinner for all content, even when the shape is known.** A generic spinner hides progress. Show loading that matches the content shape.
- **The keyboard hides the focused input** `keyboard-cover`, a wrong keyboard type appears, no submit action and no easy dismiss. Users cannot see what they type. Scroll the input into view and choose the right keyboard type.
- **Content sitting under the notch, the home indicator or the system bars** `safe-area-off`. Content hides behind system UI. Keep content inside the safe areas.
- **Predictive back or swipe back that stops working** `back-gesture`. Broken gestures trap users. Keep the system navigation working.
- **Long lists that never refresh and never virtualize** `unvirtualized-list`. Long lists lag and stale data shows. Add a refresh gesture and virtualize the rows.
- **All elements fade and slide in when the screen mounts** `entrance-everywhere` or motion that blocks input. Constant motion distracts. Animate only what needs attention.
- **Habit motion: every property gets a transition** `transition-all`, cards that swell on hover `hover-scale`, badges and dots that pulse without end `decorative-pulse`. Motion without reason tires the eye. Animate with purpose.
- **Animating width, height, position or spacing** `animate-layout`. Layout animation janks. Animate only transform and opacity.
- **Numbers that count up from zero at page load** `count-up`. The animation wastes time and hints at live data. Show the number.
- **Haptics firing on everything or silent where confirmation matters.** The wrong buzz teaches the wrong lesson. Reserve haptics for confirmation.
- **Heights and text sizes locked so they clip under enlarged text** `fixed-text-size`. Enlarged text breaks the layout. Let the content flow.
- **A click handler on a non-interactive element** `clickable-div`. Keyboard and screen reader users cannot reach the action. Use a real button or link.
- **No focus style at all** `focus-removed` or hover styles with no focus equivalent `hover-no-focus`. Keyboard users get lost. Give every interactive element a visible focus ring.
- **Viewport rules or page-wide touch settings that block pinch zoom** `zoom-disabled`. Users cannot enlarge content. Let the browser zoom.
- **Images that carry content but have no alt text** `img-no-alt`. Screen reader users miss the content. Add alt text or mark decoration as empty.
- **Animation that ignores reduced motion** `reduced-motion`. Motion-sensitive users get no relief. Honor the preference.
- **Content invisible at rest until a script reveals it** `hidden-at-rest`. If the script fails the page ships blank. Render visible first and animate from there.
- **Right-to-left pages without dir, lang or logical properties** `rtl-physical`. Right-to-left text breaks. Set the direction and use logical properties.
- **Placeholders doing the job of labels in form fields** `placeholder-label`. The label vanishes once the user types. Use real labels.

## 5. The old generated look

- **The purple-to-pink gradient wash on heroes, buttons and backgrounds** `slop-gradient`. It reads as the 2023 template. Pick a palette from the product.
- **Leftovers of the project template: its color as the theme, its start screen, its page title** `template-theme`. Leftovers say unfinished. Replace them with product branding.
- **The library default indigo or violet used as the accent** `default-accent`. A library default is not a brand. Choose on purpose.
- **Gradient text, shadows that glow, decorative blobs and glass on every surface** `gradient-text` `glow-shadow` `decorative-blob` `glass-everywhere`. Effects without purpose only decorate. Remove each one or justify it.
- **Sparkle icons or emoji used in place of real icons** `sparkle-icon` `emoji-icon`. Stock icons read as generic. Choose icons that carry meaning here.
- **Stock feature icons at their default size and stroke** `default-lucide`. A library default says no design decision was made. Choose with intent.
- **Cards nested inside other cards** `nested-cards`. The nesting adds visual noise. Flatten the hierarchy.
- **Pill badges on non-status things plus "New" or "Beta" badges written into markup with nothing that turns them off** `static-badge`. Badges that never change mislead. Tie badges to real state.

## 6. The new tasteful default

- **An all-white or off-white screen where each group sits in a card with rounded corners, a thin border and a soft drop shadow, all sharing one radius.** Uniform cards flatten hierarchy. Vary the structure to match the content.
- **A lone blue or black accent, with no other color in the palette doing work.** A single accent does no work. Let color carry meaning.
- **Every row opens with an icon inside a tinted rounded square** `icon-tile`. Repeated tiles add noise. Use icons only where they help.
- **A thick colored stripe along one edge of a card or panel** `edge-stripe`. The stripe decorates without meaning. Let borders follow the content structure.
- **"01", "02", "03" above cards that are not real steps** `decorative-numbering`. Numbers imply a sequence. Remove them where there is no order.
- **A small colored dot next to labels with no status behind it** `status-dot`. The decoration reads as information. Remove dots that mean nothing.
- **Headers like "Overview" or "Quick actions" set in gray capitals with letter spacing** `tracked-caps-label`. This is a template habit. Use clear headings.
- **A single word of a heading colored, italicized or highlighted** `accent-word`. Singling out one word is a template trick. Style the whole heading or none of it.
- **Metadata joined by middle dots and an arrow attached to every link or button label** `template-punctuation`. The same punctuation everywhere reads as template. Write labels that read naturally.
- **Large empty margins sold as calm.** Empty space can starve the content. Give the content the room.
- **A gray subtitle under every title that restates it in different words.** The repetition adds noise. Cut it.
- **A row of three stats leading off every main screen.** Not every screen needs a stat row. Show what this screen needs.
- **One size and weight for every task or a web font downloaded to replace good system type with no brand reason** `default-font`. A single size flattens the hierarchy. Use a type scale.
- **The heaviest weight, 900, on headings and labels inside app screens** `heavy-weight`. Heavy type shouts inside a tool. Reserve heavy weight for emphasis.
- **The same spacing everywhere so nothing groups or spacing picked by eye with no grid** `off-grid-spacing`. Spacing chosen by eye looks sloppy. Use a spacing scale.
- **Radii and weights picked rule by rule** `token-sprawl`. Too many one-off values breed inconsistency. Choose a small set of steps and stay on them.
- **Text centered where a flush-left list would read faster.** Centered lines slow scanning. Align text to the reading direction.
- **Gray text with too little contrast on tinted backgrounds.** Readers with low vision lose the text. Meet the contrast floors.
- **Captions, annotations and callouts with no information in them.** Filler wastes attention. Cut what teaches nothing.
- **Two buttons that do the same job.** Two controls for one job confuse. Keep a single clear action.

## 7. Copy

- **Buzzwords like "seamless", "supercharge", "effortless", "all in one place" or "unlock your potential"** `buzzword-copy`. Empty words say nothing specific. Write what the product does.
- **"Welcome back!" given the best spot on the screen** `welcome-back`. A greeting wastes the prime spot. Lead with the task.
- **An "Oops! Something went wrong" message with no cause given and no next step** `oops-error`. Vague errors help nobody. Name the cause and the fix.
- **A subtitle that restates the title.** Repetition wastes reading time. Add new information or cut it.
- **Exclamation marks used as personality.** They tire the reader. Use them rarely.
- **A button labeled "Submit" when a verb could say what happens** `vague-button`. A vague label hides what happens next. Name the action.
- **Text that narrates what the interface does** `narrated-ui`. Narration talks down to the reader. Trust the design.
- **Reassurance notes tucked under every button** `reassurance-note`. Reassurance repeated everywhere breeds doubt. State the policy once, where it matters.
- **Slogans built from one-word sentences** `staccato-slogan`. Choppy slogans read as filler. Write real sentences.
- **Em dashes used to join phrases in short interface copy** `em-dash`. They clutter short text. Swap them for a period or comma.
