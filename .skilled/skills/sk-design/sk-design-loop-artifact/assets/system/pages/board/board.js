// ───────────────────────────────────────────────────────────────────
// MODULE: Board View
// ───────────────────────────────────────────────────────────────────
'use strict';

// The board: the lead lines and every item, as cards in lanes or as rows in a list. Both show the
// same items under the same filter. The choice is remembered in this browser.

/**
 * Chooses cards or rows and remembers it. A browser without storage still gets the choice.
 *
 * @param {string} type - board or list
 */
function setViewType(type) {
  viewType = type;
  try {
    localStorage.setItem('board-view', type);
  } catch {}
}

// The switch between the two, above the items.
const viewTypeSwitch = () =>
  h(
    'div',
    { class: 'viewtype' },
    h(
      'div',
      { class: 'seg', role: 'group', 'aria-label': 'View type' },
      [
        ['board', 'Board'],
        ['list', 'List'],
      ].map(([k, name]) =>
        switchButton('as-' + k, name, k, viewType === k, () => setViewType(k)),
      ),
    ),
    h(
      'p',
      { class: 'hint' },
      'Open an item to see its files, what it waits for and its history.',
    ),
  );

VIEWS.board = {
  name: 'Board',
  draw() {
    return [...lead(), viewTypeSwitch(), ...(viewType === 'list' ? [listBox()] : lanes())];
  },
};
