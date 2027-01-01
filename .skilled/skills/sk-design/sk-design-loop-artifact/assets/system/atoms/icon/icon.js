// ───────────────────────────────────────────────────────────────────
// MODULE: Icons
// ───────────────────────────────────────────────────────────────────
'use strict';

// State words, state icons and navigation icons. Every icon is a small svg drawn from a path.

// ─────────────────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// The word a reader sees for each state.
const STATE_WORDS = {
  waiting: 'Waiting',
  ready: 'Ready',
  running: 'Running',
  review: 'In review',
  trouble: 'Trouble',
  done: 'Done',
};

// The reason behind the trouble state, by the flag of the record.
const FLAG_WORDS = {
  failed: 'Check failed',
  stale: 'Changed since its check',
  records: 'Records disagree',
  stopped: 'Stopped',
};

// Class f fills a shape and class k draws in the colour of the surface.
const RING = '<circle cx="8" cy="8" r="6"/>';
const STATE_SHAPES = {
  waiting: '<circle cx="8" cy="8" r="6" stroke-dasharray="2.4 2.6"/>',
  ready: RING + '<path class="f" d="M6.6 5.4v5.2L10.8 8z"/>',
  running: RING + '<path class="f" d="M8 2a6 6 0 0 1 0 12z"/>',
  review: RING + '<circle class="f" cx="8" cy="8" r="2.6"/>',
  trouble: '<circle class="f" cx="8" cy="8" r="7"/><path class="k" d="M8 4.4v4.2M8 11.2v.2"/>',
  done: '<circle class="f" cx="8" cy="8" r="7"/><path class="k" d="M4.8 8.2l2.2 2.2 4.2-4.4"/>',
};

/**
 * Draws the icon of a state.
 *
 * @param {string} s - State
 * @returns {SVGElement} The icon
 */
const stateIcon = (s) => svg('ic ' + s, 16, STATE_SHAPES[s]);

// The shapes of every icon that marks a view, a control or a sign.
const NAV_SHAPES = {
  overview: '<path d="M4 15V9M9 15V3M14 15v-4"/>',
  board: '<path d="M2.5 3h13v12h-13zM7 3v12M11 3v8"/>',
  list: '<path d="M3 4.5h.01M3 9h.01M3 13.5h.01M6.5 4.5H15M6.5 9H15M6.5 13.5H15"/>',
  graph:
    '<circle cx="4" cy="9" r="2"/><circle cx="14" cy="4" r="2"/><circle cx="14" cy="14" r="2"/><path d="M6 8.2l6-3.2M6 9.8l6 3.2"/>',
  decisions:
    '<circle cx="9" cy="9" r="6.5"/><path d="M7 7.2a2 2 0 1 1 2.8 1.8c-.6.3-.8.6-.8 1.2M9 12.6v.1"/>',
  changes: '<path d="M3 6h11M11 3l3 3-3 3M15 12H4M7 9l-3 3 3 3"/>',
  search: '<circle cx="8" cy="8" r="4.5"/><path d="M11.5 11.5L15 15"/>',
  mark: '<circle cx="9" cy="9" r="6.5"/><circle cx="9" cy="9" r="2.5"/><path d="M9 2.5v4M14.6 12.2l-3.4-2M3.4 12.2l3.4-2"/>',
  folder: '<path d="M2.5 4.5h4.5l1.5 2h7v8h-13z"/>',
  file: '<path d="M4.5 2.5h6L14 6v9.5H4.5zM10.5 2.5V6H14"/>',
  close: '<path d="M4.5 4.5l9 9M13.5 4.5l-9 9"/>',
  caret: '<path d="M5 7l4 4 4-4"/>',
  check: '<path d="M4 9.5l3.2 3.2L14 5.5"/>',
  chain:
    '<path d="M7.5 10.5l3-3M8 5l1.2-1.2a2.9 2.9 0 0 1 4.1 4.1L12 9.2M10 13l-1.2 1.2a2.9 2.9 0 0 1-4.1-4.1L6 8.8"/>',
  lock: '<path d="M4 8.5h10v7H4zM6 8.5V5.8a3 3 0 0 1 5.8-1.1"/>',
  star: '<path class="f" d="M9 2l2 4.5 4.9.5-3.7 3.3 1 4.8L9 12.7l-4.2 2.4 1-4.8L2.1 7 7 6.5z"/>',
  bolt: '<path class="f" d="M10 1.5L4 10h4l-1 6.5L13 8H9z"/>',
  clock: '<circle cx="9" cy="9" r="6.5"/><path d="M9 5.5V9l2.5 2"/>',
  sun: '<circle cx="9" cy="9" r="3.2"/><path d="M9 1.8v1.7M9 14.5v1.7M1.8 9h1.7M14.5 9h1.7M3.9 3.9l1.2 1.2M12.9 12.9l1.2 1.2M14.1 3.9l-1.2 1.2M5.1 12.9l-1.2 1.2"/>',
  moon: '<path d="M15 10.6A6.3 6.3 0 1 1 7.4 3a5 5 0 0 0 7.6 7.6z"/>',
  plus: '<path d="M9 3.5v11M3.5 9h11"/>',
  minus: '<path d="M3.5 9h11"/>',
  fit: '<path d="M3 6.5V3h3.5M11.5 3H15v3.5M15 11.5V15h-3.5M6.5 15H3v-3.5"/>',
  warn: '<path d="M9 2.5l7 12.5H2zM9 7v4M9 13v.1"/>',
  group: '<path d="M9 2.5l7 3.5-7 3.5L2 6zM2 9.5l7 3.5 7-3.5"/>',
};

/**
 * Draws the icon of a view or a control.
 *
 * @param {string} n - Name in NAV_SHAPES
 * @returns {SVGElement} The icon
 */
const navIcon = (n) => svg('nav-ic', 18, NAV_SHAPES[n]);
