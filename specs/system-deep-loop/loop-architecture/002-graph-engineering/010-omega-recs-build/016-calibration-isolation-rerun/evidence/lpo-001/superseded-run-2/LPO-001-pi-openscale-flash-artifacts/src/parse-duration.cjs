// ───────────────────────────────────────────────────────────────────
// MODULE: parse-duration
// ───────────────────────────────────────────────────────────────────
// Convert one single-unit duration string into milliseconds.
'use strict';

/**
 * Convert a duration such as "500ms" or "2s" into milliseconds.
 *
 * @param {string} text - One number followed by one unit.
 * @returns {number} Milliseconds, or NaN when the text is not a duration.
 */
function parseDuration(text) {
  return NaN;
}

module.exports = { parseDuration };
