// ───────────────────────────────────────────────────────────────────
// MODULE: View State
// ───────────────────────────────────────────────────────────────────
'use strict';

// The state of every item, now or after a number of recorded steps, and what the reader has
// chosen on the page: the filter, the open view, the replay step and the zoom of the graph.

// ─────────────────────────────────────────────────────────────────────────────
// 1. STATES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The state of every item, now or after a number of recorded steps.
 *
 * @param {number} [step] - Steps of the history, the present when left out
 * @returns {Map<string, string>} State by item id
 */
function statesAt(step) {
  const m = new Map();
  if (step == null) for (const i of items) m.set(i.id, recordedState(i));
  else {
    for (const i of items) m.set(i.id, 'open');
    D.events.slice(0, step).forEach((e) => m.set(e.id, e.to));
  }
  const out = new Map();
  for (const i of items) {
    const s = m.get(i.id);
    out.set(
      i.id,
      s !== 'open' ? s : i.after.every((a) => m.get(a) === 'done') ? 'ready' : 'waiting',
    );
  }
  return out;
}
const STATE_NOW = statesAt();

// The present state of an item, and how many items of a list have a state.
const stateOf = (i) => STATE_NOW.get(i.id);
const countState = (s, l = items) => l.filter((i) => stateOf(i) === s).length;

// ─────────────────────────────────────────────────────────────────────────────
// 2. ORDER OF THE WORK
// ─────────────────────────────────────────────────────────────────────────────

// What an item still waits for.
const openBefore = (i) => i.after.filter((a) => STATE_NOW.get(a) !== 'done');

/**
 * Every item that waits for this one, directly or through others.
 *
 * @param {string} id - Item id
 * @param {Set<string>} [seen] - Ids found so far, which also stops a circle
 * @returns {Set<string>} Item ids
 */
const reachedFrom = (id, seen = new Set()) => {
  for (const n of itemById.get(id).next)
    if (!seen.has(n)) {
      seen.add(n);
      reachedFrom(n, seen);
    }
  return seen;
};

// The longest chain of open work that starts at an item. Each answer is kept, because
// chains share their ends and a large board would walk them again and again.
const chainMemo = new Map();
const longestChain = (id) => {
  if (chainMemo.has(id)) return chainMemo.get(id);
  const best =
    itemById
      .get(id)
      .next.map(longestChain)
      .sort((a, b) => b.length - a.length)[0] || [];
  const r = STATE_NOW.get(id) === 'done' ? best : [id, ...best];
  chainMemo.set(id, r);
  return r;
};
const criticalPath =
  items.map((i) => longestChain(i.id)).sort((a, b) => b.length - a.length)[0] || [];

// The item to do next is ready and opens the way for the most other items.
const nextItem = items
  .filter((i) => stateOf(i) === 'ready' && reachedFrom(i.id).size > 0)
  .sort((a, b) => reachedFrom(b.id).size - reachedFrom(a.id).size)[0];

// ─────────────────────────────────────────────────────────────────────────────
// 3. WHAT THE READER HAS CHOSEN
// ─────────────────────────────────────────────────────────────────────────────

// A large board starts with its open work, because the whole graph is too much to read.
const isLarge = items.length > 60;
let isWhole = !isLarge;
const filter = { q: '', g: '', s: '', ready: false, by: 'group' };
let openView = 'board',
  viewType = 'board',
  replayStep = null,
  replayTimer = null,
  pendingLane = null,
  isZoomed = false,
  zoom = innerWidth < 860 ? 0.72 : 0.86;
try {
  viewType = localStorage.getItem('board-view') === 'list' ? 'list' : 'board';
} catch {}

// ─────────────────────────────────────────────────────────────────────────────
// 4. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

// Whether an item passes the filter row. The ready switch belongs to the list alone.
const matchesFilter = (i) =>
  (!filter.g || i.g.id === filter.g) &&
  (!filter.s || stateOf(i) === filter.s) &&
  (!filter.q ||
    (
      i.path +
      ' ' +
      i.label +
      ' ' +
      i.note +
      ' ' +
      i.g.title +
      ' ' +
      (i.agents || []).map((x) => x.model + ' ' + x.cli + ' ' + x.effort).join(' ')
    )
      .toLowerCase()
      .includes(filter.q.toLowerCase())) &&
  (!filter.ready || openView !== 'board' || viewType !== 'list' || stateOf(i) === 'ready');
const shownItems = () => items.filter(matchesFilter);
const itemsInGroup = () => items.filter((i) => !filter.g || i.g.id === filter.g);

// No moving page for a reader who asked for less motion.
const scrollBehavior = () =>
  matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth';
const troubleReason = (i) =>
  stateOf(i) === 'trouble' ? FLAG_WORDS[i.flag] || 'State unknown' : '';
const STATES = ['waiting', 'ready', 'running', 'review', 'trouble', 'done'];

// The list opens with what needs a look, the board follows the order of the work.
const LIST_ORDER = ['trouble', 'running', 'review', 'ready', 'waiting', 'done'];
const criticalIds = new Set(criticalPath);

// The page files that follow fill this in, by the name in the address.
const VIEWS = {};
