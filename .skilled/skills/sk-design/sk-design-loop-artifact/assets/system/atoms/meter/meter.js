// ───────────────────────────────────────────────────────────────────
// MODULE: Meter
// ───────────────────────────────────────────────────────────────────
'use strict';

// The share of done items in a list, and the thin bar that draws it.

/**
 * The share of done items.
 *
 * @param {Array<Object>} l - Items
 * @returns {number} Whole percent, 0 for an empty list
 */
const donePercent = (l) => Math.round((countState('done', l) / (l.length || 1)) * 100);

/**
 * Draws that share as a thin bar. The number stands beside it in words, so the bar is hidden from a screen reader.
 *
 * @param {Array<Object>} l - Items
 * @param {string} [cls] - Extra class
 * @returns {HTMLElement} The bar
 */
const meterBar = (l, cls) => {
  const i = h('i', { style: `width:${donePercent(l)}%` });
  return h('span', { class: 'pbar ' + (cls || ''), 'aria-hidden': 'true' }, i);
};
