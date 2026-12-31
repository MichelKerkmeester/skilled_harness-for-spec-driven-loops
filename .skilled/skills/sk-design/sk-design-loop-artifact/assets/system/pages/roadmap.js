// ───────────────────────────────────────────────────────────────────
// MODULE: Board Roadmap
// ───────────────────────────────────────────────────────────────────
'use strict';

function roadmap(groupKey) {
  if (groupKey) openGroups.add(groupKey);
  const rows = groups.map(roadmapGroup);
  const setAll = (isOpen) => () => rows.forEach((row) => row.setOpen(isOpen));
  const controls = rows.length
    ? [button('button', setAll(true), 'Open all'), button('button', setAll(false), 'Close all')]
    : null;
  const empty = h(
    'p',
    { class: 'empty-page box soft' },
    'No groups yet. They show here as soon as the work is laid out.',
  );
  return [
    pageHead('Roadmap', `${plural(groups.length, 'group')}, ${plural(items.length, 'item')}`, controls),
    rows.length ? route() : null,
    h('section', {}, rows.length ? rows : empty),
    other.length ? section(3, 'Other work', other.length, foldList(plainList(), other, otherRow)) : null,
  ];
}
