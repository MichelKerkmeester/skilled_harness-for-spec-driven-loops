// ───────────────────────────────────────────────────────────────────
// MODULE: Changes
// ───────────────────────────────────────────────────────────────────
'use strict';

// Before and after: per topic how it worked, what changed and how it works now.
// The overview ends with them.

// The three texts of a topic in reading order: the heading, its icon and the field it reads.
const CHANGE_STEPS = [
  ['Before', 'clock', 'before'],
  ['What changed', 'changes', 'change'],
  ['How it works now', 'check', 'after'],
];

/**
 * The specs a topic comes from. A press opens the detail panel of the spec.
 *
 * @param {Object} c - Change with the ids of its specs
 * @returns {HTMLElement|null} The row, or null when no spec of the topic is on this board
 */
const changeSpecs = (c) => {
  const specs = (Array.isArray(c.specs) ? c.specs : []).map((id) => itemById.get(id)).filter(Boolean);
  return specs.length
    ? h(
        'footer',
        { class: 'specs' },
        h('h3', {}, 'Related specs'),
        h(
          'ul',
          {},
          specs.map((i) =>
            h(
              'li',
              {},
              h(
                'button',
                { class: 'spec ' + stateOf(i), title: i.label, onclick: () => showPanel(i) },
                stateIcon(stateOf(i)),
                h('span', { class: 't' }, i.title),
              ),
            ),
          ),
        ),
      )
    : null;
};

/**
 * One topic: its three texts beside each other and the specs below them.
 *
 * @param {Object} c - Change with title, before, change, after and specs
 * @returns {HTMLElement} The topic
 */
const changeBox = (c) =>
  panel(
    c.title,
    '',
    'topic',
    h(
      'div',
      { class: 'steps' },
      CHANGE_STEPS.map(([name, icon, field]) =>
        h('div', { class: 'step ' + field }, h('h3', {}, navIcon(icon), name), h('p', {}, c[field])),
      ),
    ),
    changeSpecs(c),
  );
