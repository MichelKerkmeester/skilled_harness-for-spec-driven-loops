// ───────────────────────────────────────────────────────────────────
// MODULE: Board Progress Bar
// ───────────────────────────────────────────────────────────────────
'use strict';

// An empty board has nothing to divide by, so it counts as zero of one.
const meter = (done, all) =>
  h('span', { class: 'meter', 'aria-hidden': 'true' }, h('i', { style: `width:${(done / (all || 1)) * 100}%` }));
