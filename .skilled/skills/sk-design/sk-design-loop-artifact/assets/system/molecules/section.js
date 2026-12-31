// ───────────────────────────────────────────────────────────────────
// MODULE: Board Section
// ───────────────────────────────────────────────────────────────────
'use strict';

/**
 * A titled part of a view.
 *
 * @param {number} tier - 1 to act on, 2 for what is going on, 3 for the record
 * @param {string} title - Title
 * @param {number|string} count - Count beside the title, left out when zero
 * @param {HTMLElement} body - What stands in it
 * @param {string} [under] - Quiet line below the title
 * @param {string} [id] - Name a link can jump to
 * @returns {HTMLElement} The section
 */
function section(tier, title, count, body, under, id) {
  return h(
    'section',
    // A jump moves focus here, which only works on a part that can hold it.
    { class: 'tier-' + tier, id, tabindex: id ? '-1' : null },
    h('h2', {}, title, count ? h('span', { class: 'count' }, count) : null),
    under ? h('p', { class: 'under facts' }, under) : null,
    body,
  );
}

const plainList = () => h('div', { class: 'plain' });

// The name of a view with its count and controls. The overview has its own head.
const pageHead = (title, count, ...controls) =>
  h('div', { class: 'page-head' }, h('h1', {}, title, h('span', { class: 'count' }, count)), controls.flat());
