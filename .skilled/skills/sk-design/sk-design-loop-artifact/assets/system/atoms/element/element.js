// ───────────────────────────────────────────────────────────────────
// MODULE: Element Helpers
// ───────────────────────────────────────────────────────────────────
'use strict';

// The two helpers every other script is written with, and the svg helper for icons.

/**
 * Finds one element on the page.
 *
 * @param {string} s - Selector
 * @returns {Element|null} The first match
 */
const $ = (s) => document.querySelector(s);

/**
 * Makes one element. Text always goes in as text, so a note can never become markup.
 *
 * @param {string} tag - Tag name
 * @param {Object} [at] - Attributes, and listeners under a name that starts with on
 * @param {...*} kids - Children in any nesting. Empty ones are left out
 * @returns {HTMLElement} The element
 */
const h = (tag, at, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(at || {})) {
    if (v == null || v === false) continue;
    k.startsWith('on') ? e.addEventListener(k.slice(2), v) : e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter((k) => k != null && k !== false && k !== ''));
  return e;
};

/**
 * Makes one svg from shapes this repository wrote. Never give it text from a record.
 *
 * @param {string} cls - Classes of the svg
 * @param {number} box - Width and height of the drawing
 * @param {string} inner - Shapes as markup
 * @returns {SVGElement} The drawing, hidden from a screen reader
 */
const svg = (cls, box, inner) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  e.setAttribute('viewBox', `0 0 ${box} ${box}`);
  e.setAttribute('class', cls);
  e.setAttribute('aria-hidden', 'true');
  e.innerHTML = inner;
  return e;
};
