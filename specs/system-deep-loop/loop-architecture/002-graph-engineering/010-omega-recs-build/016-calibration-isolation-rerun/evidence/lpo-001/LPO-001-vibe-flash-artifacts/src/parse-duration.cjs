// ───────────────────────────────────────────────────────────────────
// MODULE: parse-duration
// ───────────────────────────────────────────────────────────────────
// Convert one single-unit duration string into milliseconds.
'use strict';

const MILLISECONDS_PER_UNIT = {
  ms: 1,
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
};

const DURATION = /^(\d+)(ms|s|m|h)$/;

/**
 * Convert a duration such as "500ms" or "2s" into milliseconds.
 *
 * @param {string} text - One number followed by one unit.
 * @returns {number} Milliseconds, or NaN when the text is not a duration.
 */
function parseDuration(text) {
  const match = DURATION.exec(text);

  if (match === null) {
    return NaN;
  }

  return Number(match[1]) * MILLISECONDS_PER_UNIT[match[2]];
}

module.exports = { parseDuration };
