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
  if (typeof text !== 'string') {
    return NaN;
  }

  const match = /^(\d+(?:\.\d+)?)(ms|s|m|h)$/.exec(text);
  if (!match) {
    return NaN;
  }

  const value = Number(match[1]);
  const unit = match[2];
  const millisecondsPerUnit = {
    ms: 1,
    s: 1000,
    m: 60000,
    h: 3600000,
  };

  return value * millisecondsPerUnit[unit];
}

module.exports = { parseDuration };
