// ───────────────────────────────────────────────────────────────────
// MODULE: Specimen
// ───────────────────────────────────────────────────────────────────
'use strict';

// The specimen: one section per part, so a picture can be drawn of each one on its own.
// Runs after the router, replaces the open view with the specimen sections.
// The hashchange listener is removed first, because the address the shell sets would
// otherwise re-render the view after this script and wipe the specimen away.

(function specimen() {
  removeEventListener('hashchange', openRoute);
  const main = $('main');
  if (!main) return;
  document.querySelector('.bar').style.display = 'none';
  document.querySelector('.top').style.display = 'none';
  document.querySelector('.tabs').style.display = 'none';
  main.className = '';
  // One titled example, with an id the picture script finds it by.
  const section = (id, title, ...kids) =>
    h('section', { id }, h('h2', {}, title), h('div', { class: 'row' }, ...kids));
  const stateDemo = () =>
    h(
      'div',
      { class: 'state-demo' },
      STATES.map((s) => h('span', { class: s }, stateIcon(s), h('span', {}, STATE_WORDS[s]))),
    );
  // Read from the page itself, so a new token shows here without a second list to keep.
  const tokens = [...document.styleSheets]
    .flatMap((sheet) => [...sheet.cssRules])
    .filter((rule) => rule.selectorText === ':root')
    .flatMap((rule) => [...rule.style].map((n) => [n, rule.style.getPropertyValue(n).trim()]))
    .filter(([n]) => n.startsWith('--'));
  const swatches = tokens
    .filter(([, v]) => v.startsWith('light-dark('))
    .map(([n]) =>
      h('div', { class: 'swatch' }, h('i', { style: `background:var(${n})` }), h('code', {}, n)),
    );
  // One row per token with the token at work beside its name and value.
  const samples = (names, draw) =>
    h(
      'div',
      { class: 'token-list' },
      tokens
        .filter(([n]) => names.test(n))
        .map(([n, v]) => h('div', {}, h('code', {}, n), h('span', { class: 'mono' }, v), draw(n))),
    );
  main.replaceChildren(
    h(
      'div',
      { class: 'specimen' },
      section('specimen-colours', 'Colours', h('div', { class: 'swatches' }, swatches)),
      section(
        'specimen-sizes',
        'Sizes',
        samples(/^--t-/, (n) => h('span', { style: `font-size:var(${n})` }, 'Progress board')),
        samples(/^--(r-|pill$)/, (n) => h('i', { class: 'corner', style: `border-radius:var(${n})` })),
        samples(/^--s-/, (n) => h('i', { class: 'length', style: `width:var(${n})` })),
      ),
      section(
        'specimen-base',
        'Base',
        h('p', {}, 'The quick brown fox jumps over the lazy dog.'),
        h('p', { class: 'mono' }, 'mono 001/002 spec.md'),
        h('p', { class: 'muted' }, 'Muted text for a second line.'),
      ),
      section(
        'specimen-icons',
        'Icons',
        stateDemo(),
        h(
          'div',
          { class: 'row' },
          ['overview', 'board', 'list', 'graph', 'decisions', 'changes', 'search', 'warn', 'check'].map((n) =>
            navIcon(n),
          ),
        ),
      ),
      section(
        'specimen-tags',
        'Tags',
        h('span', { class: 'tag running' }, 'Running'),
        h('span', { class: 'tag done' }, 'Done'),
        h('span', { class: 'tag trouble' }, 'Check failed'),
        h('span', { class: 'chip' }, 'spec.md'),
        h('span', { class: 'count' }, '12'),
        h('span', { class: 'kicker' }, '002-copy-with-a-checksum'),
      ),
      section(
        'specimen-meter',
        'Meter',
        h('div', { class: 'specimen-meter' }, meterBar(items.slice(0, 10))),
        h('div', { class: 'specimen-meter' }, meterBar(items.slice(0, 3))),
      ),
      section(
        'specimen-buttons',
        'Buttons',
        h('button', { class: 'btn' }, 'Copy path'),
        h('button', { class: 'btn ghost' }, 'Clear'),
        h('button', { class: 'btn sq', 'aria-label': 'Close' }, navIcon('close')),
        h('select', { class: 'sel' }, h('option', {}, 'All groups')),
        h(
          'label',
          { class: 'search' },
          navIcon('search'),
          h('input', { type: 'search', placeholder: 'Search items' }),
        ),
      ),
      section(
        'specimen-card',
        'Card',
        STATES.map((s) => items.find((i) => stateOf(i) === s))
          .filter(Boolean)
          .map((i) => h('div', { class: 'specimen-card' }, card(i))),
      ),
      section(
        'specimen-line',
        'Line',
        h(
          'div',
          { class: 'specimen-line' },
          itemLine(items[0], 'A second line of text.', formatDate(items[0].at)),
          question({
            group: '002 Import engine',
            title: 'Keep blurred photos?',
            detail: 'About 1,900 photos are too blurred to use.',
            advice: 'Keep them in a separate folder.',
          }),
        ),
      ),
    ),
  );
})();
