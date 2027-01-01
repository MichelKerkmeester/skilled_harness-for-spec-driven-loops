// ───────────────────────────────────────────────────────────────────
// MODULE: Board Data
// ───────────────────────────────────────────────────────────────────
'use strict';

// Reads the board data D once and gives every view the same lists. A field that is missing
// gets its plain default here, so no view has to ask again and no view breaks on a gap.
// The data comes from the reader (groups with items, each with title, label, note, after,
// parts, agents, files, path, reason, proof, and events beside them) or from the sample,
// which carries the same fields. Both are normalised here to what the views read.

// ─────────────────────────────────────────────────────────────────────────────
// 1. DEFAULTS
// ─────────────────────────────────────────────────────────────────────────────

D.title = D.title || 'Progress board';
D.at = D.at || '';
D.now = D.now || '';
D.events = Array.isArray(D.events) ? D.events : [];
D.need = Array.isArray(D.need) ? D.need : [];
D.made = Array.isArray(D.made) ? D.made : [];
D.found = Array.isArray(D.found) ? D.found : [];
D.changes = Array.isArray(D.changes) ? D.changes : [];
D.trees = D.trees || {};

// The texts of the documents, by path from the repository. Only a local page holds them. They
// stand behind this script, so they are read when a reader opens the first item.
let docTexts = null;
const docs = () => (docTexts ||= JSON.parse($('#docs')?.textContent || '{}'));

// ─────────────────────────────────────────────────────────────────────────────
// 2. PATHS
// ─────────────────────────────────────────────────────────────────────────────

// The last folder of a path.
const folderName = (p) =>
  String(p || '')
    .split('/')
    .pop();
// The opened folder: the path of the one group, else the folder the groups stand in.
const groupPaths = (D.groups || []).map((g) => g.path || '');
const packet =
  D.root ||
  (groupPaths.length === 1
    ? groupPaths[0]
    : (groupPaths[0] || '').split('/').slice(0, -1).join('/'));

// A path from the opened folder on, because the part before it is the same on every card.
const shortPath = (p) => folderName(packet) + String(p || '').slice(packet.length);

// ─────────────────────────────────────────────────────────────────────────────
// 3. GROUPS AND ITEMS
// ─────────────────────────────────────────────────────────────────────────────

// First the groups, then the items, so every item can point at its own group object.
let groups = (D.groups || []).map((g) => {
  const path = g.path || '';
  return {
    ...g,
    title: path === packet ? g.title || '' : folderName(path),
    path,
    items: (g.items || []).map((i) => ({ ...i })),
  };
});
const items = groups.flatMap((g) =>
  g.items.map((i) => {
    const folder = folderName(i.path) || i.title || i.id || '';
    return {
      ...i,
      label: i.label || i.title || '',
      title: folder,
      state: i.state || 'unknown',
      note: i.note || '',
      after: Array.isArray(i.after) ? i.after : [],
      from: Array.isArray(i.from) ? i.from : [],
      agents: Array.isArray(i.agents) ? i.agents : [],
      parts: (Array.isArray(i.parts) ? i.parts : []).map((p) => ({
        t: p.title || p.t || '',
        s: p.state || p.s || 'open',
        path: p.path || '',
      })),
      files: Array.isArray(i.files) ? i.files : [],
      path: i.path || '',
      g,
    };
  }),
);

// Put the normalised items back into their groups, so a group and its items agree.
for (const g of groups) g.items = g.items.map((i) => items.find((x) => x.id === i.id) || i);

// A group of more than 40 items, all with a number as id, is split for the page
// into ranges of 20 by number, so no view and no filter faces one long list.
// The items keep their full folder path; only the group they show in changes.
const RANGE_SIZE = 20;
const rangedGroups = [];
for (const g of groups) {
  if (g.items.length <= 40 || !g.items.every((i) => /^\d+$/.test(String(i.id)))) {
    rangedGroups.push(g);
    continue;
  }
  for (let at = 0; at < g.items.length; at += RANGE_SIZE) {
    const part = g.items.slice(at, at + RANGE_SIZE);
    const range = {
      ...g,
      id: g.id + '-' + (at / RANGE_SIZE + 1),
      title: part[0].id + ' to ' + part[part.length - 1].id,
      items: part,
    };
    for (const i of part) i.g = range;
    rangedGroups.push(range);
  }
}
groups = rangedGroups;

// ─────────────────────────────────────────────────────────────────────────────
// 4. LOOKUPS
// ─────────────────────────────────────────────────────────────────────────────

const itemById = new Map(items.map((i) => [i.id, i]));
// What waits for an item, and what only follows it in the order its spec names. The second never
// decides a state.
for (const i of items) {
  i.next = items.filter((o) => o.after.includes(i.id)).map((o) => o.id);
  i.to = items.filter((o) => o.from.includes(i.id)).map((o) => o.id);
}

// A flag wins from the state, so a stopped or stale item never looks fine.
const recordedState = (i) => (i.flag || i.state === 'unknown' ? 'trouble' : i.state);
