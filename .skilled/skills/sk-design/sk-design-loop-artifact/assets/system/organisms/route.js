// ───────────────────────────────────────────────────────────────────
// MODULE: Board Route
// ───────────────────────────────────────────────────────────────────
'use strict';

// One icon for the state of a whole group. Trouble comes before what runs.
function routeMark(group) {
  const state = group.list.some(isTrouble) ? 'trouble' : group.list.find(isLive)?.state;
  if (!state) return null;
  const word = state === 'trouble' ? 'In trouble' : STATE_WORDS[state];
  return [stateIcon(state), h('span', { class: 'visually-hidden' }, word)];
}

function routeStop(group, index) {
  const done = group.list.filter(isDone).length;
  return h(
    'a',
    { href: '#roadmap/' + encodeURIComponent(group.key) },
    h(
      'span',
      { class: 'facts' },
      group.id || String(index + 1),
      routeMark(group),
      h('span', { class: 'route-count' }, done + '/' + group.list.length),
    ),
    meter(done, group.list.length),
    h('span', { class: 'route-name' }, group.title),
  );
}

const route = () =>
  h('div', { class: 'route', role: 'navigation', 'aria-label': 'Jump to group' }, groups.map(routeStop));
