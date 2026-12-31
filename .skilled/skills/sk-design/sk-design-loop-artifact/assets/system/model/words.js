// ───────────────────────────────────────────────────────────────────
// MODULE: Board Words
// ───────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. STATES
// ─────────────────────────────────────────────────────────────────────────────

const STATE_WORDS = {
  open: 'Open',
  running: 'Running',
  review: 'In review',
  done: 'Done',
  unknown: 'State unknown',
};
const FLAG_WORDS = { failed: 'Check failed', stale: 'Changed since its check' };

// Object.hasOwn, because a record may hold a word such as "constructor" as its state.
const isKnownState = (state) => Object.hasOwn(STATE_WORDS, state);

// A state nobody can read counts as trouble. Hiding it would make the board look better than
// the records are.
const isTrouble = (item) => !!item.flag || !isKnownState(item.state) || item.state === 'unknown';
const isLive = (item) => (item.state === 'running' || item.state === 'review') && !isTrouble(item);
const isDone = (item) => item.state === 'done' && !isTrouble(item);

const stateKind = (item) => (isTrouble(item) ? 'trouble' : item.state);
const stateWord = (item) => (isKnownState(item.state) ? STATE_WORDS[item.state] : STATE_WORDS.unknown);

// Why an item is in trouble, in words. Empty when it is not.
function troubleText(item) {
  if (item.flag) return Object.hasOwn(FLAG_WORDS, item.flag) ? FLAG_WORDS[item.flag] : capitalise(item.flag);
  return isTrouble(item) ? STATE_WORDS.unknown : '';
}

const statusText = (item) =>
  item.flag ? troubleText(item) + ', ' + stateWord(item).toLowerCase() : stateWord(item);

// ─────────────────────────────────────────────────────────────────────────────
// 2. TEXT
// ─────────────────────────────────────────────────────────────────────────────

function capitalise(text) {
  if (!text) return '';
  return String(text).charAt(0).toUpperCase() + String(text).slice(1).replace(/_/g, ' ');
}

const plural = (count, one, many) => count + ' ' + (count === 1 ? one : many || one + 's');

/**
 * Finds the text that at least half of the items share, so a view can say it once above the list
 * and leave it out of each row.
 *
 * @param {Object[]} all - Items of one list
 * @param {string} key - Field to compare
 * @param {string} none - What an item says when the field is empty
 * @returns {{line: string, rest: string, of: Function}} The shared text, its ending, and the text left for one item
 */
function sharedText(all, key, none) {
  const counts = new Map();
  for (const item of all) if (item[key]) counts.set(item[key], (counts.get(item[key]) || 0) + 1);
  const [text, count] = [...counts].sort((a, b) => b[1] - a[1])[0] || [];
  const isShared = count > 1 && count * 2 >= all.length;
  return {
    line: isShared ? text : '',
    rest: count === all.length ? '' : ', unless noted',
    of: (item) => (isShared && item[key] === text ? '' : item[key] || none),
  };
}

const sharedLine = (shared) =>
  shared.line ? capitalise(shared.line).replace(/\.$/, '') + shared.rest + '.' : '';

// ─────────────────────────────────────────────────────────────────────────────
// 3. DATES
// ─────────────────────────────────────────────────────────────────────────────

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const BOARD_YEAR = String(D.at || '').slice(0, 4) || String(new Date().getFullYear());

// Reads the digits instead of making a Date, which would move a day in another time zone.
// The year is only written when it is not that of the board.
function formatDate(stamp, hasTime) {
  const match = /^(\d+)-(\d+)-(\d+)(?:T(\d+:\d+))?/.exec(stamp || '');
  if (!match) return stamp || '';
  const [, year, month, day, time] = match;
  return `${+day} ${MONTHS[month - 1]}` + (year === BOARD_YEAR ? '' : ' ' + year) + (hasTime && time ? ', ' + time : '');
}

// Hard spaces keep the words of one change together at the end of a line.
function lastChange(item) {
  if (!item.at) return '';
  if (item.state === 'done') return formatDate(item.at);
  return 'Updated\u00a0' + formatDate(item.at, true).replace(/ /g, '\u00a0');
}

const byNewest = (a, b) => String(b.at || '').localeCompare(String(a.at || ''));
