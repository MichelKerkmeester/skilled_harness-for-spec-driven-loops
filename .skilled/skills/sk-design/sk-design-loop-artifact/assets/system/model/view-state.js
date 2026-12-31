// ───────────────────────────────────────────────────────────────────
// MODULE: Board View State
// ───────────────────────────────────────────────────────────────────
'use strict';

// What the reader has chosen on the page. It is kept in the browser history, so going back shows
// a view the way it was left. Nothing is sent or stored anywhere else.

let view;

const filter = { group: '', isTroubleOnly: false };

// How many rows of each long list are shown, by the key of the list.
let unfolded = {};

// Set for one drawing after "Show all", so every list opens in full.
let isExpandingAll = false;

// Groups with live work or trouble start open. With many groups only the first two do, because
// the roadmap would otherwise start as one long page.
const openGroups = new Set(
  groups
    .filter((group) => group.list.some((item) => isLive(item) || isTrouble(item)))
    .slice(0, groups.length > 8 ? 2 : 8)
    .map((group) => group.key),
);

// A page opened from a file or inside a frame may refuse this. The board works without it.
function keepState(state, url) {
  try {
    history.replaceState(state, '', url);
  } catch {
    // The address stays as it is.
  }
}
