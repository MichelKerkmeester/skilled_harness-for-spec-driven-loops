// ───────────────────────────────────────────────────────────────────
// MODULE: Lead
// ───────────────────────────────────────────────────────────────────
'use strict';

// What stands above the overview and the board: the figures strip, the item to do next,
// the critical path and the trouble line.

/**
 * Moves to the items of a state: their lane, or their group when the board shows a list. Opens
 * the board first when another view is open.
 *
 * @param {string} s - State of the items
 */
function goLane(s) {
  if (openView === 'board' && viewType === 'list') {
    filter.by = 'state';
    shutGroups.delete(s);
    refresh();
    $('#f-' + s)?.scrollIntoView({ block: 'center', behavior: scrollBehavior() });
    return;
  }
  const e = $('#lane-' + s);
  if (e) e.scrollIntoView({ block: 'nearest', inline: 'start', behavior: scrollBehavior() });
  else {
    pendingLane = s;
    location.hash = 'board';
  }
}

/**
 * The strip of figures. A press on a state moves to its lane.
 *
 * @returns {HTMLElement} The strip
 */
function figures() {
  const l = itemsInGroup();
  const cell = (s, name, n, sub) =>
    h(
      'button',
      { class: 'fig ' + s + (n ? '' : ' zero'), onclick: () => goLane(s) },
      h('span', { class: 'ft' }, name),
      h('span', { class: 'fv' }, h('strong', {}, n), h('small', {}, sub)),
    );
  return h(
    'div',
    { class: 'figs', role: 'group', 'aria-label': 'Items by state' },
    h(
      'div',
      { class: 'fig prog-cell' },
      h(
        'span',
        { class: 'ft' },
        'Progress',
        h('span', { class: 'mono' }, countState('done', l) + '/' + l.length),
      ),
      h('span', { class: 'fv' }, h('strong', {}, donePercent(l) + '%'), h('small', {}, 'done')),
      meterBar(l),
    ),
    cell('running', 'Running', countState('running', l), countState('review', l) + ' in review'),
    cell('waiting', 'Waiting', countState('waiting', l), countState('ready', l) + ' ready'),
    cell(
      'trouble',
      'Trouble',
      countState('trouble', l),
      countState('trouble', l) ? 'needs a look' : 'all clear',
    ),
    h(
      'a',
      { class: 'fig asks', href: '#decisions' },
      h('span', { class: 'ft' }, 'Questions'),
      h('span', { class: 'fv' }, h('strong', {}, D.need.length), h('small', {}, 'for you')),
    ),
  );
}

/**
 * Everything above the overview and the board.
 *
 * @returns {Array<HTMLElement|null>} The strip, the next item, the critical path and the trouble line
 */
function lead() {
  const l = itemsInGroup();
  const bad = l.filter((i) => stateOf(i) === 'trouble');
  return [
    figures(),
    nextItem
      ? h(
          'button',
          { class: 'next', onclick: () => showPanel(nextItem) },
          h('span', { class: 'flag' }, 'Do this next'),
          h(
            'span',
            { class: 't' },
            h('b', {}, nextItem.title),
            '. Ready now and opens the way for ' + reachedFrom(nextItem.id).size + ' items.',
          ),
        )
      : null,
    criticalPath.length > 1
      ? h(
          'div',
          { class: 'crit' },
          h('h2', {}, 'Critical path'),
          h(
            'ol',
            {},
            criticalPath.slice(0, 6).map((id) =>
              h(
                'li',
                {},
                h(
                  'button',
                  {
                    class: 'node-pill',
                    'aria-label': `${itemById.get(id).title}, ${STATE_WORDS[STATE_NOW.get(id)]}`,
                    title: shortPath(itemById.get(id).path) + ', ' + STATE_WORDS[STATE_NOW.get(id)],
                    onclick: () => showPanel(itemById.get(id)),
                  },
                  itemById.get(id).title,
                ),
              ),
            ),
          ),
          criticalPath.length > 6
            ? h('span', { class: 'sum' }, criticalPath.length - 6 + ' more')
            : null,
        )
      : null,
    bad.length
      ? h(
          'div',
          { class: 'warn' },
          navIcon('warn'),
          h('b', {}, 'Trouble:'),
          bad.map((i) =>
            h(
              'button',
              { onclick: () => showPanel(i) },
              h('b', {}, i.title),
              ' ' + troubleReason(i).toLowerCase(),
            ),
          ),
        )
      : null,
  ];
}
