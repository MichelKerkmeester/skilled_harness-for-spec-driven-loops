'use strict';
// The specimen: one section per part, so a picture can be drawn of each one on its own.
// Runs after the router, replaces the open view with the specimen sections.
// The hashchange listener is removed first, because the address the shell sets would
// otherwise re-render the view after this script and wipe the specimen away.
(function specimen() {
  removeEventListener('hashchange', route);
  const main = $('main');
  if (!main) return;
  document.querySelector('.bar').style.display = 'none';
  document.querySelector('.top').style.display = 'none';
  document.querySelector('.tabs').style.display = 'none';
  main.className = '';
  const section = (id, title, ...kids) =>
    h('section', { id }, h('h2', {}, title), h('div', { class: 'row' }, ...kids));
  const stateDemo = () =>
    h('div', { class: 'state-demo' }, STATES.map((s) =>
      h('span', { class: s }, ic(s), h('span', {}, S[s]))));
  main.replaceChildren(
    h('div', { class: 'specimen' },
      section('specimen-base', 'Base',
        h('p', {}, 'The quick brown fox jumps over the lazy dog.'),
        h('p', { class: 'mono' }, 'mono 001/002 spec.md'),
        h('p', { class: 'muted' }, 'Muted text for a second line.')),
      section('specimen-icons', 'Icons', stateDemo(),
        h('div', { class: 'row' }, ['overview', 'board', 'list', 'graph', 'decisions', 'search', 'warn', 'check'].map((n) => nic(n)))),
      section('specimen-tags', 'Tags',
        h('span', { class: 'tag running' }, 'Running'),
        h('span', { class: 'tag done' }, 'Done'),
        h('span', { class: 'tag trouble' }, 'Check failed'),
        h('span', { class: 'chip' }, 'spec.md'),
        h('span', { class: 'count' }, '12'),
        h('span', { class: 'kicker' }, 'Import engine')),
      section('specimen-meter', 'Meter',
        h('div', { class: 'specimen-meter' }, meterBar(items.slice(0, 10))),
        h('div', { class: 'specimen-meter' }, meterBar(items.slice(0, 3)))),
      section('specimen-buttons', 'Buttons',
        h('button', { class: 'btn' }, 'Copy path'),
        h('button', { class: 'btn ghost' }, 'Clear'),
        h('button', { class: 'btn sq', 'aria-label': 'Close' }, nic('close')),
        h('select', { class: 'sel' }, h('option', {}, 'All groups')),
        h('label', { class: 'search' }, nic('search'), h('input', { type: 'search', placeholder: 'Search items' }))),
      section('specimen-card', 'Card',
        h('div', { class: 'specimen-card' }, card(items.find((i) => st(i) === 'running') || items[0]))),
      section('specimen-line', 'Line',
        h('div', { class: 'specimen-line' },
          line(items[0], 'A second line of text.', when(items[0].at)),
          ask({ group: '002 Import engine', title: 'Keep blurred photos?', detail: 'About 1,900 photos are too blurred to use.', advice: 'Keep them in a separate folder.' })))),
  );
})();
