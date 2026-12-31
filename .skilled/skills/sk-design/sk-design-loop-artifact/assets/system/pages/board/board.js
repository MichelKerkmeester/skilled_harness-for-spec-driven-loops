// ───────────────────────────────────────────────────────────────────
// MODULE: Board View
// ───────────────────────────────────────────────────────────────────
'use strict';

// The board: the lead lines and the lanes of cards, one lane per state.

VIEWS.board = {
  name: 'Board',
  draw() {
    return [
      ...lead(),
      h(
        'p',
        { class: 'hint' },
        'Open a card to see what it waits for, what waits for it and its history.',
      ),
      ...lanes(),
    ];
  },
};
