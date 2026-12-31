// ───────────────────────────────────────────────────────────────────
// MODULE: Board Kanban
// ───────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. LANES
// ─────────────────────────────────────────────────────────────────────────────

// The order of a phone, where the first lane is the one a reader sees. The stylesheet puts the
// lanes in the order of the work on a desktop.
const LANE_ORDER = ['running', 'review', 'unknown', 'open', 'done'];
const PICKER_WORDS = { ...STATE_WORDS, review: 'Review', unknown: 'Unknown' };

// Trouble first, then the order of the groups.
const byTrouble = (a, b) => !!b.flag - !!a.flag || a.order - b.order;

function kanbanLanes(shown, isFiltered) {
  const none = isFiltered ? 'No match here.' : 'Nothing here.';
  return LANE_ORDER.map((state) => {
    const inLane = shown.filter((item) => item.state === state).sort(state === 'done' ? byNewest : byTrouble);
    // A lane for unknown states would only raise a question when there are none.
    if (state === 'unknown' && !inLane.length) return null;
    return { state, count: inLane.length, el: kanbanLane(state, inLane, none) };
  }).filter(Boolean);
}

const lanePicker = (lanes) =>
  h(
    'div',
    { class: 'lane-picker' },
    lanes.map(({ state, count, el }) =>
      button(
        'button',
        () => {
          el.scrollIntoView();
          el.focus({ preventScroll: true });
        },
        h('span', {}, PICKER_WORDS[state]),
        h('span', { class: 'count' }, count),
      ),
    ),
  );

// ─────────────────────────────────────────────────────────────────────────────
// 2. FILTERS
// ─────────────────────────────────────────────────────────────────────────────

const isShown = (item) =>
  (!filter.group || item.groupKey === filter.group) && (!filter.isTroubleOnly || isTrouble(item));

// The group stands in the address, so a link to the cards of one group can be shared.
function setGroup(key) {
  filter.group = key;
  keepState(null, '#kanban' + (key ? '/' + encodeURIComponent(key) : ''));
  markTabs();
}

function clearFilters() {
  filter.isTroubleOnly = false;
  isExpandingAll = true;
  setGroup('');
  render('');
  isExpandingAll = false;
  byId('main').focus();
}

function noMatch() {
  const group = groups.find((g) => g.key === filter.group);
  const words = 'No item ' + (filter.isTroubleOnly ? 'in trouble ' : '') + (group ? `in ${group.name} ` : '');
  return h(
    'div',
    { class: 'empty-page box' },
    h('p', {}, words + 'was found.'),
    button('button', clearFilters, 'Show all items'),
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. VIEW
// ─────────────────────────────────────────────────────────────────────────────

function kanban(groupKey) {
  filter.group = groups.some((group) => group.key === groupKey) ? groupKey : '';
  if (!items.length) {
    const words = 'No cards yet. They show here as soon as the work is laid out.';
    return [pageHead('Kanban', '0 items'), h('p', { class: 'empty-page box soft' }, words)];
  }

  const body = h('div');
  // A status, so a screen reader hears the new count after a filter changes.
  const count = h('span', { role: 'status' });
  const reset = button('button quiet', clearFilters, 'Show all');

  // Only the lanes are drawn again, so the control that was used keeps its focus.
  function draw() {
    const shown = items.filter(isShown);
    const isFiltered = !!filter.group || filter.isTroubleOnly;
    const total = plural(items.length, 'item');
    count.textContent = isFiltered ? `${shown.length} of ${total}` : total;
    // An empty result has its own button with the same effect.
    reset.hidden = !isFiltered || !shown.length;
    if (!shown.length) {
      body.replaceChildren(noMatch());
      return;
    }
    const lanes = kanbanLanes(shown, isFiltered);
    body.replaceChildren(lanePicker(lanes), h('div', { class: 'board' }, lanes.map((lane) => lane.el)));
  }

  const onlyTrouble = button(
    'button',
    () => {
      filter.isTroubleOnly = !filter.isTroubleOnly;
      onlyTrouble.setAttribute('aria-pressed', filter.isTroubleOnly);
      draw();
    },
    'Only trouble',
  );
  onlyTrouble.setAttribute('aria-pressed', filter.isTroubleOnly);

  const chooseGroup = (e) => {
    setGroup(e.target.value);
    draw();
  };
  const groupSelect = h(
    'span',
    { class: 'select' },
    h(
      'select',
      { 'aria-label': 'Group', onchange: chooseGroup },
      h('option', { value: '' }, 'All groups'),
      groups.map((group) => h('option', { value: group.key, selected: filter.group === group.key }, group.name)),
    ),
    caret(),
  );

  draw();
  return [pageHead('Kanban', count, reset, groupSelect, onlyTrouble), body];
}
