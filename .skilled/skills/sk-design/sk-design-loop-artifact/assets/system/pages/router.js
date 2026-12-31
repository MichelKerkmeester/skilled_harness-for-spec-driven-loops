// ───────────────────────────────────────────────────────────────────
// MODULE: Board Router
// ───────────────────────────────────────────────────────────────────
'use strict';

// The address names the view and what to jump to, such as #roadmap/003. Every link on the page
// is therefore a plain link, and the back button of the browser works.

// ─────────────────────────────────────────────────────────────────────────────
// 1. VIEWS
// ─────────────────────────────────────────────────────────────────────────────

const VIEWS = {
  overview: { name: 'Overview', draw: overview },
  roadmap: { name: 'Roadmap', draw: roadmap },
  kanban: { name: 'Kanban', draw: kanban },
  decisions: { name: 'Decisions', draw: decisions },
};

// Marks the open view. The Kanban tab also carries the chosen group, so it leads back to it.
function markTabs() {
  for (const tab of byId('nav').children) {
    const id = tab.dataset.v;
    const group = id === 'kanban' && filter.group ? '/' + encodeURIComponent(filter.group) : '';
    tab.setAttribute('href', '#' + id + group);
    if (id === view) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
}

function render(arg) {
  const { name, draw } = VIEWS[view];
  byId('main').replaceChildren(...draw(arg).filter(Boolean));
  markTabs();
  document.title = (view === 'overview' ? '' : name + ' · ') + (D.title || 'Progress board');
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. NAVIGATION
// ─────────────────────────────────────────────────────────────────────────────

function readAddress() {
  const [id, raw = ''] = location.hash.slice(1).split('/');
  let arg = raw;
  try {
    arg = decodeURIComponent(raw);
  } catch {
    // A half typed address is used as it stands.
  }
  const fallback = Object.hasOwn(VIEWS, START) ? START : 'overview';
  return { id: Object.hasOwn(VIEWS, id) ? id : fallback, arg };
}

// Puts back the filters, folds and open groups a view had when the reader left it.
function restore(saved) {
  Object.assign(filter, saved.filter);
  unfolded = saved.folds || {};
  openGroups.clear();
  saved.expanded.forEach((key) => openGroups.add(key));
}

// A link to a question below the fold has to unfold the list first, or there is nothing to show.
function unfoldQuestion(arg) {
  const number = /^ask-\d+$/.test(arg) ? Number(arg.slice(4)) : -1;
  if (need[number]) unfolded[foldKey(NO_QUESTION, need[0])] = Math.max(8, number + 1);
}

// The route and the Kanban board scroll sideways on their own.
const sideScroller = () => document.querySelector('.route, .board');

function sideOffset(el, arg, saved) {
  if (saved?.side != null) return saved.side;
  const stop = arg && view === 'roadmap' ? el.children[groups.findIndex((group) => group.key === arg)] : null;
  // 56 is about half of a route stop, so the chosen one stands near the middle.
  return stop ? stop.offsetLeft - el.clientWidth / 2 + 56 : 0;
}

/**
 * Shows the view the address names.
 *
 * @param {PopStateEvent} [e] - Set when the browser moved through its history
 */
function go(e) {
  const before = view;
  const { id, arg } = readAddress();
  const saved = e?.state;
  const isRestored = !!saved?.filter;
  view = id;
  // Without an opener the closing panel leaves scroll and focus to this function.
  opener = null;
  if (panel.open) panel.close();

  if (isRestored) restore(saved);
  else if (view === 'decisions') unfoldQuestion(arg);
  // A restored roadmap must not open the linked group again after the reader closed it.
  render(isRestored && view === 'roadmap' ? '' : arg);
  // The first view of a new page starts at the top by itself.
  if (!e && !arg) return;

  const side = sideScroller();
  if (side) side.scrollLeft = sideOffset(side, arg, saved);

  const target = arg && byId(view === 'roadmap' ? 'group-' + arg : arg);
  if (saved?.y != null) {
    scrollTo(0, saved.y);
  } else if (target && byId('main').contains(target)) {
    target.classList.add('is-target');
    target.scrollIntoView();
    (target.querySelector('.group-head') || target).focus({ preventScroll: true });
  } else {
    scrollTo(0, 0);
    // A press on a tab keeps its focus there. Any other change of view moves it to the page.
    if (before !== view && !byId('nav').contains(document.activeElement)) {
      byId('main').focus({ preventScroll: true });
    }
  }
}

// Before a link is followed, the view is stored with the address it is left at.
function followLink(e) {
  const link = e.target.closest?.('a[href^="#"]');
  if (!link) return;
  // The browser does nothing when the address stays the same, so the jump is made here.
  const isSameTarget = link.hash === location.hash && link.hash.includes('/');
  if (isSameTarget && !e.metaKey && !e.ctrlKey) {
    e.preventDefault();
    go();
    return;
  }
  keepState(
    {
      y: scrollY,
      side: sideScroller()?.scrollLeft,
      filter: { ...filter },
      expanded: [...openGroups],
      folds: { ...unfolded },
    },
    location.href,
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. START
// ─────────────────────────────────────────────────────────────────────────────

function viewTab([id, { name }]) {
  const waiting =
    id === 'decisions' && need.length
      ? h('span', { class: 'count' }, need.length, h('span', { class: 'visually-hidden' }, ' waiting'))
      : null;
  return h('a', { 'data-v': id }, name, waiting);
}

// The shell calls this after every part has been read.
function start() {
  byId('name').textContent = D.title || 'Progress board';
  byId('nav').append(...Object.entries(VIEWS).map(viewTab));
  // The page restores scroll itself on navigation. The browser must not also do it on reload.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  // Listens before the link itself, because the state has to be stored first.
  addEventListener('click', followLink, true);
  addEventListener('popstate', go);
  go();
}
