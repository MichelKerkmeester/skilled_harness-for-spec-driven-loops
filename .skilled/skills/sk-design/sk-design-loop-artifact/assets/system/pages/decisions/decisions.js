// ───────────────────────────────────────────────────────────────────
// MODULE: Decisions View
// ───────────────────────────────────────────────────────────────────
'use strict';

// The decisions: the questions that wait for the reader, what is decided and what was found.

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
    return [
      h('h1', { class: 'page' }, 'Decisions'),
      h(
        'div',
        { class: 'bento b' },
        h(
          'section',
          { class: 'lane ready' },
          h(
            'header',
            {},
            h('h2', {}, 'Questions for you'),
            h('span', { class: 'count' }, D.need.length),
          ),
          h('p', {}, 'Each one waits for your answer'),
          D.need.map((q) => h('article', { class: 'card' }, question(q))),
        ),
        h(
          'div',
          {},
          panel(
            'Decided',
            D.made.length + ' answers',
            '',
            D.made.map((m) => note('done', m.title, formatDate(m.at, false), m.detail)),
          ),
          panel(
            'Found on the way',
            D.found.length + ' findings',
            '',
            D.found.map((m) => note('ready', m.title, '', m.detail)),
          ),
        ),
      ),
    ];
  },
};
