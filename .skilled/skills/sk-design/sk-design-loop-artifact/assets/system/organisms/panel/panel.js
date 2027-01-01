// ───────────────────────────────────────────────────────────────────
// MODULE: Detail Panel
// ───────────────────────────────────────────────────────────────────
'use strict';

// The detail panel: one item with its path, state, proof, note, order, parts, agents and history.

/**
 * A button that copies a path, and says so when the browser refuses.
 *
 * @param {string} t - Path
 * @returns {HTMLElement} The button
 */
const copyButton = (t) =>
  h(
    'button',
    {
      class: 'btn',
      onclick: async (e) => {
        const b = e.currentTarget;
        try {
          await navigator.clipboard.writeText(t);
          b.textContent = 'Copied';
        } catch {
          b.textContent = 'Select the path';
        }
      },
    },
    'Copy path',
  );

/**
 * Fills the panel with one item and opens it.
 *
 * @param {Object} i - Item of the board
 * @param {Object} [back] - Where a return from the reader goes: the scroll place and the file opened
 */
function showPanel(i, back) {
  const d = $('dialog');
  d.classList.remove('reading');
  // A row that moves the panel to another item: the folder as the caption, what the
  // item is about as the text, and its state.
  const go = (id) => {
    const o = itemById.get(id);
    if (!o) return null;
    const s = STATE_NOW.get(id);
    return h(
      'button',
      { class: 'link ' + s, onclick: () => showPanel(o) },
      stateIcon(s),
      h('span', { class: 'ltext' }, h('span', { class: 'kicker' }, o.title), h('span', {}, itemText(o))),
      h('span', { class: 'mono' }, STATE_WORDS[s]),
    );
  };
  const ev = D.events.filter((e) => e.id === i.id);
  // A titled section, and one fact that is left out when the record holds nothing.
  const part = (t, ...k) => h('section', {}, h('h3', {}, t), k);
  const fact = (t, v) => (v ? h('div', {}, h('dt', {}, t), h('dd', {}, v)) : null);
  // What waits decides the state; what the spec names as before and after only draws
  // the order. Both stand in the same rows, each id once.
  const before = [...new Set([...i.after, ...i.from])].filter((id) => itemById.has(id));
  const after = [...new Set([...i.next, ...i.to])].filter((id) => itemById.has(id));
  // Why it is in trouble. A reason that already stands as the title is not said twice.
  const why = [troubleReason(i), unknownReason(i)].filter((x) => x && x !== itemText(i)).join('. ');
  d.replaceChildren(
    h(
      'div',
      { class: 'phead' },
      h(
        'div',
        {},
        h('p', { class: 'kicker' }, i.title),
        h('h2', { id: 'pt' }, itemText(i)),
      ),
      h(
        'button',
        { class: 'btn sq', 'aria-label': 'Close', onclick: () => d.close() },
        navIcon('close'),
      ),
    ),
    h(
      'div',
      { class: 'pbody' },
      why ? h('p', { class: 'why' }, why) : null,
      i.note ? null : h('p', { class: 'note' }, 'No note yet.'),
      h(
        'dl',
        { class: 'facts' },
        fact('Group', i.g.title && i.g.title !== i.title ? i.g.title : ''),
        fact(
          'State',
          h('span', { class: 'stname' }, stateIcon(stateOf(i)), STATE_WORDS[stateOf(i)]),
        ),
        fact('Proof', i.proof),
        fact('Last change', i.at && formatDate(i.at)),
      ),
      i.open ? h('p', { class: 'opencount' }, openBoxWords(i.open)) : null,
      part(
        'Spec folder',
        h(
          'div',
          { class: 'where' },
          h('code', { class: 'mono path' }, i.path + '/'),
          copyButton(i.path),
        ),
        fileTree(i, (file) => showReader(i, file, { scroll: d.scrollTop, file })),
      ),
      agentList(i, part),
      before.length ? part('Comes before this', h('div', { class: 'links' }, before.map(go))) : null,
      after.length ? part('Comes after this', h('div', { class: 'links' }, after.map(go))) : null,
      i.parts?.length
        ? part(
            'Parts, ' +
              i.parts.filter((p) => p.s === 'done').length +
              ' of ' +
              i.parts.length +
              ' complete',
            h(
              'ul',
              { class: 'hist' },
              i.parts.map((p) =>
                h(
                  'li',
                  { class: p.s === 'open' ? 'waiting' : p.s },
                  stateIcon(p.s === 'open' ? 'waiting' : p.s),
                  h('span', { class: 'mono path' }, p.t),
                  h('span', { class: 'mono' }, p.s === 'open' ? 'Planned' : STATE_WORDS[p.s]),
                ),
              ),
            ),
          )
        : null,
      ev.length
        ? part(
            'History',
            h(
              'ol',
              { class: 'hist' },
              ev.map((e) =>
                h(
                  'li',
                  { class: e.to },
                  stateIcon(e.to),
                  h('span', {}, e.why ? FLAG_WORDS[e.why] : STATE_WORDS[e.to]),
                  h('span', { class: 'mono' }, formatDate(e.at)),
                ),
              ),
            ),
          )
        : null,
      null,
    ),
  );
  if (!d.open) d.showModal();
  // A return from the reader finds the same scroll place and the file it left from.
  d.scrollTop = back ? back.scroll : 0;
  if (back && back.file) {
    const b = [...d.querySelectorAll('[data-file]')].find((x) => x.dataset.file === back.file);
    if (b) b.focus();
  }
}
