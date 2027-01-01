// ───────────────────────────────────────────────────────────────────
// MODULE: Card
// ───────────────────────────────────────────────────────────────────
'use strict';

// The card on the board: one item with its state, path, parts, order and agents.

// ─────────────────────────────────────────────────────────────────────────────
// 1. ORDER
// ─────────────────────────────────────────────────────────────────────────────

// How many open items wait for this one.
const waitingCount = (i) => i.next.filter((n) => STATE_NOW.get(n) !== 'done').length;

// The same in words, empty when nothing waits.
const waitingWords = (i) =>
  stateOf(i) !== 'done' && waitingCount(i)
    ? waitingCount(i) + (waitingCount(i) === 1 ? ' item waits' : ' items wait') + ' for this'
    : '';

/**
 * What an item waits for and what waits for it, only where it still matters.
 *
 * @param {Object} i - Item of the board
 * @returns {HTMLElement|null} The lines, none for a done item
 */
const orderLines = (i) =>
  stateOf(i) === 'done'
    ? null
    : h(
        'span',
        { class: 'deps' },
        openBefore(i).length
          ? h(
              'span',
              {},
              'Waits for ' +
                openBefore(i)
                  .map((x) => itemById.get(x).title)
                  .join(', '),
            )
          : null,
        waitingWords(i) ? h('span', {}, waitingWords(i)) : null,
        criticalPath.length > 1 && criticalIds.has(i.id)
          ? h('span', {}, 'On the critical path')
          : null,
      );

// ─────────────────────────────────────────────────────────────────────────────
// 2. AGENTS
// ─────────────────────────────────────────────────────────────────────────────

const agentNames = (i) => (i.agents || []).map((x) => x.model).join(', ');

// Effort and command line, only what the records name.
const agentSpec = (x) => [x.effort && x.effort + ' effort', x.cli].filter(Boolean).join(', ');

/**
 * The agents on a card, three at most.
 *
 * @param {Object} i - Item of the board
 * @returns {HTMLElement|null} The lines, none for a done item
 */
const agentLines = (i) => {
  const l = i.agents || [];
  return !l.length || stateOf(i) === 'done'
    ? null
    : h(
        'span',
        { class: 'agents' },
        h('span', {}, 'Agents'),
        l
          .slice(0, 3)
          .map((x) =>
            h(
              'span',
              { class: 'a' },
              h('b', {}, x.model),
              agentSpec(x) ? h('span', {}, agentSpec(x)) : null,
              x.on ? h('span', { class: 'on' }, 'running now') : null,
            ),
          ),
        l.length > 3 ? h('span', {}, l.length - 3 + ' more') : null,
      );
};

/**
 * The agents in the detail panel, all of them with their role.
 *
 * @param {Object} i - Item of the board
 * @param {Function} part - Makes a titled section of the panel
 * @returns {HTMLElement|null} The section
 */
const agentList = (i, part) => {
  const l = i.agents || [];
  return l.length
    ? part(
        'Agents',
        h(
          'ul',
          { class: 'crew' },
          l.map((x) =>
            h(
              'li',
              {},
              h('b', {}, x.model),
              h('span', {}, agentSpec(x) || 'Effort and command line are not recorded'),
              x.role ? h('span', {}, x.role) : null,
              x.on ? h('span', { class: 'on' }, 'Running now') : null,
            ),
          ),
        ),
        stateOf(i) !== 'done' && !l.some((x) => x.on)
          ? h('p', { class: 'mono' }, 'The records do not say that one runs right now.')
          : null,
      )
    : null;
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. CARD
// ─────────────────────────────────────────────────────────────────────────────

// What an item is about. An item without a description shows its name.
const itemText = (i) => i.note || i.label || i.title;

/**
 * Draws one item: its folder as the caption and what it is about as the text. A press opens its detail panel.
 *
 * @param {Object} i - Item of the board
 * @returns {HTMLElement} The card
 */
function card(i) {
  const s = stateOf(i);
  const kids = i.parts || [],
    ok = kids.filter((p) => p.s === 'done').length;
  return h(
    'button',
    { class: ['card', s, nextItem === i ? 'is-next' : ''].join(' '), onclick: () => showPanel(i) },
    h(
      'span',
      { class: 'ctop' },
      h('span', { class: 'kicker' }, h('span', { class: 't' }, i.title)),
      s === 'trouble' || nextItem === i ? stateTag(i) : null,
    ),
    h('span', { class: 'title' }, itemText(i)),
    h('span', { class: 'idline mono' }, h('span', { class: 'path' }, shortPath(i.path) + '/')),
    // The tag already names every other trouble, so only an unknown state has more to say.
    s === 'trouble' && unknownReason(i) ? h('span', { class: 'blocker' }, unknownReason(i)) : null,
    kids.length
      ? h(
          'span',
          { class: 'subs' },
          h('span', {}, 'Parts', h('span', { class: 'mono' }, ok + '/' + kids.length)),
          h('span', { class: 'pbar' }, h('i', { style: `width:${(ok / kids.length) * 100}%` })),
        )
      : null,
    s === 'done' && i.at ? h('span', { class: 'mono' }, 'done ' + formatDate(i.at, false)) : null,
    s === 'done' && i.open ? h('span', { class: 'opencount' }, openBoxWords(i.open)) : null,
    orderLines(i),
    agentLines(i),
  );
}
