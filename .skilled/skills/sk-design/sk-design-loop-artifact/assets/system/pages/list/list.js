// ───────────────────────────────────────────────────────────────────
// MODULE: List View
// ───────────────────────────────────────────────────────────────────
'use strict';

// The list: every item as a row, grouped by group or by state, with a filter for ready work.

// On a large board the finished groups start closed.
const shutGroups = new Set(
  isLarge
    ? [
        ...groups
          .filter((g) => g.items.every((i) => STATE_NOW.get(i.id) === 'done'))
          .map((g) => g.id),
        'done',
      ]
    : [],
);

/**
 * The rows in their groups. A search opens every group, so no match stays hidden.
 *
 * @returns {HTMLElement} The groups, or the words for an empty result
 */
function listRows() {
  const l = shownItems();
  if (!l.length)
    return h(
      'p',
      { class: 'none' },
      'No item matches. ',
      h('button', { class: 'btn', onclick: clearFilter }, 'Show all'),
    );
  const row = (i) =>
    h(
      'button',
      { class: 'lrow ' + stateOf(i), onclick: () => showPanel(i) },
      stateIcon(stateOf(i)),
      h('span', { class: 'title' }, i.title, h('span', { class: 'mono' }, shortPath(i.path) + '/')),
      h(
        'span',
        { class: 'tags' },
        waitingWords(i) ? h('span', { class: 'waits' }, waitingWords(i)) : null,
        troubleReason(i)
          ? h('span', { class: 'tag trouble' }, troubleReason(i))
          : filter.by === 'group'
            ? h('span', { class: 'state ' + stateOf(i) }, STATE_WORDS[stateOf(i)])
            : h('span', { class: 'chip' }, i.g.title),
        stateOf(i) === 'done' && i.open
          ? h('span', { class: 'opencount' }, openBoxWords(i.open))
          : null,
        agentNames(i) && stateOf(i) !== 'done'
          ? h(
              'span',
              { class: 'waits' },
              i.agents[0].model +
                (i.agents.length > 1 ? ' and ' + (i.agents.length - 1) + ' more' : ''),
            )
          : null,
      ),
      h('span', { class: 'mono date' }, formatDate(i.at, false)),
    );
  const secs =
    filter.by === 'group'
      ? groups.map((g) => [g.id, null, g.title, l.filter((i) => i.g === g), true])
      : LIST_ORDER.map((s) => [
          s,
          h('span', { class: s }, stateIcon(s)),
          STATE_WORDS[s],
          l.filter((i) => stateOf(i) === s),
        ]);
  return h(
    'div',
    {},
    secs
      .filter((s) => s[3].length)
      .map(([k, m, t, x, g]) =>
        h(
          'section',
          { class: 'lgroup' },
          h(
            'h2',
            {},
            h(
              'button',
              {
                id: 'f-' + k,
                'aria-expanded': String(!shutGroups.has(k)),
                onclick: () => {
                  shutGroups.has(k) ? shutGroups.delete(k) : shutGroups.add(k);
                  refresh();
                  $('#f-' + CSS.escape(k)).focus();
                },
              },
              navIcon('caret'),
              m,
              h('span', { class: 'name' }, t),
              h(
                'span',
                { class: 'mono' },
                g ? countState('done', x) + ' of ' + x.length + ' done' : x.length,
              ),
            ),
          ),
          shutGroups.has(k) && !filter.q ? null : x.map(row),
        ),
      ),
  );
}
VIEWS.list = {
  name: 'List',
  draw() {
    // The page is drawn again on a press, so the focus is put back on the new button.
    const seg = (k, t, icon) =>
      h(
        'button',
        {
          id: 'by-' + k,
          'aria-pressed': String(filter.by === k),
          onclick: () => {
            filter.by = k;
            refresh();
            $('#by-' + k).focus();
          },
        },
        navIcon(icon),
        t,
      );
    return [
      figures(),
      h(
        'section',
        { class: 'listbox' },
        h(
          'header',
          {},
          h(
            'h1',
            {},
            'Items',
            h('span', { class: 'mono' }, shownItems().length + ' of ' + items.length),
          ),
          h(
            'div',
            { class: 'seg' },
            seg('group', 'By group', 'group'),
            seg('state', 'By state', 'list'),
          ),
          h(
            'button',
            {
              id: 'ready',
              class: 'toggle',
              'aria-pressed': String(filter.ready),
              onclick: () => {
                filter.ready = !filter.ready;
                refresh();
                $('#ready').focus();
              },
            },
            navIcon('check'),
            'Ready',
          ),
        ),
        listRows(),
      ),
    ];
  },
};
