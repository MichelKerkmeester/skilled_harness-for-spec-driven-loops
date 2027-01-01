// ───────────────────────────────────────────────────────────────────
// MODULE: Lanes
// ───────────────────────────────────────────────────────────────────
'use strict';

// The lanes of the board, one per state, each with the cards of the items in that state.

// Lanes the reader has opened in full. They stay open when the filter changes.
const openLanes = new Set();

/**
 * The lanes with their cards, cut to a first few so a long lane does not bury the page.
 *
 * @returns {Array<HTMLElement>} The scroll bar above the lanes and the lanes
 */
function lanes() {
  const l = shownItems();
  const col = (s) => {
    const m = l.filter((i) => stateOf(i) === s);
    if (s === 'done') m.sort((a, b) => (b.at < a.at ? -1 : 1));
    const cut = openLanes.has(s) ? m : m.slice(0, s === 'done' ? 4 : 6);
    return h(
      'section',
      { class: 'lane ' + s + (m.length ? '' : ' empty'), id: 'lane-' + s, 'aria-label': STATE_WORDS[s] },
      h('header', {}, h('h2', {}, STATE_WORDS[s]), h('span', { class: 'count' }, m.length)),
      h(
        'ul',
        {},
        m.length
          ? cut.map((i) => h('li', {}, card(i)))
          : h('li', { class: 'none' }, 'Nothing here.'),
        m.length > cut.length
          ? h(
              'li',
              {},
              h(
                'button',
                {
                  class: 'more',
                  onclick: () => {
                    openLanes.add(s);
                    refresh();
                  },
                },
                'Show ' + (m.length - cut.length) + ' more',
              ),
            )
          : null,
      ),
    );
  };
  // The lanes are taller than the window, so a second scroll bar stands above them.
  const box = h('div', { class: 'lanes' }, STATES.map(col)),
    wide = h('i'),
    track = h('div', { class: 'track-top', 'aria-hidden': 'true', tabindex: '-1' }, wide);
  track.addEventListener('scroll', () => {
    box.scrollLeft = track.scrollLeft;
  });
  box.addEventListener('scroll', () => {
    track.scrollLeft = box.scrollLeft;
  });
  requestAnimationFrame(() => {
    wide.style.width = box.scrollWidth + 'px';
    track.hidden = box.scrollWidth <= box.clientWidth;
  });
  return [track, box];
}
