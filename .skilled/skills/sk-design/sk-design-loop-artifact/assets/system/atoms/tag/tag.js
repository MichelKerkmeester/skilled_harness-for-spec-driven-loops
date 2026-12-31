// ───────────────────────────────────────────────────────────────────
// MODULE: State Tag
// ───────────────────────────────────────────────────────────────────
'use strict';

// The state label on a card: only in trouble and on the item to do next, the column says the rest.

/**
 * Draws the label of a state.
 *
 * @param {Object} i - Item of the board
 * @param {string} [s] - State, the present one when left out
 * @returns {HTMLElement} The label
 */
const stateTag = (i, s = stateOf(i)) =>
  h(
    'span',
    { class: 'tag ' + s },
    s === 'trouble' && troubleReason(i)
      ? troubleReason(i)
      : nextItem === i && s === 'ready'
        ? 'Do this next'
        : STATE_WORDS[s],
  );
