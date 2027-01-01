// ───────────────────────────────────────────────────────────────────
// MODULE: Board Store and Ask Rules
// ───────────────────────────────────────────────────────────────────
'use strict';

// Finds the owner folder of a board, reads and writes its two files, and holds the ask rules.

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const guard = require('./guard.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const BOARD = path.join(__dirname, '..', 'board.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 3. REFUSALS AND MESSAGES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * A refusal names the place and the command that repairs it. Code 1 is a refusal, 2 is wrong use.
 *
 * @param {number} code - Exit code
 * @param {string} message - What is wrong and how to repair it
 * @returns {Error} The refusal to throw
 */
function refusal(code, message) {
  const error = new Error(message);
  error.name = 'Refusal';
  error.code = code;
  return error;
}

/**
 * Tells a refusal from a programming fault.
 *
 * @param {*} error - Caught value
 * @returns {boolean} True for a refusal
 */
function isRefusal(error) {
  return Boolean(error) && error.name === 'Refusal';
}

/**
 * Quoted for a shell command, so a path with spaces survives a copy and paste.
 *
 * @param {string} p - Path or text
 * @returns {string} The quoted text
 */
function quote(p) {
  return /[\s"']/.test(p) ? '"' + p.replace(/"/g, '\\"') + '"' : p;
}

/**
 * A message never repeats a text that fails the scan; a placeholder stands in its place.
 *
 * @param {*} text - Text to show
 * @param {string} placeholder - Stand-in for a text that fails the scan
 * @returns {string} The text or the placeholder
 */
function showText(text, placeholder) {
  const s = String(text == null ? '' : text);
  return guard.showPlace(s, placeholder) === s ? quote(s) : String(placeholder);
}

/**
 * The repair command for a message, with the packet filled in.
 *
 * @param {string} command - Command with its options
 * @param {string} packet - Packet folder
 * @returns {string} The full command line
 */
function repair(command, packet) {
  return 'node ' + quote(BOARD) + ' ' + command + ' --packet ' + showText(packet, '<packet>');
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. OWNER FOLDER
// ─────────────────────────────────────────────────────────────────────────────

function isFile(f) {
  try {
    return fs.statSync(f).isFile();
  } catch {
    return false;
  }
}

// Child phase folders of a directory: names like 001-name that hold a spec.md, in order.
// The pattern is the one of childPhases in records.cjs, so the question and the board see the same phases.
function childPhaseDirs(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((e) => e.isDirectory() && /^\d+-.+/.test(e.name))
    .map((e) => path.join(dir, e.name))
    .filter((d) => isFile(path.join(d, 'spec.md')))
    .sort();
}

// The git root of the folder, or null outside a repository.
function gitRoot(dir) {
  try {
    const out = cp.execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd: dir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return fs.realpathSync(out.trim());
  } catch {
    return null;
  }
}

/**
 * Walk up from the packet to the folder named specs, and to the first folder on
 * the way that holds a board.json; that folder owns the board. Without one the
 * packet owns the board when it has child phases, else its parent when that holds
 * a spec.md, else the packet itself.
 *
 * @param {string} packet - Packet folder
 * @returns {{owner: string, specsRoot: string, repoRoot: string|null, packet: string}} The place of the board
 */
function findOwner(packet) {
  let real;
  let stat;
  try {
    real = fs.realpathSync(path.resolve(packet));
    stat = fs.statSync(real);
  } catch {
    throw refusal(2, 'packet ' + showText(packet, '<packet>') + ' does not exist; pass a packet folder with ' + repair('<command>', packet));
  }
  if (!stat.isDirectory()) {
    throw refusal(2, 'packet ' + showText(packet, '<packet>') + ' is not a folder; pass a packet folder with ' + repair('<command>', packet));
  }
  let specsRoot = null;
  let owner = null;
  for (let dir = real; ; dir = path.dirname(dir)) {
    if (!specsRoot && path.basename(dir) === 'specs') specsRoot = dir;
    if (!owner && fs.existsSync(path.join(dir, 'board.json'))) owner = dir;
    if (dir === specsRoot || path.dirname(dir) === dir) break;
  }
  if (!specsRoot) {
    throw refusal(2, 'packet ' + showText(packet, '<packet>') + ' lies outside a folder named specs; pass a packet inside specs with ' + repair('<command>', packet));
  }
  if (!owner) {
    if (childPhaseDirs(real).length) {
      owner = real;
    } else {
      const parent = path.dirname(real);
      owner = real !== specsRoot && fs.existsSync(path.join(parent, 'spec.md')) ? parent : real;
    }
  }
  return { owner, specsRoot, repoRoot: gitRoot(real), packet: real };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. STORED FILES
// ─────────────────────────────────────────────────────────────────────────────

function answerFile(owner) {
  return path.join(owner, 'board.json');
}

function notesFile(owner) {
  return path.join(owner, 'board-notes.json');
}

/**
 * Removes a file and stays silent when that fails.
 *
 * @param {string} f - File to remove
 */
function removeFile(f) {
  try {
    fs.unlinkSync(f);
  } catch {
    // A file that is already gone needs no work.
  }
}

// The temporary name stands beside the file with the process number, so a build
// that was killed leaves a name the next build of the same board can remove.
function tempName(file) {
  return file + '.tmp-' + process.pid;
}

/**
 * A file is written through a temporary file beside it and renamed over the
 * target, so a refused or broken write keeps the old file.
 *
 * @param {string} file - Target file
 * @param {string} text - Content
 * @returns {string} The temporary file
 */
function writeTemp(file, text) {
  const temp = tempName(file);
  try {
    fs.writeFileSync(temp, text);
  } catch (e) {
    removeFile(temp);
    throw e;
  }
  return temp;
}

/**
 * Puts a temporary file in the place of its target.
 *
 * @param {string} temp - Temporary file
 * @param {string} file - Target file
 */
function renameTemp(temp, file) {
  fs.renameSync(temp, file);
}

function writeAtomic(file, text) {
  renameTemp(writeTemp(file, text), file);
}

// The kind of a stored value: text is a string, a map an object, a list an array.
function kindOf(value) {
  if (typeof value === 'string') return 'text';
  if (Array.isArray(value)) return 'list';
  if (value && typeof value === 'object') return 'map';
  return typeof value;
}

const ANSWER_SHAPE = [['answer', 'text'], ['at', 'text'], ['url', 'text'], ['include', 'list'], ['theme', 'map']];
const NOTES_SHAPE = [['title', 'text'], ['now', 'text'], ['purpose', 'text'], ['items', 'map'], ['other', 'list'], ['need', 'list'], ['made', 'list'], ['found', 'list'], ['changes', 'list'], ['published', 'map']];

// A stored file that is not valid JSON, or holds a key of the wrong kind, is
// refused by name and never overwritten; a missing file reads as null.
function readStored(owner, file, shape, command) {
  const full = path.join(owner, file);
  if (!fs.existsSync(full)) return null;
  let data;
  try {
    data = JSON.parse(fs.readFileSync(full, 'utf8'));
  } catch {
    throw refusal(1, file + ' at ' + showText(full, 'the owner folder') + ' is not valid JSON; repair the file by hand and run ' + repair(command, owner) + ' again');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw refusal(1, file + ' at ' + showText(full, 'the owner folder') + ' does not hold an object; repair the file by hand and run ' + repair(command, owner) + ' again');
  }
  for (const [key, kind] of shape) {
    if (!Object.hasOwn(data, key)) continue;
    const value = data[key];
    if (value === null || value === undefined) continue;
    if (kindOf(value) !== kind) {
      throw refusal(1, file + ' at ' + showText(full, 'the owner folder') + ' holds ' + key + ' as ' + kindOf(value) + ', not ' + kind + '; repair the file by hand and run ' + repair(command, owner) + ' again');
    }
  }
  return data;
}

/**
 * Reads board.json and refuses one that is broken.
 *
 * @param {string} owner - Folder that owns the board
 * @returns {Object|null} The stored answer, or null without one
 */
function readAnswer(owner) {
  const data = readStored(owner, 'board.json', ANSWER_SHAPE, 'set --answer local');
  if (!data) return null;
  const include = data.include;
  if (Array.isArray(include) && include.some((e) => typeof e !== 'string' || !e.trim())) {
    throw refusal(1, 'board.json at ' + showText(answerFile(owner), 'the owner folder') + ' holds an include entry that is not a folder name; repair the file by hand and run ' + repair('set --answer local', owner) + ' again');
  }
  return data;
}

/**
 * Writes board.json.
 *
 * @param {string} owner - Folder that owns the board
 * @param {Object} answer - Answer to store
 */
function writeAnswer(owner, answer) {
  writeAtomic(answerFile(owner), JSON.stringify(answer, null, 2) + '\n');
}

/**
 * The empty notes file, in the shape the schema describes.
 *
 * @returns {Object} Notes without content
 */
function emptyNotes() {
  return { title: null, now: null, purpose: null, items: {}, other: [], need: [], made: [], found: [], changes: [], published: { version: null, hash: null } };
}

const OTHER_STATES = ['open', 'running', 'review', 'done'];

/**
 * Reads board-notes.json and refuses one that is broken.
 *
 * @param {string} owner - Folder that owns the board
 * @returns {Object|null} The notes with every key present, or null without a file
 */
function readNotes(owner) {
  const data = readStored(owner, 'board-notes.json', NOTES_SHAPE, 'note --now <text>');
  if (!data) return null;
  const full = notesFile(owner);
  const bad = (what) => {
    throw refusal(1, 'board-notes.json at ' + showText(full, 'the owner folder') + ' holds ' + what + ' that is not an object; repair the file by hand and run ' + repair('note --now <text>', owner) + ' again');
  };
  // List and map entries must be objects so no command crashes on them, and other
  // work holds one of four states, refused by position so no page looks a wrong state up.
  for (const key of ['other', 'need', 'made', 'found', 'changes']) {
    const list = data[key];
    if (Array.isArray(list) && list.some((e) => !e || typeof e !== 'object' || Array.isArray(e))) bad('a ' + key + ' entry');
  }
  if (Array.isArray(data.other)) {
    data.other.forEach((entry, i) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return;
      if (typeof entry.state !== 'string' || !OTHER_STATES.includes(entry.state)) {
        throw refusal(1, 'board-notes.json at ' + showText(full, 'the owner folder') + ' holds other work ' + (i + 1) + ' with a state that is not open, running, review or done; repair the file by hand and run ' + repair('note --now <text>', owner) + ' again');
      }
    });
  }
  const items = data.items;
  if (items && typeof items === 'object' && !Array.isArray(items)) {
    for (const value of Object.values(items)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) bad('an items entry');
    }
  }
  // Missing keys are filled in, so a hand-edited file still works.
  const base = emptyNotes();
  return {
    ...base,
    ...data,
    items: data.items && typeof data.items === 'object' ? data.items : {},
    other: Array.isArray(data.other) ? data.other : [],
    need: Array.isArray(data.need) ? data.need : [],
    made: Array.isArray(data.made) ? data.made : [],
    found: Array.isArray(data.found) ? data.found : [],
    changes: Array.isArray(data.changes) ? data.changes : [],
    published: { ...base.published, ...(data.published && typeof data.published === 'object' ? data.published : {}) },
  };
}

/**
 * Writes board-notes.json.
 *
 * @param {string} owner - Folder that owns the board
 * @param {Object} notes - Notes to store
 */
function writeNotes(owner, notes) {
  writeAtomic(notesFile(owner), JSON.stringify(notes, null, 2) + '\n');
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. LOCK
// ─────────────────────────────────────────────────────────────────────────────

// The lock folder beside board.json serializes the commands that read and then
// write the stored files, so two commands at once never read the same old file.
const LOCK = 'board.lock';
const LOCK_WAIT = 5000;
const nap = new Int32Array(new SharedArrayBuffer(4));

/**
 * Take the lock with mkdir, waiting at most five seconds for the holder to finish.
 *
 * @param {string} owner - Folder that owns the board
 * @returns {Function} Call it to release the lock
 */
function takeLock(owner) {
  const dir = path.join(owner, LOCK);
  const started = Date.now();
  for (;;) {
    try {
      fs.mkdirSync(dir);
      return () => {
        try {
          fs.rmdirSync(dir);
        } catch {
          // A lock folder that is already gone needs no release.
        }
      };
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
    }
    if (Date.now() - started >= LOCK_WAIT) {
      throw refusal(1, 'the board in ' + showText(owner, 'the owner folder') + ' is locked by another command; wait a moment and run ' + repair('<command>', owner) + ' again, or remove the lock folder when no command runs');
    }
    Atomics.wait(nap, 0, 0, 50);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. ASK RULES
// ─────────────────────────────────────────────────────────────────────────────

// A stored answer counts only when it holds one of the three answers as a text;
// a file that holds none is refused by name, never read as a guess.
function validAnswer(owner) {
  const answer = readAnswer(owner);
  if (!answer) return null;
  if (typeof answer.answer !== 'string' || !['live', 'local', 'none'].includes(answer.answer)) {
    throw refusal(1, 'board.json at ' + showText(answerFile(owner), 'the owner folder') + ' holds no valid answer; repair the file by hand or set one with ' + repair('set --answer local', owner));
  }
  return answer;
}

// The shared start of the ask rules: a stored answer or a starting flag decides.
function askStart(place, starting) {
  if (place && validAnswer(place.owner)) return { ask: false, reason: 'an answer is stored in board.json' };
  if (starting) return { ask: true, reason: 'the command was started with --starting ' + starting };
  return null;
}

/**
 * Without a stored answer the board is offered when the owner has a child phase
 * with a goal.md, or the packet or one of its child phases holds a loop.md.
 *
 * @param {Object} place - Owner folder, specs root, repository root and packet
 * @param {Object} [options] - Ask options
 * @param {string} [options.starting] - Name of the command that starts
 * @returns {{ask: boolean, reason: string}} The verdict
 */
function shouldAsk(place, options) {
  const starting = options && options.starting;
  const early = askStart(place, starting);
  if (early) return early;
  for (const child of childPhaseDirs(place.owner)) {
    if (fs.existsSync(path.join(child, 'goal.md'))) {
      return { ask: true, reason: 'a child phase of the owner holds a goal.md' };
    }
  }
  if (fs.existsSync(path.join(place.packet, 'loop.md'))) {
    return { ask: true, reason: 'the packet holds a loop.md' };
  }
  for (const child of childPhaseDirs(place.packet)) {
    if (fs.existsSync(path.join(child, 'loop.md'))) {
      return { ask: true, reason: 'a child phase of the packet holds a loop.md' };
    }
  }
  return { ask: false, reason: 'no loop.md and no goal.md in sight' };
}

/**
 * A command may ask before it creates the packet folder; the nearest folder that
 * exists then tells whether a board above already holds an answer.
 *
 * @param {string} packet - Packet folder that may not exist yet
 * @param {Object} [options] - Ask options
 * @param {string} [options.starting] - Name of the command that starts
 * @returns {{ask: boolean, reason: string}} The verdict
 */
function askBeforePacket(packet, options) {
  const starting = options && options.starting;
  let near = path.resolve(packet);
  const missing = [];
  while (!fs.existsSync(near)) {
    missing.push(path.basename(near));
    near = path.dirname(near);
  }
  const place = missing.includes('specs') ? null : findOwner(near);
  const early = askStart(place, starting);
  if (early) return early;
  return { ask: false, reason: 'the packet does not exist yet' };
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. INCLUDES AND IGNORE LINES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * An include folder must be a folder inside the repository and inside the specs
 * root of this board, symlinks resolved. One check serves set and the read of a
 * stored include; the code is 2 at set, 1 when a stored one is read again.
 *
 * @param {Object} place - Owner folder, specs root, repository root and packet
 * @param {string} abs - Absolute path of the folder
 * @param {number} code - Exit code of a refusal
 * @param {string} shown - Folder as the user wrote it
 * @returns {string} The real path
 */
function checkInclude(place, abs, code, shown) {
  const fail = (why) => {
    throw refusal(code, 'include ' + showText(shown, '<dir>') + ' ' + why + '; pass a folder inside ' + showText(place.specsRoot, 'the specs folder') + ' with ' + repair('set --answer local --include <dir>', place.packet));
  };
  let real;
  let stat;
  try {
    real = fs.realpathSync(abs);
    stat = fs.statSync(real);
  } catch {
    fail('does not exist');
  }
  if (!stat.isDirectory()) fail('is not a folder');
  if (!place.repoRoot) fail('needs a git repository');
  const rel = path.relative(fs.realpathSync(place.repoRoot), real);
  if (rel.startsWith('..') || path.isAbsolute(rel)) fail('lies outside the repository');
  const specsRel = path.relative(place.specsRoot, real);
  if (specsRel.startsWith('..') || path.isAbsolute(specsRel)) fail('lies outside the specs folder of this board');
  return real;
}

/**
 * The stored include folders, each checked again at every read of them.
 *
 * @param {Object} place - Owner folder, specs root, repository root and packet
 * @param {Object|null} answer - Stored answer
 * @returns {string[]} The include folders
 */
function checkedInclude(place, answer) {
  const list = answer && Array.isArray(answer.include) ? answer.include : [];
  return list.map((entry) => {
    checkInclude(place, path.resolve(place.repoRoot || place.owner, entry), 1, entry);
    return entry;
  });
}

/**
 * The ignore lines for the pages, their temporary files, the notes and the lock
 * stand once in the shared exclude file, which also works in a linked worktree.
 *
 * @param {Object} place - Owner folder, specs root, repository root and packet
 */
function addIgnoreLines(place) {
  if (!place.repoRoot) return;
  let exclude;
  try {
    exclude = cp.execFileSync('git', ['rev-parse', '--git-path', 'info/exclude'], {
      cwd: place.owner,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return;
  }
  const excludePath = path.isAbsolute(exclude) ? exclude : path.resolve(place.owner, exclude);
  const toPosix = (p) => p.split(path.sep).join('/');
  const ownerRel = toPosix(path.relative(place.repoRoot, place.owner));
  const lines = [
    '/' + ownerRel + '/board.html',
    '/' + ownerRel + '/board.html.tmp-*',
    '/' + ownerRel + '/board-live.html',
    '/' + ownerRel + '/board-live.html.tmp-*',
    '/' + ownerRel + '/board-notes.json',
    '/' + ownerRel + '/' + LOCK,
  ];
  let existing = '';
  try {
    existing = fs.readFileSync(excludePath, 'utf8');
  } catch {
    // The exclude file may not exist yet; it is created below.
  }
  const have = new Set(existing.split('\n').map((l) => l.trim()));
  const added = lines.filter((l) => !have.has(l));
  if (!added.length) return;
  const separator = existing && !existing.endsWith('\n') ? '\n' : '';
  fs.writeFileSync(excludePath, existing + separator + added.join('\n') + '\n');
}

// ─────────────────────────────────────────────────────────────────────────────
// 9. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  refusal,
  isRefusal,
  findOwner,
  readAnswer,
  writeAnswer,
  readNotes,
  writeNotes,
  shouldAsk,
  askBeforePacket,
  addIgnoreLines,
  emptyNotes,
  quote,
  showText,
  repair,
  checkInclude,
  checkedInclude,
  takeLock,
  LOCK,
  removeFile,
  writeTemp,
  renameTemp,
};
