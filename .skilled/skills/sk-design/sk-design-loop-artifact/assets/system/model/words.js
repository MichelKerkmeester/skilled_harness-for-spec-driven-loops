// ───────────────────────────────────────────────────────────────────
// MODULE: Words
// ───────────────────────────────────────────────────────────────────
'use strict';

// Month names and the one date format the board uses: a day and a month, with the time when asked.
// Beside them the words for the boxes a done item still has open.

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

/**
 * Writes a date as day and month.
 *
 * @param {string} s - Date as the record wrote it
 * @param {boolean} [t=true] - Add the time when the record has one
 * @returns {string} The date, empty when the record holds none
 */
const formatDate = (s, t = true) =>
  /^\d{4}-(0[1-9]|1[0-2])-\d\d/.test(s)
    ? `${+s.slice(8, 10)} ${MONTHS[s.slice(5, 7) - 1]}` +
      (t && s.length > 10 ? ', ' + s.slice(11, 16) : '')
    : '';

/**
 * Says how many boxes are open.
 *
 * @param {number} n - Open boxes
 * @returns {string} The words
 */
const openBoxWords = (n) => n + (n === 1 ? ' box still open' : ' boxes still open');

// The reason of an unknown item as the box shows it: the first letter big and a
// full stop at the end, so a plain sentence stands as one sentence.
const unknownReason = (i) => {
  const r = String(i.reason || '').trim();
  return r ? r.charAt(0).toUpperCase() + r.slice(1).replace(/[\s.!?]+$/, '') + '.' : '';
};
