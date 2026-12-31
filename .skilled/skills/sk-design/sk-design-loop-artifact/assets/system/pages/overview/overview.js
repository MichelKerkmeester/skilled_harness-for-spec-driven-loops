// ───────────────────────────────────────────────────────────────────
// MODULE: Board Overview
// ───────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. HOW FAR THE WORK IS
// ─────────────────────────────────────────────────────────────────────────────

const joinFacts = (parts) => parts.filter(Boolean).join(' · ');

function progress(live) {
  const total = items.length;
  const done = items.filter(isDone).length;
  const count = (state) => items.filter((item) => item.state === state && !isTrouble(item)).length;
  const otherLive = live.filter((item) => item.isOther).length;
  const activeWords = joinFacts([
    count('running') && count('running') + ' running',
    count('review') && count('review') + ' in review',
    otherLive && plural(otherLive, 'other job') + ' active',
  ]);
  const jump = (id, isShown, words) => (isShown ? h('a', { href: '#overview/' + id }, words, caret()) : null);
  return h(
    'div',
    { class: 'progress' },
    h(
      'div',
      { class: 'summary-count' },
      total ? `${done} of ${plural(total, 'item')} done` : 'No items yet',
      total ? h('span', {}, Math.round((done / total) * 100) + '%') : null,
    ),
    total ? meter(done, total) : null,
    h(
      'div',
      { class: 'breakdown' },
      jump('live', live.length, activeWords),
      jump('trouble', trouble.length, trouble.length + ' in trouble'),
      jump('decide', need.length, plural(need.length, 'decision')),
      count('open') ? h('span', {}, count('open') + ' open') : null,
    ),
  );
}

function summaryText() {
  const isEmpty = !items.length;
  return h(
    'div',
    { class: 'summary-text' },
    D.now ? h('p', { class: 'now' }, h('strong', {}, 'Right now'), ' ', D.now) : null,
    !D.now && isEmpty
      ? h('p', { class: 'soft' }, 'The first items show here as soon as the work is laid out.')
      : null,
    D.purpose ? h('p', { class: 'soft' }, D.purpose) : null,
    h(
      'p',
      { class: 'facts' },
      joinFacts([
        D.at ? 'Updated ' + formatDate(D.at, true) : '',
        D.kind ? 'Way of working: ' + D.kind : '',
        D.sample ? 'Sample data' : '',
      ]),
    ),
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. WHAT NEEDS THE READER AND WHAT RUNS
// ─────────────────────────────────────────────────────────────────────────────

function liveSection(live) {
  const hasReview = live.some((item) => item.state === 'review');
  const otherLive = live.filter((item) => item.isOther).length;
  const isMixed = otherLive > 0 && live.length > otherLive;
  const count = isMixed
    ? `${plural(live.length - otherLive, 'item')} and ${plural(otherLive, 'other job')}`
    : live.length;
  // The title already says "Running", so only a row that differs says its state.
  const end = (item) => (item.flag || (hasReview && item.state === 'review') ? statusText(item) : '');
  const rows = foldList(
    plainList(),
    live,
    (item) => itemRow(item, end(item), [item.id, item.group || item.kind, lastChange(item)]),
    { none: 'Nothing is running.' },
  );
  return section(2, hasReview ? 'Running and in review' : 'Running', count, rows, '', 'live');
}

function troubleSection() {
  const rows = foldList(plainList(), trouble, statusRow, { none: 'Nothing is in trouble.' });
  return section(2, 'In trouble', trouble.length, rows, '', 'trouble');
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. WHAT HAS BEEN FINISHED
// ─────────────────────────────────────────────────────────────────────────────

function resultsSection() {
  const results = items.filter(isDone).sort(byNewest);
  const proofs = sharedText(results, 'proof', 'No proof recorded');
  const rows = foldList(
    plainList(),
    results,
    (item) => itemRow(item, formatDate(item.at), [item.id, item.group, proofs.of(item)]),
    { first: 4, none: 'Nothing is finished yet.' },
  );
  return section(3, 'Latest results', results.length, rows, sharedLine(proofs));
}

function foundSection() {
  const rows = foldList(plainList(), found, (finding) =>
    h('div', { class: 'fact' }, h('p', {}, finding.title || ''), h('p', { class: 'soft' }, finding.detail || '')),
  );
  return section(3, 'Things found', found.length, rows);
}

// A job that runs or is in trouble already stands above, so it is counted here and not repeated.
function otherSection(live) {
  const rest = other.filter((job) => !isTrouble(job) && !live.includes(job));
  if (!rest.length) return null;
  const above = other.length - rest.length;
  return section(
    3,
    'Other work',
    above ? `${rest.length} of ${other.length}` : rest.length,
    foldList(plainList(), rest, otherRow),
    above ? `${above} more ${above === 1 ? 'is' : 'are'} listed under Running or In trouble.` : '',
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. VIEW
// ─────────────────────────────────────────────────────────────────────────────

// An empty board shows only the parts that hold something.
function overview() {
  const hasItems = items.length > 0;
  const live = [...items, ...other].filter(isLive).sort(byNewest);
  return [
    h(
      'div',
      { class: 'summary' },
      h('h1', { class: 'board-title' }, D.title || 'Progress board'),
      progress(live),
      summaryText(),
    ),
    h(
      'div',
      { class: 'urgent' },
      hasItems || need.length ? questionSection('Decisions for you') : null,
      hasItems || trouble.length ? troubleSection() : null,
      hasItems || live.length ? liveSection(live) : null,
    ),
    h(
      'div',
      { class: 'results' },
      h('div', {}, hasItems ? resultsSection() : null),
      h('div', {}, found.length ? foundSection() : null, otherSection(live)),
    ),
  ];
}
