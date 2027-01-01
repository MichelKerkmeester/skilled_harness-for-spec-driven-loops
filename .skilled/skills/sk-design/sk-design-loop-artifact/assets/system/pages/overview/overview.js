// ───────────────────────────────────────────────────────────────────
// MODULE: Overview View
// ───────────────────────────────────────────────────────────────────
'use strict';

// The overview: what stands above the board, the charts, what runs now, what is done last and the before and after.

VIEWS.overview = {
  name: 'Overview',
  draw() {
    const live = shownItems().filter((i) => ['running', 'review'].includes(stateOf(i))),
      last = shownItems()
        .filter((i) => stateOf(i) === 'done')
        .sort((a, b) => (b.at < a.at ? -1 : 1))
        .slice(0, 5),
      // It takes the full width while no question waits beside it.
      working = panel(
        'Working now',
        D.now,
        '',
        live.length
          ? live.map((i) =>
              itemLine(i, (agentNames(i) ? agentNames(i) + '. ' : '') + i.note, formatDate(i.at)),
            )
          : emptyLine('Nothing is running.'),
      );
    return [
      ...lead(),
      h(
        'div',
        { class: 'bento a' },
        panel(
          'Progress by group',
          'Done, being worked on and open items in each group',
          '',
          groupChart(),
        ),
        panel('Items by state', 'Share of the items shown', '', stateDonut()),
      ),
      D.need.length
        ? h(
            'div',
            { class: 'bento b' },
            working,
            panel('Questions for you', 'Each one waits for your answer', '', D.need.map(question)),
          )
        : working,
      panel(
        'Done last',
        'Newest first',
        '',
        last.length
          ? last.map((i) => itemLine(i, i.g.title, formatDate(i.at, false)))
          : emptyLine('Nothing is done yet.'),
      ),
      ...(D.changes.length
        ? [
            partHead('Before and after', 'How it worked, what changed and how it works now'),
            ...D.changes.map(changeBox),
          ]
        : []),
    ];
  },
};
