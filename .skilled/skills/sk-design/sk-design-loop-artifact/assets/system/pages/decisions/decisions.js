// ───────────────────────────────────────────────────────────────────
// MODULE: Board Decisions
// ───────────────────────────────────────────────────────────────────
'use strict';

const decisionFact = (decision) =>
  h(
    'div',
    { class: 'fact' },
    h(
      'p',
      { class: 'decision-line' },
      h('span', {}, decision.title || ''),
      decision.at ? h('span', { class: 'facts' }, formatDate(decision.at)) : null,
    ),
    decision.detail ? h('p', { class: 'soft' }, decision.detail) : null,
  );

function decisionHistory() {
  if (!made.length) {
    return h('div', { class: 'plain' }, h('p', { class: 'empty' }, 'No decision has been made yet.'));
  }
  const byGroup = new Map();
  for (const decision of made) {
    const name = decision.group || 'Other';
    if (!byGroup.has(name)) byGroup.set(name, []);
    byGroup.get(name).push(decision);
  }
  return h(
    'div',
    { class: 'history' },
    [...byGroup].map(([name, list]) =>
      h('section', {}, h('h3', { class: 'history-group' }, name), foldList(plainList(), list, decisionFact)),
    ),
  );
}

function decisions() {
  return [
    pageHead('Decisions', `${need.length} waiting, ${made.length} made`),
    h(
      'div',
      { class: 'decisions' },
      questionSection('Waiting for you'),
      h(
        'div',
        { class: 'tier-3' },
        h('h2', {}, 'Decisions made', made.length ? h('span', { class: 'count' }, made.length) : null),
        decisionHistory(),
      ),
    ),
  ];
}
