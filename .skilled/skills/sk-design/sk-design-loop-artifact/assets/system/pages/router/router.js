// ───────────────────────────────────────────────────────────────────
// MODULE: Router
// ───────────────────────────────────────────────────────────────────
'use strict';

// The router: the header bar with the views and the theme, the filter row, and the
// address that names the open view. The page starts dark; a choice is remembered in this browser.

// ─────────────────────────────────────────────────────────────────────────────
// 1. THEME
// ─────────────────────────────────────────────────────────────────────────────

const root = document.documentElement;
let theme = 'dark';
try {
  // Anything else stored, such as the empty value of an older page, opens dark.
  if (localStorage.getItem('board-theme') === 'light') theme = 'light';
} catch {}

/**
 * Sets the theme and remembers it. A browser without storage still gets the theme.
 *
 * @param {string} t - light or dark
 */
function setTheme(t) {
  theme = t;
  root.dataset.theme = t;
  try {
    localStorage.setItem('board-theme', t);
  } catch {}
  document
    .querySelectorAll('.theme button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.value === t)));
}

// The two buttons of the theme, a sun and a moon.
const themeSwitch = () =>
  h(
    'div',
    { class: 'theme' },
    h(
      'div',
      { role: 'group', 'aria-label': 'Theme' },
      [
        ['light', 'Light', 'sun'],
        ['dark', 'Dark', 'moon'],
      ].map(([v, n, icon]) =>
        h(
          'button',
          {
            value: v,
            title: n,
            'aria-label': n,
            'aria-pressed': String(theme === v),
            onclick: () => setTheme(v),
          },
          navIcon(icon),
        ),
      ),
    ),
  );

// ─────────────────────────────────────────────────────────────────────────────
// 2. HEADER
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The link of one view.
 *
 * @param {string} k - Name of the view in the address
 * @param {Object} v - View
 * @param {number} [n] - Count beside the name
 * @param {string} [label] - What the count counts, for a screen reader
 * @returns {HTMLElement} The link
 */
const viewLink = (k, v, n, label) =>
  h(
    'a',
    { href: '#' + k, 'aria-current': openView === k ? 'page' : null },
    navIcon(k),
    h('span', {}, v.name),
    n ? h('span', { class: 'n' }, n, h('span', { class: 'sr' }, ' ' + label)) : null,
  );

// The links of all views, used by the header bar and by the tab bar of a phone.
const viewLinks = () => {
  const counts = { board: [items.length, 'items'], decisions: [D.need.length, 'questions'] };
  return Object.entries(VIEWS).map(([k, v]) => viewLink(k, v, ...(counts[k] || [])));
};

// The title of the board, its folder and the moment it was built.
const brand = () =>
  h(
    'div',
    { class: 'brand' },
    h('span', { class: 'mark' }, navIcon('board')),
    h(
      'div',
      {},
      h('b', {}, h('span', { class: 't' }, D.title)),
      h(
        'span',
        { class: 'made', title: packet + '/' },
        h('span', { class: 't' }, folderName(packet)),
        h('span', {}, '\u00a0· ' + formatDate(D.at)),
      ),
    ),
  );

// How many items pass the filter. A screen reader hears a change.
const resultCount = () =>
  h(
    'span',
    { class: 'result mono', role: 'status', id: 'n' },
    shownItems().length + ' / ' + items.length + ' items',
  );

/**
 * Draws the header bar and the filter row. The decisions have no filter.
 */
function drawHeader() {
  const set = (k) => (e) => {
    filter[k] = e.target.value;
    refresh();
  };
  const opt = (v, t, c) => h('option', { value: v, selected: c === v }, t);
  $('.bar').replaceChildren(
    brand(),
    h('nav', { class: 'views', 'aria-label': 'Views' }, viewLinks()),
    themeSwitch(),
  );
  $('.top').replaceChildren(
    openView === 'decisions'
      ? ''
      : h(
          'div',
          { class: 'filters', role: 'search' },
          h(
            'label',
            { class: 'search' },
            navIcon('search'),
            h('input', {
              id: 'fq',
              type: 'search',
              placeholder: 'Search item, id, worker',
              'aria-label': 'Search items',
              value: filter.q,
              oninput: set('q'),
            }),
          ),
          h(
            'select',
            { id: 'fg', class: 'sel', 'aria-label': 'Group', onchange: set('g') },
            opt('', 'All groups', filter.g),
            groups.map((g) =>
              opt(
                g.id,
                g.title +
                  '  ' +
                  g.items.filter((i) => STATE_NOW.get(i.id) === 'done').length +
                  '/' +
                  g.items.length,
                filter.g,
              ),
            ),
          ),
          h(
            'select',
            { id: 'fs', class: 'sel', 'aria-label': 'State', onchange: set('s') },
            opt('', 'All states', filter.s),
            STATES.map((s) => opt(s, STATE_WORDS[s], filter.s)),
          ),
          h('button', { class: 'btn ghost', onclick: clearFilter }, 'Clear'),
          h('span', { class: 'mono root' }, packet + '/'),
          resultCount(),
        ),
  );
}

/**
 * Empties the filter and its fields.
 */
function clearFilter() {
  Object.assign(filter, { q: '', g: '', s: '', ready: false });
  for (const id of ['#fq', '#fg', '#fs']) {
    const e = $(id);
    if (e) e.value = '';
  }
  refresh();
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. PAGE
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Draws the open view and stops a running replay.
 */
function drawMain() {
  clearInterval(replayTimer);
  replayTimer = null;
  $('main').className = openView;
  $('main').replaceChildren(...VIEWS[openView].draw().flat().filter(Boolean));
}

/**
 * Draws the view again and leaves the header, so a search field keeps its focus.
 */
function refresh() {
  drawMain();
  const n = $('#n');
  if (n) n.textContent = shownItems().length + ' / ' + items.length + ' items';
}

/**
 * Draws the whole page.
 */
function drawPage() {
  if (openView !== 'graph') replayStep = null;
  drawHeader();
  $('.tabs').replaceChildren(...viewLinks());
  drawMain();
}

/**
 * Opens the view the address names, the board when it names none. The list was a view of its own
 * once, so its old address still opens it.
 */
function openRoute() {
  const v = location.hash.slice(1);
  if (v === 'list') viewType = 'list';
  openView = VIEWS[v] ? v : 'board';
  drawPage();
  scrollTo(0, 0);
  if (pendingLane) {
    goLane(pendingLane);
    pendingLane = null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. START
// ─────────────────────────────────────────────────────────────────────────────

setTheme(theme);
addEventListener('hashchange', openRoute);
$('dialog').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) e.currentTarget.close();
});
openRoute();
