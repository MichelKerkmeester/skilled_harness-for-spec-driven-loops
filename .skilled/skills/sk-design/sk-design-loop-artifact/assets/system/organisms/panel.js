// ───────────────────────────────────────────────────────────────────
// MODULE: Board Panel
// ───────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. FOLDER LINKS
// ─────────────────────────────────────────────────────────────────────────────

// Where folder links start. A page on this computer links to the folder above it, a live page to
// the pushed branch. Any other address gives no links at all.
function readLinkBase() {
  const base = D.base;
  if (base === '../') return base;
  // SEC: only a plain https address may become a link. A name or password in it is refused (CWE-601).
  if (typeof base !== 'string' || !/^https:\/\/[^/?#\\]/.test(base) || /[\s\\?#]/.test(base)) return undefined;
  try {
    const url = new URL(base);
    if (!url.username && !url.password) return url.href.replace(/\/?$/, '/');
  } catch {
    // Not an address, so the folders are shown as text.
  }
  return undefined;
}

const LINK_BASE = readLinkBase();

// The address of a folder, or nothing when it may not be linked. A path with .. in it could
// leave the folder the links start from.
function folderHref(folder, nolink) {
  const steps = folder.split('/');
  if (!LINK_BASE || nolink || steps.some((step) => step === '.' || step === '..')) return '';
  try {
    return LINK_BASE + steps.map(encodeURIComponent).join('/');
  } catch {
    // Half of a surrogate pair cannot be encoded.
    return '';
  }
}

const folderLink = (href, words) => h('a', { class: 'folder', href, target: '_blank', rel: 'noopener' }, words);

const hasPath = (folder) => typeof folder === 'string' && !!folder.trim();

// The folder in the panel: its name, with the whole path below it.
function folderFact(folder, nolink) {
  if (!hasPath(folder)) return null;
  const name = folder.split('/').filter(Boolean).pop() || folder;
  const href = folderHref(folder, nolink);
  return [
    href ? folderLink(href, name) : h('span', { class: 'path' }, name),
    h('div', { class: 'facts' }, folder),
  ];
}

// The folder below a roadmap group: one link, or the path when it cannot be linked.
function folderAction(folder, nolink) {
  if (!hasPath(folder)) return null;
  const href = folderHref(folder, nolink);
  return href ? folderLink(href, 'Open spec folder') : h('span', { class: 'path' }, folder);
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. PANEL
// ─────────────────────────────────────────────────────────────────────────────

const panel = byId('panel');

// The row that opened the panel and how far the page was scrolled, to return to both.
let opener = null;
let openedAt = 0;

const cardsLink = (group, cls) =>
  h(
    'a',
    {
      class: cls,
      href: '#kanban/' + encodeURIComponent(group.key),
      onclick: () => {
        filter.isTroubleOnly = false;
      },
    },
    `View ${plural(group.list.length, 'card')} on Kanban`,
    caret(),
  );

// Name and value of everything the records say about an item. Empty ones are left out.
function panelFacts(item, group) {
  const isMissingProof = item.state === 'done' && !item.isOther;
  return [
    ['Number', item.id],
    ['Group', item.group],
    ['Phase folder', folderFact(item.path, item.nolink)],
    ['Spec folder', folderFact(group?.path, group?.nolink)],
    ['Kind', item.kind],
    ['Proof', item.proof || (isMissingProof ? 'None recorded' : '')],
    ['Evidence', item.evidence],
    ['Updated', formatDate(item.at, true)],
  ].filter(([, value]) => value);
}

function showPanel(item, from) {
  opener = from;
  openedAt = scrollY;
  const group = groups.find((g) => g.key === item.groupKey);
  const facts = panelFacts(item, group);
  // The reader is already looking at the cards of this group.
  const isOnItsCards = view === 'kanban' && filter.group === group?.key;
  const close = button('button', () => panel.close(), 'Close');
  panel.replaceChildren(
    h(
      'div',
      { class: 'panel-head' },
      h(
        'span',
        { class: 'panel-status' + (isTrouble(item) ? ' trouble' : '') },
        stateIcon(stateKind(item)),
        statusText(item),
      ),
      close,
    ),
    h(
      'div',
      { class: 'panel-body' },
      h('h2', { id: 'ptitle' }, item.title),
      h('p', {}, item.note || 'No note yet.'),
      facts.length ? h('dl', {}, facts.flatMap(([name, value]) => [h('dt', {}, name), h('dd', {}, value)])) : null,
      group && !isOnItsCards ? cardsLink(group, 'button') : null,
    ),
  );
  panel.showModal();
  panel.scrollTop = 0;
  close.focus();
}

panel.addEventListener('close', () => {
  if (!opener || !opener.isConnected) return;
  scrollTo(0, openedAt);
  opener.focus({ preventScroll: true });
});

// A press beside the panel lands on the dialog element itself.
panel.addEventListener('click', (e) => {
  if (e.target === panel) panel.close();
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. FOCUS RING
// ─────────────────────────────────────────────────────────────────────────────

// Safari draws a focus ring when a script moves focus after a tap. The ring is for keyboard use
// only, so the page remembers which of the two came last.
const setPointer = (isPointer) => () => document.documentElement.toggleAttribute('data-pointer', isPointer);
addEventListener('pointerdown', setPointer(true), true);
addEventListener('keydown', setPointer(false), true);
