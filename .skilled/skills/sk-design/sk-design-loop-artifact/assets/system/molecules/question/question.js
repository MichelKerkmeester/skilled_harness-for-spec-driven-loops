// ───────────────────────────────────────────────────────────────────
// MODULE: Board Question
// ───────────────────────────────────────────────────────────────────
'use strict';

const NO_QUESTION = 'No decision waits for you.';

// Where the answer has an effect: a link to the group, or its name when the board has no such
// group.
function questionPlace(decision) {
  const group = decision.inGroup;
  if (group) {
    const href = '#roadmap/' + encodeURIComponent(group.key);
    return h('a', { href }, `${decision.group} · ${doneOf(group)}`, caret());
  }
  return decision.group ? h('p', { class: 'facts' }, 'Waits in ' + decision.group) : null;
}

const questionCard = (decision) =>
  h(
    'div',
    { class: 'question', id: decision.ref, tabindex: '-1' },
    h('h3', {}, decision.title || 'Untitled'),
    decision.detail ? h('p', {}, decision.detail) : null,
    decision.advice ? h('p', {}, h('strong', {}, 'Advice: '), decision.advice) : null,
    questionPlace(decision),
  );

function questionSection(title) {
  const cards = foldList(h('div', { class: 'questions' }), need, questionCard, { none: NO_QUESTION });
  return section(1, title, need.length, cards, need.length ? 'Reply in the chat.' : '', 'decide');
}
