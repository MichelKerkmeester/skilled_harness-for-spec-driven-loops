// ───────────────────────────────────────────────────────────────────
// MODULE: parse-duration
// ───────────────────────────────────────────────────────────────────
// Convert one single-unit duration string into milliseconds.
'use strict';

const UNIT_MS = {
  ms: 1,
  s: 1000,
  m: 60000,
  h: 3600000,
};

// The unit alternation tries "ms" before "m", so "500ms" cannot parse as
// "500 m" with a leftover "s". The anchors reject compound input such as
// "1h30m", and callers read NaN as "not a duration".
const DURATION = /^(\d+(?:\.\d+)?)(ms|s|m|h)$/;

/**
 * Convert a duration such as "500ms" or "2s" into milliseconds.
 *
 * @param {string} text - One number followed by one unit, with no whitespace.
 * @returns {number} Milliseconds, or NaN when the text is not a duration.
 */
function parseDuration(text) {
  const match = typeof text === 'string' ? DURATION.exec(text) : null;
  if (match === null) {
    return NaN;
  }
  return Number(match[1]) * UNIT_MS[match[2]];
}

module.exports = { parseDuration };
