// ───────────────────────────────────────────────────────────────────
// MODULE: Decisions View
// ───────────────────────────────────────────────────────────────────
'use strict';

// The decisions: the questions that wait for the reader, what is decided and what
// was found. A part without content is left out, so the page opens with what there is.

VIEWS.decisions = {
  name: 'Decisions',
  draw() {
    const note = (s, t, side, sub) =>
      h(
        'div',
        { class: 'line' },
        stateIcon(s),
        h('span', { class: 'title' }, t),
        h('span', { class: 'mono' }, side),
        h('span', { class: 'sub' }, sub),
      );
    const parts = [
      D.need.length && [
        partHead('Questions for you', 'Each one waits for your answer'),
        h(
          'div',
          { class: 'questions' },
          D.need.map((q) => h('article', { class: 'box' }, question(q))),
        ),
      ],
      (D.made.length || D.found.length) && [
        partHead('Decisions', 'What is decided and what was found on the way'),
        h(
          'div',
          { class: 'bento' + (D.made.length && D.found.length ? ' b' : '') },
          D.made.length
            ? panel(
                'Decided',
                D.made.length + (D.made.length === 1 ? ' answer' : ' answers'),
                '',
                D.made.map((m) => note('done', m.title, formatDate(m.at, false), m.detail)),
              )
            : null,
          D.found.length
            ? panel(
                'Found on the way',
                D.found.length + (D.found.length === 1 ? ' finding' : ' findings'),
                '',
                D.found.map((m) => note('ready', m.title, '', m.detail)),
              )
            : null,
        ),
      ],
    ].filter(Boolean);
    return parts.length
      ? parts.flat(2)
      : [partHead('Decisions', ''), emptyLine('No question waits and nothing is decided yet.')];
  },
};
