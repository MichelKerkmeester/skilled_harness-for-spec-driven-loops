// ───────────────────────────────────────────────────────────────────
// MODULE: Board Data
// ───────────────────────────────────────────────────────────────────
'use strict';

// Reads the board data D once and gives every view the same lists. A field that is missing gets
// its plain word here, so no view has to ask again.

// ─────────────────────────────────────────────────────────────────────────────
// 1. GROUPS AND ITEMS
// ─────────────────────────────────────────────────────────────────────────────

const groups = (D.groups || []).map((group, order) => {
  const id = group.id || '';
  const title = group.title || 'Untitled group';
  const key = String(group.id || group.title || '');
  const list = (group.items || []).map((item) => ({
    ...item,
    title: item.title || 'Untitled',
    state: isKnownState(item.state) ? item.state : 'unknown',
    group: title,
    groupKey: key,
    order,
  }));
  return { id, title, key, path: group.path, nolink: !!group.nolink, list, name: (id + ' ' + title).trim() };
});

const items = groups.flatMap((group) => group.list);

// Work that runs beside the groups, such as a helper job.
const other = (D.other || []).map((job) => ({ ...job, title: job.title || 'Untitled', isOther: true }));

const doneOf = (group) => `${group.list.filter(isDone).length} of ${group.list.length} done`;

// ─────────────────────────────────────────────────────────────────────────────
// 2. DECISIONS AND TROUBLE
// ─────────────────────────────────────────────────────────────────────────────

// A decision names its group by number, by number and title, or by title alone.
const groupOf = (decision) =>
  groups.find((g) => g.id && (decision.group === g.id || String(decision.group || '').startsWith(g.id + ' '))) ||
  groups.find((g) => g.title === decision.group);

const need = (D.need || []).map((decision, n) => ({ ...decision, ref: 'ask-' + n, inGroup: groupOf(decision) }));
const made = D.made || [];
const found = D.found || [];

// A failed check comes before a stale one.
const trouble = [...items, ...other]
  .filter(isTrouble)
  .sort((a, b) => (b.flag === 'failed') - (a.flag === 'failed'));
