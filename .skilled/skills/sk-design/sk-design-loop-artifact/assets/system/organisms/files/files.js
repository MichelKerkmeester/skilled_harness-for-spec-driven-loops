// ───────────────────────────────────────────────────────────────────
// MODULE: Files
// ───────────────────────────────────────────────────────────────────
'use strict';

// The file tree of a spec folder and the reader for its documents. A file with a text
// in docs() opens in the reader; every other file stands as plain text.

// ─────────────────────────────────────────────────────────────────────────────
// 1. THE TREE
// ─────────────────────────────────────────────────────────────────────────────

// The main documents of a spec folder, in the order the tree shows them first.
const MAIN_DOCS = [
  'spec.md',
  'plan.md',
  'tasks.md',
  'goal.md',
  'loop.md',
  'decision-record.md',
  'implementation-summary.md',
  'acceptance-criteria.md',
];

// A folder keeps its open state while the page lives, by the path of the item and
// the folder, so a return from the reader finds the tree as it was left.
const folderOpen = new Map();

// A tree of one list of paths: folders hold files and folders.
const treeNode = (paths) => {
  const root = { files: [], dirs: new Map() };
  for (const p of new Set(paths)) {
    const parts = String(p).split('/').filter(Boolean);
    let node = root;
    for (let k = 0; k < parts.length - 1; k++) {
      if (!node.dirs.has(parts[k])) node.dirs.set(parts[k], { files: [], dirs: new Map() });
      node = node.dirs.get(parts[k]);
    }
    node.files.push(parts[parts.length - 1]);
  }
  return root;
};

// Files first, the main documents in their own order, then the folders by name.
const treeSort = (node) => {
  const rank = (f) => {
    const k = MAIN_DOCS.indexOf(f);
    return k < 0 ? MAIN_DOCS.length : k;
  };
  node.files.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  for (const d of node.dirs.values()) treeSort(d);
};

// How many files a folder holds, all the way down.
const treeCount = (node) => node.files.length + [...node.dirs.values()].reduce((n, d) => n + treeCount(d), 0);

/**
 * One file as a row: a button when the page holds its text, else plain text.
 *
 * @param {string} rel - Path of the file, relative to the folder of the item
 * @param {Object} texts - The texts of the page, by their key in docs()
 * @param {string} itemKey - The path of the item with a slash at its end
 * @param {Function} open - Called with the relative path when the file is pressed
 * @returns {HTMLElement} The row
 */
const fileRow = (rel, texts, itemKey, open) => {
  const name = rel.slice(rel.lastIndexOf('/') + 1);
  const kids = [navIcon('file'), h('span', { class: 'fname' }, name)];
  return h(
    'li',
    {},
    texts[itemKey + rel]
      ? h('button', { class: 'frow', 'data-file': rel, onclick: () => open(rel) }, ...kids)
      : h('span', { class: 'frow plain' }, ...kids),
  );
};

/**
 * One folder as a row that folds, with the rows it holds.
 *
 * @param {string} name - Name of the folder
 * @param {Object} node - Its place in the tree, already sorted
 * @param {string} rel - Path of the folder, relative to the folder of the item
 * @param {string} itemKey - The path of the item with a slash at its end
 * @param {Object} texts - The texts of the page
 * @param {boolean} shut - Whether a big tree starts with its folders closed
 * @param {Function} open - Called with the relative path when a file is pressed
 * @returns {HTMLElement} The row and its rows
 */
const folderRow = (name, node, rel, itemKey, texts, shut, open) => {
  const key = itemKey + rel;
  const isOpen = folderOpen.has(key) ? folderOpen.get(key) : !shut;
  const sub = h(
    'ul',
    { class: 'ftree', hidden: !isOpen },
    ...node.files.map((f) => fileRow(rel + '/' + f, texts, itemKey, open)),
    ...[...node.dirs.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([n, d]) => folderRow(n, d, rel + '/' + n, itemKey, texts, shut, open)),
  );
  const btn = h(
    'button',
    {
      class: 'frow',
      'aria-expanded': String(isOpen),
      onclick: () => {
        const next = btn.getAttribute('aria-expanded') !== 'true';
        folderOpen.set(key, next);
        btn.setAttribute('aria-expanded', String(next));
        sub.hidden = !next;
      },
    },
    navIcon('caret'),
    h('span', { class: 'fname' }, name),
    h('span', { class: 'fcount mono' }, String(treeCount(node))),
  );
  return h('li', {}, btn, sub);
};

/**
 * The file tree of an item. Files come first, the main documents in their own order,
 * then the rest by name, then the folders by name. Without an entry in D.trees the
 * old list of the item is the tree.
 *
 * @param {Object} i - Item of the board
 * @param {Function} open - Called with the relative path when a file with a text is pressed
 * @returns {HTMLElement|null} The tree, none when the folder holds no files
 */
function fileTree(i, open) {
  const entry = D.trees[i.path];
  const paths = entry ? entry.files : i.files;
  const more = entry ? entry.more || 0 : 0;
  if (!paths || !paths.length) return null;
  const root = treeNode(paths);
  treeSort(root);
  const texts = docs();
  const itemKey = i.path + '/';
  // A tree of more than 12 files starts with its folders closed, so the panel stays short.
  const shut = new Set(paths).size + more > 12;
  const kids = [
    h(
      'ul',
      { class: 'ftree' },
      ...root.files.map((f) => fileRow(f, texts, itemKey, open)),
      ...[...root.dirs.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([n, d]) => folderRow(n, d, n, itemKey, texts, shut, open)),
    ),
  ];
  if (more > 0) kids.push(h('p', { class: 'fmore' }, 'and ' + more + (more === 1 ? ' more file' : ' more files')));
  // Only a local page holds texts. Without any, the local page of the folder is the way in.
  if (!Object.keys(texts).length) {
    kids.push(h('p', { class: 'fnote' }, 'The local board.html in the spec folder opens the documents.'));
  }
  return h('div', { class: 'ftreebox' }, ...kids);
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. THE READER
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fills the panel with one document and opens it. Back returns to the item at the
 * scroll place it had, with the focus on the file that was opened.
 *
 * @param {Object} i - Item of the board
 * @param {string} file - Path of the file, relative to the folder of the item
 * @param {Object} [back] - Where Back returns: the scroll place and the file opened
 */
function showReader(i, file, back) {
  const d = $('dialog');
  const text = docs()[i.path + '/' + file] || '';
  const head = h(
    'div',
    { class: 'phead', tabindex: '-1' },
    h('div', {}, h('p', { class: 'kicker' }, i.title), h('h2', { id: 'pt', class: 'path' }, file)),
    h(
      'div',
      { class: 'pact' },
      h('button', { class: 'btn', onclick: () => showPanel(i, back) }, 'Back'),
      h('button', { class: 'btn sq', 'aria-label': 'Close', onclick: () => d.close() }, navIcon('close')),
    ),
  );
  d.classList.add('reading');
  d.replaceChildren(
    head,
    h(
      'div',
      { class: 'pbody' },
      h(
        'article',
        {},
        file.toLowerCase().endsWith('.md')
          ? markdown(text, { i, file, back })
          : h('pre', { class: 'docpre' }, text),
      ),
    ),
  );
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  head.focus();
}
