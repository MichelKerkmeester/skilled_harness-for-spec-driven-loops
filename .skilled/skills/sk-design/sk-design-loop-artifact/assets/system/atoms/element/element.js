// ───────────────────────────────────────────────────────────────────
// MODULE: Board Element
// ───────────────────────────────────────────────────────────────────
'use strict';

// The two helpers every other script is written with.

const byId = (id) => document.getElementById(id);

/**
 * Makes an element. Text always goes in as text, so a note can never become markup.
 *
 * @param {string} tag - Element name
 * @param {Object} [attrs] - Attributes. An onclick style name adds a listener, false or null is left out
 * @param {...*} kids - Children, lists of children or text. Empty values are left out
 * @returns {HTMLElement} The element
 */
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs || {})) {
    if (value == null || value === false) continue;
    if (name.startsWith('on')) el.addEventListener(name.slice(2), value);
    else el.setAttribute(name, value === true ? '' : value);
  }
  el.append(...kids.flat().filter((kid) => kid != null && kid !== false && kid !== ''));
  return el;
}
