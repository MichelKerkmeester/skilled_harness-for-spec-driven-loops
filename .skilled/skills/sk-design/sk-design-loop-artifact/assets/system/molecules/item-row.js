// ───────────────────────────────────────────────────────────────────
// MODULE: Board Item Row
// ───────────────────────────────────────────────────────────────────
'use strict';

// Number, folder and date in one quiet line. Nothing is drawn when all of them are empty.
function factsLine(parts) {
  const text = parts.filter(Boolean).join(' · ');
  return text ? h('span', { class: 'row-sub facts' }, text) : null;
}

/**
 * One item as a row that opens the panel.
 *
 * @param {Object} item - Item or other job
 * @param {string} end - Words at the right. Without them the state is only read aloud
 * @param {string[]} facts - Parts of the quiet line
 * @returns {HTMLElement} The row
 */
function itemRow(item, end, facts) {
  const status = statusText(item);
  // A finished row shows its date at the right, so the word "Done" is only read aloud.
  const isDateOnly = isDone(item) && end !== status;
  const endCell = end
    ? h(
        'span',
        { class: 'row-end' + (isTrouble(item) ? ' trouble' : '') },
        isDateOnly ? h('span', { class: 'visually-hidden' }, 'Done ') : null,
        end,
      )
    : h('span', { class: 'visually-hidden' }, status);
  return h(
    'button',
    { class: 'row', type: 'button', onclick: (e) => showPanel(item, e.currentTarget) },
    stateIcon(stateKind(item)),
    h('span', { class: 'item-title' }, item.title),
    endCell,
    item.note ? h('span', { class: 'row-sub soft' }, item.note) : null,
    factsLine(facts),
  );
}

const statusRow = (item) => itemRow(item, statusText(item), [item.id, item.group || item.kind, lastChange(item)]);

const otherRow = (job) =>
  itemRow(job, statusText(job), [job.kind, job.evidence && 'Evidence: ' + job.evidence, lastChange(job)]);
