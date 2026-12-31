// ───────────────────────────────────────────────────────────────────
// MODULE: Board Fold List
// ───────────────────────────────────────────────────────────────────
'use strict';

// The key is made of what the reader sees, so the same list is found again after a redraw.
const foldKey = (none, first) => [view, none, first.id || first.title].join();

/**
 * Puts the first rows of a list in a box, with a button that shows the rest in steps.
 *
 * @param {HTMLElement} box - Element that takes the rows
 * @param {Object[]} all - Every entry of the list
 * @param {Function} render - Makes the row of one entry
 * @param {Object} [options] - List options
 * @param {string} [options.none] - Sentence for an empty list
 * @param {string} [options.tag] - Element to wrap each row in
 * @param {number} [options.first] - Rows shown before the reader asks for more
 * @returns {HTMLElement} The box
 */
function foldList(box, all, render, { none = '', tag, first = 8 } = {}) {
  if (!all.length) {
    box.append(h(tag || 'p', { class: 'empty' }, none));
    return box;
  }
  const rows = [];
  const step = first * 3;
  const key = foldKey(none, all[0]);
  const more = button('more', () => (rows.length === all.length ? close() : open()));
  // A roadmap group ends with its links, and the rows go above them.
  const links = () => box.querySelector(':scope > .links');

  function label() {
    const rest = all.length - rows.length;
    const words = rest ? `Show ${Math.min(rest, step)} more` + (rest > step ? ` of ${rest}` : '') : 'Show fewer';
    more.classList.toggle('less', !rest);
    more.replaceChildren(caret(), words);
    if (all.length > first) box.insertBefore(more, links());
  }

  function add(count) {
    const added = all
      .slice(rows.length, rows.length + count)
      .map(render)
      .map((row) => (tag ? h(tag, {}, row) : row));
    rows.push(...added);
    more.remove();
    if (links()) links().before(...added);
    else box.append(...added);
    label();
    return added[0];
  }

  // Focus goes to the first new row, so a keyboard reader continues where the list was cut.
  function open() {
    const row = add(step);
    const target = row.matches('button') ? row : row.querySelector('button') || row;
    if (!target.matches('button')) target.tabIndex = -1;
    target.focus();
    unfolded[key] = rows.length;
  }

  // Scrolls back by the button's own shift, so the button stays where the reader pressed it.
  function close() {
    const top = more.getBoundingClientRect().top;
    rows.splice(first).forEach((row) => row.remove());
    label();
    more.focus({ preventScroll: true });
    scrollBy(0, more.getBoundingClientRect().top - top);
    unfolded[key] = rows.length;
  }

  add(isExpandingAll ? all.length : Math.max(first, unfolded[key] || 0));
  if (isExpandingAll) unfolded[key] = rows.length;
  return box;
}
