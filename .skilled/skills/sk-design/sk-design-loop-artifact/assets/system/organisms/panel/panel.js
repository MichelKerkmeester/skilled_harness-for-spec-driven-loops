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
 */
function showPanel(i) {
  const d = $('dialog');
  // A row that moves the panel to another item.
  const go = (id) =>
    h(
      'button',
      { class: 'link ' + STATE_NOW.get(id), onclick: () => showPanel(itemById.get(id)) },
      stateIcon(STATE_NOW.get(id)),
      h('span', { class: 't' }, itemById.get(id).title),
      h('span', { class: 'mono' }, STATE_WORDS[STATE_NOW.get(id)]),
    );
  const ev = D.events.filter((e) => e.id === i.id);
  // A titled section, and one fact that is left out when the record holds nothing.
  const part = (t, ...k) => h('section', {}, h('h3', {}, t), k);
  const fact = (t, v) => (v ? h('div', {}, h('dt', {}, t), h('dd', {}, v)) : null);
  d.replaceChildren(
    h(
      'div',
      { class: 'phead' },
      h(
        'div',
        {},
        h('p', { class: 'kicker' }, i.g.title),
        h('h2', { id: 'pt' }, i.title),
        h('p', { class: 'label2' }, i.label),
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
      part(
        'Spec folder',
        h(
          'div',
          { class: 'where' },
          h('code', { class: 'mono path' }, i.path + '/'),
          copyButton(i.path),
        ),
        i.files?.length
          ? h(
              'ul',
              { class: 'files' },
              i.files.map((x) => h('li', { class: 'chip' }, x)),
            )
          : null,
      ),
      h(
        'dl',
        { class: 'facts' },
        fact(
          'State',
          h('span', { class: 'stname' }, stateIcon(stateOf(i)), STATE_WORDS[stateOf(i)]),
        ),
        fact('Proof', i.proof),
        fact('Last change', i.at && formatDate(i.at)),
      ),
      i.open ? h('p', { class: 'opencount' }, openBoxWords(i.open)) : null,
      agentList(i, part),
      troubleReason(i) && h('p', { class: 'why' }, troubleReason(i)),
      h(
        'p',
        { class: 'note' },
        stateOf(i) === 'trouble' ? unknownReason(i) || troubleReason(i) : i.note || 'No note yet.',
      ),
      i.after.length
        ? part('Comes before this', h('div', { class: 'links' }, i.after.map(go)))
        : null,
      i.next.length ? part('Comes after this', h('div', { class: 'links' }, i.next.map(go))) : null,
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
  d.scrollTop = 0;
}
