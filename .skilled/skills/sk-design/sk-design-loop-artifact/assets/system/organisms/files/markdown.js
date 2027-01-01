// ───────────────────────────────────────────────────────────────────
// MODULE: Markdown
// ───────────────────────────────────────────────────────────────────
'use strict';

// Turns the text of a document into elements through h(). Every text goes in as text,
// so nothing from a document ever becomes markup. A link only opens an http address in
// a new tab or a document of the same folder that the page holds; every other link
// stays plain text.

// ─────────────────────────────────────────────────────────────────────────────
// 1. INLINE TEXT
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The key of a relative link, when the page holds that document. The link resolves
 * against the folder of the current file and stays inside the folder of the item,
 * because the reader shows one folder at a time.
 *
 * @param {string} href - Address as the document wrote it
 * @param {Object} ctx - The document it stands in: item, file and way back
 * @returns {string|null} The key in docs(), none when there is no such document
 */
const mdDocKey = (href, ctx) => {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#')) return null;
  const dir = ctx.file.includes('/') ? ctx.file.slice(0, ctx.file.lastIndexOf('/')) : '';
  const out = [];
  for (const p of (ctx.i.path + '/' + dir + '/' + href.split('#')[0]).split('/')) {
    if (!p || p === '.') continue;
    if (p === '..') out.pop();
    else out.push(p);
  }
  const key = out.join('/');
  return key.startsWith(ctx.i.path + '/') && docs()[key] ? key : null;
};

/**
 * A link as its reader may open it: an http address in a new tab, a document the page
 * holds in the reader, else the label as plain text.
 *
 * @param {string} label - Text of the link
 * @param {string} href - Address of the link
 * @param {Object} ctx - The document it stands in
 * @returns {HTMLElement} The link or its label
 */
const mdLink = (label, href, ctx) => {
  const text = mdInlines(label, ctx);
  if (/^https?:/i.test(href)) {
    return h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, ...text);
  }
  const key = mdDocKey(href, ctx);
  if (key) {
    return h(
      'button',
      { class: 'doclink', onclick: () => showReader(ctx.i, key.slice(ctx.i.path.length + 1), ctx.back) },
      ...text,
    );
  }
  return h('span', {}, ...text);
};

/**
 * The inline marks of one text as elements and strings. The earliest mark wins. The
 * text inside bold, italic and a link is read again, so marks nest; the text of code
 * stays as it is.
 *
 * @param {string} text - Text of a paragraph, a heading or a cell
 * @param {Object} ctx - The document it stands in
 * @returns {Array} Nodes and strings
 */
const mdInlines = (text, ctx) => {
  // The expression is built per call, because the reads nest and share no state.
  // The underscore marks keep a word boundary, so a name with underscores stays whole.
  const re = /(`+)([^`]+?)\1|\*\*([^*]+)\*\*|(?<![\w])__([^_]+)__(?![\w])|\*([^*\n]+)\*|(?<![\w])_([^_\n]+)_(?![\w])|\[([^\]]+)\]\(([^)\s]+)\)/g;
  const out = [];
  let at = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > at) out.push(text.slice(at, m.index));
    at = m.index + m[0].length;
    if (m[2] !== undefined) out.push(h('code', {}, m[2]));
    else if (m[3] !== undefined || m[4] !== undefined) out.push(h('strong', {}, ...mdInlines(m[3] || m[4], ctx)));
    else if (m[5] !== undefined || m[6] !== undefined) out.push(h('em', {}, ...mdInlines(m[5] || m[6], ctx)));
    else out.push(mdLink(m[7], m[8], ctx));
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. BLOCKS
// ─────────────────────────────────────────────────────────────────────────────

// The cells of a table row, without the outer pipes.
const mdCells = (line) => {
  const cells = line.split('|').map((c) => c.trim());
  if (cells[0] === '') cells.shift();
  if (cells.length && cells[cells.length - 1] === '') cells.pop();
  return cells;
};

// The line under a table head: only pipes, colons, spaces and dashes.
const mdSep = (line) => /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(line);

// Whether a line starts a block of its own, so a paragraph ends before it.
const mdBlockStart = (lines, k) => {
  const line = lines[k];
  return (
    /^(#{1,6})\s/.test(line) ||
    /^\s*([-*_])(\s*\1){2,}\s*$/.test(line) ||
    /^>/.test(line) ||
    /^\s*(`{3,}|~{3,})/.test(line) ||
    /^(\s*)([-+*]|\d+[.)])\s+/.test(line) ||
    (line.includes('|') && k + 1 < lines.length && mdSep(lines[k + 1]))
  );
};

/**
 * One list with its nesting, and the first line after it. Nesting follows the indent
 * of each item; an indented line continues the item above it.
 *
 * @param {string[]} lines - Lines of the document
 * @param {number} start - Line of the first item
 * @param {Object} ctx - The document it stands in
 * @returns {Array} The list element and the next line
 */
const mdList = (lines, start, ctx) => {
  const items = [];
  let k = start;
  while (k < lines.length) {
    const m = /^(\s*)([-+*]|\d+[.)])\s+(.*)$/.exec(lines[k]);
    if (m) {
      items.push({ indent: m[1].length, ordered: /\d/.test(m[2]), text: m[3] });
      k++;
      continue;
    }
    if (items.length && /^\s+\S/.test(lines[k])) {
      items[items.length - 1].text += ' ' + lines[k].trim();
      k++;
      continue;
    }
    break;
  }
  const root = [];
  const stack = [{ indent: items[0].indent, items: root, last: null }];
  for (const it of items) {
    while (stack.length > 1 && it.indent <= stack[stack.length - 1].indent) stack.pop();
    let top = stack[stack.length - 1];
    if (it.indent > top.indent && top.last) {
      top = { indent: it.indent, items: top.last.kids, last: null };
      stack.push(top);
    }
    const node = { text: it.text, ordered: it.ordered, kids: [] };
    top.items.push(node);
    top.last = node;
  }
  return [mdListNode(root, ctx), k];
};

/**
 * The items of one level of a list as an element. A task box becomes a static mark.
 *
 * @param {Array} items - Items of the level, each with text and kids
 * @param {Object} ctx - The document it stands in
 * @returns {HTMLElement} The list
 */
const mdListNode = (items, ctx) =>
  h(
    items[0].ordered ? 'ol' : 'ul',
    {},
    ...items.map((it) => {
      const task = /^\[([ xX])\]\s+(.*)$/.exec(it.text);
      return h(
        'li',
        { class: task ? 'task' : null },
        task
          ? h('span', { class: 'taskmark' }, task[1].toLowerCase() === 'x' ? navIcon('check') : null)
          : null,
        ...mdInlines(task ? task[2] : it.text, ctx),
        it.kids.length ? mdListNode(it.kids, ctx) : null,
      );
    }),
  );

/**
 * The blocks of a document as elements. Heads start at h3, so a document never
 * becomes the one h1 of the page.
 *
 * @param {string[]} lines - Lines of the document, comments already left out
 * @param {Object} ctx - The document it stands in
 * @returns {Array} The blocks
 */
const mdBlocks = (lines, ctx) => {
  const out = [];
  let k = 0;
  while (k < lines.length) {
    const line = lines[k];
    if (!line.trim()) {
      k++;
      continue;
    }
    // Fenced code runs to its closing fence or to the end of the document.
    const mark = /^\s*(`{3,}|~{3,})/.exec(line);
    if (mark) {
      const code = [];
      k++;
      while (k < lines.length) {
        const m = /^\s*(`{3,}|~{3,})/.exec(lines[k]);
        if (m && m[1][0] === mark[1][0] && m[1].length >= mark[1].length) {
          k++;
          break;
        }
        code.push(lines[k]);
        k++;
      }
      out.push(h('pre', {}, h('code', {}, code.join('\n'))));
      continue;
    }
    const head = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (head) {
      out.push(h('h' + Math.min(head[1].length + 2, 6), {}, ...mdInlines(head[2], ctx)));
      k++;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push(h('hr'));
      k++;
      continue;
    }
    if (/^>/.test(line)) {
      const inner = [];
      while (k < lines.length && /^>/.test(lines[k])) {
        inner.push(lines[k].replace(/^>\s?/, ''));
        k++;
      }
      out.push(h('blockquote', {}, ...mdBlocks(inner, ctx)));
      continue;
    }
    if (line.includes('|') && k + 1 < lines.length && mdSep(lines[k + 1])) {
      const head2 = mdCells(line);
      const rows = [];
      k += 2;
      while (k < lines.length && lines[k].trim() && lines[k].includes('|')) {
        rows.push(mdCells(lines[k]));
        k++;
      }
      out.push(
        h(
          'div',
          { class: 'dtable' },
          h(
            'table',
            {},
            h('thead', {}, h('tr', {}, ...head2.map((c) => h('th', {}, ...mdInlines(c, ctx))))),
            h('tbody', {}, ...rows.map((r) => h('tr', {}, ...r.map((c) => h('td', {}, ...mdInlines(c, ctx)))))),
          ),
        ),
      );
      continue;
    }
    if (/^(\s*)([-+*]|\d+[.)])\s+/.test(line)) {
      const [node, next] = mdList(lines, k, ctx);
      out.push(node);
      k = next;
      continue;
    }
    // A paragraph: the lines up to a blank line or the next block.
    const para = [line];
    k++;
    while (k < lines.length && lines[k].trim() && !mdBlockStart(lines, k)) {
      para.push(lines[k]);
      k++;
    }
    out.push(h('p', {}, ...mdInlines(para.join(' '), ctx)));
  }
  return out;
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. THE DOCUMENT
// ─────────────────────────────────────────────────────────────────────────────

// HTML comments are left out, also when they span lines. Inside a fence they stay,
// because there they are code.
const mdClean = (lines) => {
  const out = [];
  let fence = null;
  let comment = false;
  for (const raw of lines) {
    let line = raw;
    if (fence) {
      out.push(line);
      const m = /^\s*(`{3,}|~{3,})/.exec(line);
      if (m && m[1][0] === fence[0] && m[1].length >= fence.length) fence = null;
      continue;
    }
    if (comment) {
      const stop = line.indexOf('-->');
      if (stop < 0) continue;
      line = line.slice(stop + 3);
      comment = false;
    }
    let cut;
    while ((cut = line.indexOf('<!--')) >= 0) {
      const stop = line.indexOf('-->', cut + 4);
      if (stop < 0) {
        line = line.slice(0, cut);
        comment = true;
        break;
      }
      line = line.slice(0, cut) + line.slice(stop + 3);
    }
    out.push(line);
    const m = /^\s*(`{3,}|~{3,})/.exec(line);
    if (m) fence = m[1];
  }
  return out;
};

/**
 * Turns Markdown into elements through h(). Front matter at the top folds into a
 * details. Any other HTML stays text.
 *
 * @param {string} text - The text of the document
 * @param {Object} ctx - The document it stands in: item, file and way back
 * @returns {HTMLElement} The document as one element
 */
function markdown(text, ctx) {
  const lines = String(text)
    .replace(/\r\n?/g, '\n')
    .split('\n');
  const out = [];
  let k = 0;
  // Front matter stands at the very top, folded away.
  if (lines[0] && lines[0].trim() === '---') {
    const end = lines.findIndex((l, x) => x > 0 && l.trim() === '---');
    if (end > 0) {
      out.push(
        h('details', { class: 'fm' }, h('summary', {}, 'Front matter'), h('pre', {}, lines.slice(1, end).join('\n'))),
      );
      k = end + 1;
    }
  }
  return h('div', { class: 'doc' }, ...out, ...mdBlocks(mdClean(lines.slice(k)), ctx));
}
