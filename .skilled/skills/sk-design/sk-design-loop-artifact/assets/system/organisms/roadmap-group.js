// ───────────────────────────────────────────────────────────────────
// MODULE: Board Roadmap Group
// ───────────────────────────────────────────────────────────────────
'use strict';

// One item in a group. The heavier title marks what runs or is in trouble.
function stopRow(item, isLast) {
  const isLoud = isTrouble(item) || isLive(item);
  const cls = 'stop ' + stateKind(item) + (isLoud ? ' is-live' : '') + (isLast ? ' is-last' : '');
  return h(
    'button',
    { class: cls, type: 'button', onclick: (e) => showPanel(item, e.currentTarget) },
    stateIcon(stateKind(item)),
    h('span', { class: 'stop-number facts' }, item.id || ''),
    h('span', { class: 'item-title' }, item.title),
    h('span', { class: 'note soft' }, item.note || ''),
    h('span', { class: 'row-end' + (isTrouble(item) ? ' trouble' : '') }, statusText(item)),
  );
}

// What a closed group still has to tell. Only the count of trouble takes a colour.
function groupTags(group) {
  const count = (test) => group.list.filter(test).length;
  const inTrouble = count(isTrouble);
  const running = count((item) => item.state === 'running' && !isTrouble(item));
  const inReview = count((item) => item.state === 'review' && !isTrouble(item));
  const waiting = need.filter((decision) => decision.inGroup === group).length;
  return [
    inTrouble ? h('span', { class: 'tag trouble' }, inTrouble + ' in trouble') : null,
    running ? h('span', { class: 'tag' }, running + ' running') : null,
    inReview ? h('span', { class: 'tag' }, inReview + ' in review') : null,
    waiting ? h('span', { class: 'tag' }, plural(waiting, 'decision waits', 'decisions wait')) : null,
  ];
}

// The decisions that wait, the items and the links of one group.
function fillGroup(body, group) {
  const waiting = need.filter((decision) => decision.inGroup === group);
  body.append(
    ...waiting.map((decision) =>
      h(
        'a',
        { class: 'more waiting', href: '#decisions/' + decision.ref },
        stateIcon('question-mark'),
        'Decision for you: ' + (decision.title || 'Untitled'),
      ),
    ),
  );
  const last = group.list[group.list.length - 1];
  foldList(body, group.list, (item) => stopRow(item, item === last), {
    none: 'This group has no items yet.',
    first: 20,
  });
  const folder = folderAction(group.path, group.nolink);
  if (!group.list.length && !folder) return;
  body.append(h('div', { class: 'links' }, group.list.length ? cardsLink(group, 'more') : null, folder));
}

/**
 * One group of the roadmap with a head that folds.
 *
 * @param {Object} group - Group of the board
 * @returns {HTMLElement} The group, with setOpen(isOpen) on the element for "Open all"
 */
function roadmapGroup(group) {
  const done = group.list.filter(isDone).length;
  const isFull = done > 0 && done === group.list.length;
  const body = h('div', { class: 'group-body' });
  const name = h(
    'span',
    { class: 'group-name' },
    h(
      'span',
      {},
      h('span', { class: 'facts' }, group.id ? group.id + ' ' : ''),
      h('span', { class: 'item-title' }, group.title),
    ),
    caret(),
  );
  const head = button(
    'group-head' + (isFull ? ' done' : ''),
    () => setOpen(body.hidden),
    stateIcon(isFull ? 'done' : 'open'),
    name,
    h('span', { class: 'tags' }, groupTags(group)),
    meter(done, group.list.length),
    h('span', { class: 'facts' }, doneOf(group)),
  );

  function setOpen(isOpen) {
    head.setAttribute('aria-expanded', isOpen);
    name.toggleAttribute('data-open', isOpen);
    body.hidden = !isOpen;
    // Filled on the first opening, so a long roadmap draws at once.
    if (isOpen && !body.firstChild) fillGroup(body, group);
    if (isOpen) openGroups.add(group.key);
    else openGroups.delete(group.key);
  }

  const el = h('div', { class: 'group' + (isFull ? ' is-full' : ''), id: 'group-' + group.key }, head, body);
  el.setOpen = setOpen;
  setOpen(openGroups.has(group.key));
  return el;
}
