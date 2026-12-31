// ───────────────────────────────────────────────────────────────────
// MODULE: Board Kanban Lane
// ───────────────────────────────────────────────────────────────────
'use strict';

// Cards shown before the reader asks for more. Open and done lanes grow long, the lanes with
// live work and trouble show more of it.
const LANE_LENGTHS = { open: 8, done: 6 };
const LANE_LENGTH = 12;

function kanbanCard(item, note, proof) {
  return h(
    'button',
    { class: 'card', type: 'button', onclick: (e) => showPanel(item, e.currentTarget) },
    h('span', { class: 'item-title' }, item.title),
    item.flag ? h('span', { class: 'flag' }, stateIcon('trouble'), troubleText(item)) : null,
    note ? h('span', { class: 'soft' }, note) : null,
    // With one group chosen, every card would say the same group.
    factsLine([item.id, filter.group ? '' : item.group]),
    factsLine([lastChange(item), proof]),
  );
}

/**
 * One lane with its cards.
 *
 * @param {string} state - State of the lane
 * @param {Object[]} inLane - Items of that state, in order
 * @param {string} none - Sentence for an empty lane
 * @returns {HTMLElement} The lane
 */
function kanbanLane(state, inLane, none) {
  const notes = state === 'open' ? sharedText(inLane, 'note', 'No note yet.') : null;
  const proofs = state === 'done' ? sharedText(inLane, 'proof', 'No proof recorded') : null;
  const line = sharedLine(notes || proofs || { line: '' });
  const card = (item) =>
    kanbanCard(
      item,
      // An open item in trouble keeps its own note, even when others share it.
      notes && !isTrouble(item) ? notes.of(item) : item.note,
      proofs ? proofs.of(item) : item.proof,
    );
  return h(
    'div',
    { class: 'lane ' + state, id: 'lane-' + state, tabindex: '-1', 'aria-label': STATE_WORDS[state], 'data-s': state },
    h(
      'div',
      { class: 'lane-head' },
      h(
        'h2',
        {},
        h(
          'span',
          { class: 'lane-label' },
          stateIcon(state === 'unknown' ? 'trouble' : state),
          STATE_WORDS[state],
        ),
        h('span', { class: 'count' }, inLane.length),
      ),
      line ? h('p', { class: 'lane-note' }, line) : null,
    ),
    foldList(h('ul'), inLane, card, { none, tag: 'li', first: LANE_LENGTHS[state] || LANE_LENGTH }),
  );
}
