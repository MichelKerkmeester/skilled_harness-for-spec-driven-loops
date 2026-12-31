// ───────────────────────────────────────────────────────────────────
// MODULE: Board Icons
// ───────────────────────────────────────────────────────────────────
'use strict';

// The state icons and the one arrow. The shapes are fixed text of this file, which is why they
// may go in as markup.

const RING = '<circle cx="8" cy="8" r="6"/>';

const ICON_SHAPES = {
  open: RING,
  running: RING + '<path class="icon-fill" d="M8 2a6 6 0 0 1 0 12z"/>',
  review: RING + '<circle class="icon-fill" cx="8" cy="8" r="2.6"/>',
  done: '<circle class="icon-soft" cx="8" cy="8" r="7"/><path class="icon-line" d="M4.8 8.2l2.2 2.2 4.2-4.4"/>',
  trouble: '<circle class="icon-fill" cx="8" cy="8" r="7"/><path class="icon-line" d="M8 4.4v4.4M8 10.4v1.6"/>',
  'question-mark':
    '<circle cx="8" cy="8" r="7"/>' +
    '<path class="icon-line" d="M6.2 6.4a1.8 1.8 0 1 1 2.6 1.7c-.5.3-.8.6-.8 1.1M8 10.8v1.2"/>',
};

// Hidden from a screen reader, because the word always stands beside it.
function svg(cls, box, shapes) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', `0 0 ${box} ${box}`);
  el.setAttribute('class', cls);
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = shapes;
  return el;
}

const stateIcon = (kind) => svg('state-icon ' + kind, 16, ICON_SHAPES[kind] || ICON_SHAPES.open);
const caret = () => svg('caret', 12, '<path d="M2 4l4 4 4-4"/>');
