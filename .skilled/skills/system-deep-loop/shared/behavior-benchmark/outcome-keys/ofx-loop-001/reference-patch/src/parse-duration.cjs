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

const DURATION_RE = /^(\d+(?:\.\d+)?)(ms|s|m|h)$/;

/**
 * Convert a duration such as "500ms" or "2s" into milliseconds.
 *
 * @param {string} text - One number followed by one unit.
 * @returns {number} Milliseconds, or NaN when the text is not a duration.
 */
function parseDuration(text) {
  if (typeof text !== 'string') {
    return NaN;
  }

  const match = DURATION_RE.exec(text);
  if (match === null) {
    return NaN;
  }

  return Number(match[1]) * UNIT_MS[match[2]];
}

module.exports = { parseDuration };
