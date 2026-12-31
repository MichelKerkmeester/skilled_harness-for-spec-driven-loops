// ───────────────────────────────────────────────────────────────────
// MODULE: Design System Preview
// ───────────────────────────────────────────────────────────────────
'use strict';

// The design system preview only. Its start() takes the place of the one in pages/router.js,
// because the last declaration of a function wins. Every example is drawn by the functions of
// the parts, so the preview cannot show a part that the board does not have.

// ─────────────────────────────────────────────────────────────────────────────
// 1. TOKENS
// ─────────────────────────────────────────────────────────────────────────────

// Reads the names from the stylesheet of the page, so a new token shows here by itself.
const TOKEN_NAMES = [...document.styleSheets]
  .flatMap((sheet) => [...sheet.cssRules])
  .filter((rule) => rule.selectorText === ':root')
  .flatMap((rule) => [...rule.style])
  .filter((name) => name.startsWith('--'));

const COLOUR_GROUP = /^--(background|surface|border|list|text|accent|info|success|transcribing|destructive|on|chart)-?/;
const COLOURS = TOKEN_NAMES.filter((name) => COLOUR_GROUP.test(name) && !/^--text-\d/.test(name));
const SPACES = TOKEN_NAMES.filter((name) => name.startsWith('--space-'));
const CORNERS = ['--corner-badge', '--corner-button', '--corner-card', '--corner-dialog'];
const TYPE_ROLES = ['--title', '--pane-title', '--body', '--metadata'];

const swatch = (name) =>
  h('div', { class: 'swatch' }, h('span', { class: 'chip', style: `background:var(${name})` }), h('span', {}, name));

const ground = (scheme) =>
  h(
    'div',
    { class: 'ground ' + scheme },
    h('strong', {}, capitalise(scheme)),
    h('div', { class: 'swatches' }, COLOURS.map(swatch)),
  );

const typeLine = (name) =>
  h(
    'div',
    {},
    h('span', { style: `font:var(${name})` }, 'The import engine is almost ready'),
    h('span', { class: 'facts' }, name),
  );

const sample = (cls, style, name) => h('div', { class: 'sample' }, h('i', { class: cls, style }), name);

// ─────────────────────────────────────────────────────────────────────────────
// 2. PARTS
// ─────────────────────────────────────────────────────────────────────────────

const layer = (name) => h('h2', { class: 'layer' }, name);
const inline = (...kids) => h('div', { class: 'inline' }, kids.flat());
const state = (kind, words) => h('span', { class: 'state' }, stateIcon(kind), words);
const nothing = () => {};

const part = (title, intro, ...body) =>
  h(
    'section',
    // The name of the part, so a link and the picture script can find it.
    { class: 'tier-1', id: title.toLowerCase().replace(/ /g, '-') },
    h('h2', {}, title),
    h('p', { class: 'intro' }, intro),
    body,
  );

// One item of every state, taken from the sample.
function sampleItems() {
  const pick = (test) => items.find(test);
  const stale = pick((item) => item.flag === 'stale');
  return [
    pick((item) => item.state === 'open'),
    pick((item) => item.state === 'running' && !item.flag),
    // The sample has no item in review without trouble, so one is made from a flagged one.
    stale && { ...stale, flag: '' },
    pick((item) => item.flag === 'failed'),
    stale,
    pick((item) => item.state === 'done'),
  ].filter(Boolean);
}

const tokenParts = () => [
  layer('Tokens'),
  part(
    'Colours',
    'A hue marks a state and nothing else. The rest is warm grey. Each role holds its light and its dark value together.',
    h('div', { class: 'grounds' }, ground('light'), ground('dark')),
  ),
  part('Type', 'Four sizes in one font, in two weights.', h('div', { class: 'lines' }, TYPE_ROLES.map(typeLine))),
  part(
    'Space',
    'Every gap is one of these steps.',
    inline(SPACES.map((name) => sample('space', `width:var(${name})`, name))),
  ),
  part(
    'Corners',
    'Small parts take small corners.',
    inline(CORNERS.map((name) => sample('corner', `border-radius:var(${name})`, name))),
  ),
];

const atomParts = () => [
  layer('Atoms'),
  part(
    'State icons',
    'An icon always stands beside its word. A failed check and a state that cannot be read share the trouble colour.',
    inline(
      ['open', 'running', 'review', 'done'].map((kind) => state(kind, STATE_WORDS[kind])),
      state('trouble', 'In trouble'),
      state('question-mark', 'Decision waits'),
    ),
  ),
  part(
    'Buttons',
    'A control is 42 pixels high, and 44 on a touch screen.',
    inline(
      button('button', nothing, 'Open all'),
      h('button', { class: 'button', type: 'button', 'aria-pressed': 'true' }, 'Only trouble'),
      button('button quiet', nothing, 'Show all'),
    ),
  ),
  part(
    'Tags',
    'Only trouble takes a colour.',
    inline(
      h('span', { class: 'tag trouble' }, '1 in trouble'),
      h('span', { class: 'tag' }, '1 running'),
      h('span', { class: 'tag' }, '1 decision waits'),
    ),
  ),
  part('Progress', 'Progress is always green.', h('div', { class: 'narrow' }, meter(5, 8))),
];

const moleculeParts = (samples) => [
  layer('Molecules'),
  part('Item rows', 'The whole row opens the panel. Press one to see it.', h('div', { class: 'box' }, samples.map(statusRow))),
  part(
    'Question',
    'The advice comes with the question, and the answer is given in the chat.',
    h('div', { class: 'questions narrow' }, need.slice(0, 1).map(questionCard)),
  ),
  part(
    'Nothing to show',
    'An empty part says so in one sentence.',
    h('div', { class: 'box narrow' }, h('p', { class: 'empty' }, 'Nothing is running.')),
  ),
];

function organismParts(samples) {
  const group = groups.find((g) => g.list.some(isTrouble) && g.list.some(isDone)) || groups[0];
  return [
    layer('Organisms'),
    part(
      'Kanban cards',
      'A card in trouble says why in words.',
      h('div', { class: 'cards' }, samples.map((item) => kanbanCard(item, item.note, item.proof))),
    ),
    part('Roadmap group', 'The line on the left runs through the whole group without a gap.', roadmapGroup(group)),
  ];
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. START
// ─────────────────────────────────────────────────────────────────────────────

// One button per appearance. An empty scheme gives the choice back to the system.
function schemeButton(scheme) {
  const choose = (e) => {
    if (scheme) document.documentElement.dataset.theme = scheme;
    else delete document.documentElement.dataset.theme;
    for (const other of e.currentTarget.parentNode.children) {
      other.setAttribute('aria-pressed', other === e.currentTarget);
    }
  };
  const el = button('button', choose, scheme ? capitalise(scheme) : 'System');
  el.setAttribute('aria-pressed', !scheme);
  return el;
}

function start() {
  const title = 'Progress board design system';
  const samples = sampleItems();
  view = 'overview';
  document.title = title;
  byId('name').textContent = title;
  byId('nav').append(h('a', { href: 'sample-board.html' }, 'Open the sample board'));
  byId('main').replaceChildren(
    h(
      'div',
      { class: 'page-head' },
      h('h1', {}, 'Design system'),
      h('div', { class: 'modes', role: 'group', 'aria-label': 'Appearance' }, ['', 'light', 'dark'].map(schemeButton)),
    ),
    h('div', { class: 'specimen' }, tokenParts(), atomParts(), moleculeParts(samples), organismParts(samples)),
  );
}
