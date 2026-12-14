// ───────────────────────────────────────────────────────────────────
// MODULE: parse-duration
// ───────────────────────────────────────────────────────────────────
// Convert one single-unit duration string into milliseconds.
'use strict';

// Milliseconds per unit, one entry for each unit the parser accepts.
const UNIT_MS = {
  ms: 1,
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
};

/**
 * Convert a duration such as "500ms" or "2s" into milliseconds.
 *
 * @param {string} text - One number followed by one unit.
 * @returns {number} Milliseconds, or NaN when the text is not a duration.
 */
function parseDuration(text) {
  const match = /^(\d+)(ms|s|m|h)$/.exec(text);
  if (!match) {
    return NaN;
  }
  return Number(match[1]) * UNIT_MS[match[2]];
}

module.exports = { parseDuration };
