// ───────────────────────────────────────────────────────────────────
// MODULE: Lines and Boxes
// ───────────────────────────────────────────────────────────────────
'use strict';

// Rows that stand in a box: a line for one item, a question for the reader, and the box itself.

/**
 * A box with a title that holds rows or a chart.
 *
 * @param {string} title - Title
 * @param {string} sub - Second line, may be empty
 * @param {string} cls - Extra class, may be empty
 * @param {...*} kids - What stands in the box
 * @returns {HTMLElement} The box
 */
const panel = (title, sub, cls, ...kids) =>
  h(
    'section',
    { class: 'box ' + (cls || '') },
    h('header', {}, h('h2', {}, title), sub && h('p', {}, sub)),
    kids,
  );

/**
 * The head of a part of a page.
 *
 * @param {string} title - Title
 * @param {string} sub - One line of words below it
 * @returns {HTMLElement} The head
 */
const partHead = (title, sub) =>
  h('header', { class: 'part' }, h('h1', {}, title), sub && h('p', {}, sub));

/**
 * One item as a row: its folder as the caption and what it is about as the text. A press opens its
 * detail panel.
 *
 * @param {Object} i - Item of the board
 * @param {string} sub - Last line, may be empty
 * @param {string} side - Text at the right
 * @returns {HTMLElement} The row
 */
const itemLine = (i, sub, side) =>
  h(
    'button',
    { class: 'line', onclick: () => showPanel(i) },
    stateIcon(stateOf(i)),
    h('span', { class: 'title' }, h('span', { class: 'kicker' }, i.title), itemText(i)),
    h('span', { class: 'mono' }, side),
    sub ? h('span', { class: 'sub' }, sub) : null,
  );

// The words for a box without rows.
const emptyLine = (t) => h('p', { class: 'none' }, t);

/**
 * One question that waits for the reader.
 *
 * @param {Object} q - Question with title, detail, group and advice
 * @returns {HTMLElement} The question
 */
const question = (q) =>
  h(
    'div',
    { class: 'ask' },
    q.group && h('span', { class: 'kicker' }, h('span', { class: 'mono' }, q.group)),
    h('h3', {}, q.title),
    h('p', { class: 'muted' }, q.detail),
    q.advice &&
      h('p', { class: 'adv' }, h('span', { class: 'flag' }, 'Advice'), h('span', {}, q.advice)),
  );
