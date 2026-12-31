// ───────────────────────────────────────────────────────────────────
// MODULE: Board Scan and Page Names
// ───────────────────────────────────────────────────────────────────
'use strict';

// The scan over the data and the finished pages, the page names, the link base,
// the git ignore check and the theme check.

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const cp = require('node:child_process');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// One rule is a name for the fault and a pattern. A fault names the place and the
// kind, never the text it found, so a secret is not repeated into a log. A home
// path counts after any punctuation and never inside a word or a longer path.
const RULES = [
  ['home folder', /(?<![\p{L}\p{N}._~-])\/(?:Users|home)\/[\p{L}\p{N}._-]+|(?<![\p{L}\p{N}._~-])\/root\/|(?<![\p{L}\p{N}._~-])[A-Za-z]:[\\/]+[Uu][Ss][Ee][Rr][Ss][\\/]+[\p{L}\p{N}._-]+/u],
  ['private address', /(?<![\d.])(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|127\.\d{1,3}\.\d{1,3}\.\d{1,3}|169\.254\.\d{1,3}\.\d{1,3})(?!\d)/],
  ['local address', /\blocalhost:\d+|\/\/localhost(?=[/:]|$)/i],
  ['private key', /-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----/],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/],
  ['GitLab token', /\bglpat-[A-Za-z0-9_-]{20,}/],
  ['OpenAI key', /\bsk-(?:proj-)?[A-Za-z0-9]{20,}/],
  ['Anthropic key', /\bsk-ant-[A-Za-z0-9-]{10,}/],
  ['AWS key', /\b(?:AKIA|ASIA|ABIA|ACCA)[A-Z0-9]{16}\b/],
  ['Slack token', /\bxox[baprs]-[A-Za-z0-9-]{10,}/],
  ['Google key', /\bAIza[A-Za-z0-9_-]{35}\b/],
  ['npm token', /\bnpm_[A-Za-z0-9]{30,}/],
  ['JWT', /\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}/],
  ['credentials in an address', /[a-z][a-z0-9+.-]*:\/\/[^\s/:@]*:[^\s@]+@/i],
  ['secret assignment', /(?<![A-Za-z0-9_])(?:[A-Za-z0-9]+[-_])*(?:token|secret|password|passwd|api[-_ ]?key|access[-_ ]?key)(?:[-_][A-Za-z0-9]+)*["']?\s*[:=]\s*["']?[^\s"']{6,}/i],
  ['credential in a header', /\bauthorization["']?\s*[:=]\s*["']?(?:bearer|basic)\s+[^\s"']{6,}/i],
];
// Mail addresses need the match itself, because a git remote is not one.
const MAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

// ─────────────────────────────────────────────────────────────────────────────
// 3. SCAN
// ─────────────────────────────────────────────────────────────────────────────

// A git remote such as git@host:path is not a mail address: the path must follow
// the colon directly, so a colon that starts a sentence does not hide a mail address.
function isRemote(text, m) {
  const at = m[0].indexOf('@');
  if (m[0].slice(0, at).toLowerCase() !== 'git') return false;
  const rest = text.slice(m.index + m[0].length);
  return /^:\S/.test(rest);
}

// A candidate IPv6 token: hex groups and colons, at least two colons. Times, ratios
// and MAC addresses look like this too, so every candidate is parsed before it counts.
const IPV6 = /(?<![\w:])\[?(?:[0-9a-f]{0,4}:){2,}[0-9a-f]{0,4}\]?(?![\w])/gi;

// Expand an IPv6 token to its eight hextets, or null when it is not a valid address.
function hextets(token) {
  const text = token.replace(/^\[/, '').replace(/\]$/, '');
  if (!/^[0-9a-f:]+$/i.test(text)) return null;
  const halves = text.split('::');
  if (halves.length > 2) return null;
  const head = halves[0] === '' ? [] : halves[0].split(':');
  const tail = halves.length < 2 || halves[1] === '' ? [] : halves[1].split(':');
  if (halves.length === 1 && head.length !== 8) return null;
  const fill = 8 - head.length - tail.length;
  if (fill < 0 || (halves.length === 2 && fill < 1)) return null;
  const all = head.concat(new Array(fill).fill('0'), tail);
  if (all.length !== 8) return null;
  const out = [];
  for (const h of all) {
    if (!/^[0-9a-f]{1,4}$/i.test(h)) return null;
    out.push(parseInt(h, 16));
  }
  return out;
}

// The IPv4 address inside an IPv6 address, for the embeddings that carry one:
// mapped (::ffff:x.x.x.x), compatible (::x.x.x.x), NAT64 (64:ff9b::x.x.x.x) and
// 6to4 (2002:x.x.x.x::). Null when the address holds none.
function embeddedV4(h) {
  let hi = -1;
  let lo = -1;
  if (h.slice(0, 5).every((x) => x === 0) && h[5] === 0xffff) {
    hi = h[6];
    lo = h[7];
  } else if (h.slice(0, 6).every((x) => x === 0)) {
    hi = h[6];
    lo = h[7];
  } else if (h[0] === 0x64 && h[1] === 0xff9b && h[2] === 0 && h[3] === 0 && h[4] === 0) {
    hi = h[6];
    lo = h[7];
  } else if (h[0] === 0x2002) {
    hi = h[1];
    lo = h[2];
  } else {
    return null;
  }
  return [hi >> 8, hi & 0xff, lo >> 8, lo & 0xff];
}

// Whether an IPv4 address stands in the ranges the scan refuses, the same ranges
// as the private address rule reads in its dotted form.
function privateV4(o) {
  const a = o[0];
  const b = o[1];
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a === 127 || (a === 169 && b === 254);
}

// The kind of private or local IPv6 address in the text, or null: the loopback,
// the unique local range, the link local range, and an IPv4 address inside IPv6,
// which counts as the IPv4 address it carries.
function ipv6Kind(text) {
  IPV6.lastIndex = 0;
  let m;
  while ((m = IPV6.exec(text))) {
    const h = hextets(m[0]);
    if (!h) continue;
    if (h.slice(0, 7).every((x) => x === 0) && h[7] === 1) return 'local address';
    if ((h[0] & 0xfe00) === 0xfc00) return 'private address';
    if ((h[0] & 0xffc0) === 0xfe80) return 'local address';
    const v4 = embeddedV4(h);
    if (v4 && privateV4(v4)) return 'private address';
  }
  return null;
}

/**
 * The kinds of fault in one string, each kind once.
 *
 * @param {string} text - Text to scan
 * @returns {string[]} The kinds of fault
 */
function kindsIn(text) {
  const kinds = [];
  for (const [kind, re] of RULES) if (re.test(text)) kinds.push(kind);
  const v6 = ipv6Kind(text);
  if (v6) kinds.push(v6);
  MAIL.lastIndex = 0;
  let m;
  while ((m = MAIL.exec(text))) {
    if (!isRemote(text, m)) {
      kinds.push('mail address');
      break;
    }
  }
  return kinds;
}

/**
 * A place as a message names it: the text itself when it passes the scan, else its
 * position, because a message never repeats text that itself fails the scan.
 *
 * @param {string} text - Text that names the place
 * @param {string|number} position - Stand-in for a text that fails the scan
 * @returns {string} The name to show
 */
function showPlace(text, position) {
  const s = String(text == null ? '' : text);
  return s && kindsIn(s).length === 0 ? s : String(position);
}

/**
 * The scan walks every string of the data. The place is named by the id of an item
 * or by the position of the entry, never by a title or another free text.
 *
 * @param {Object} data - Board data
 * @param {Object} place - Place of the board, passed by the caller and not read here
 * @returns {string[]} The faults, each once
 */
function scan(data, place) {
  const faults = [];
  const seen = new Set();
  const look = (text, where) => {
    if (typeof text !== 'string' || !text) return;
    for (const kind of kindsIn(text)) {
      const fault = where + ': ' + kind;
      if (!seen.has(fault)) {
        seen.add(fault);
        faults.push(fault);
      }
    }
  };
  if (!data || typeof data !== 'object') return faults;
  for (const field of ['title', 'purpose', 'now', 'at', 'kind', 'base']) look(data[field], field);
  const groups = Array.isArray(data.groups) ? data.groups : [];
  groups.forEach((group, gi) => {
    if (!group || typeof group !== 'object') return;
    const gname = 'group ' + showPlace(group.id, gi + 1);
    for (const field of ['id', 'title', 'path']) look(group[field], gname + ' ' + field);
    const items = Array.isArray(group.items) ? group.items : [];
    items.forEach((item, ii) => {
      if (!item || typeof item !== 'object') return;
      const iname = 'item ' + showPlace(item.id, ii + 1);
      for (const field of ['id', 'title', 'state', 'flag', 'note', 'proof', 'at', 'path']) look(item[field], iname + ' ' + field);
    });
  });
  const parts = [
    ['other', data.other, ['title', 'kind', 'state', 'note', 'evidence', 'at']],
    ['question', data.need, ['title', 'group', 'detail', 'advice']],
    ['decision', data.made, ['group', 'title', 'detail', 'at']],
    ['finding', data.found, ['title', 'detail']],
  ];
  for (const [word, list, fields] of parts) {
    const rows = Array.isArray(list) ? list : [];
    rows.forEach((entry, i) => {
      if (!entry || typeof entry !== 'object') return;
      const ename = word + ' ' + (i + 1);
      for (const field of fields) look(entry[field], ename + ' ' + field);
    });
  }
  return faults;
}

/**
 * The same rules over a finished page. The page itself holds none of them,
 * so a hit names the page.
 *
 * @param {string} html - Finished page
 * @param {string} name - Name of the page
 * @returns {string[]} The faults
 */
function scanPage(html, name) {
  if (typeof html !== 'string' || !html) return [];
  return kindsIn(html).map((kind) => 'page ' + name + ': ' + kind);
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. PAGE NAMES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The packet path below the specs folder, with / between folders. It marks the
 * pages of the board in their head and builds their file names.
 *
 * @param {Object} place - Owner folder, specs root, repository root and packet
 * @returns {string} The key of the board
 */
function boardKey(place) {
  const rel = path.relative(place.specsRoot, place.owner || place.packet).split(path.sep).join('/');
  return rel || path.basename(place.specsRoot);
}

/**
 * The page files of one board, in the root of the specs folder. A folder name that
 * itself holds -- or starts or ends with - adds a short hash of the real path, so no
 * two packets ever share a name; a last folder of eight hex characters adds it too,
 * because it could collide with such a hash.
 *
 * @param {Object} place - Owner folder, specs root, repository root and packet
 * @returns {Object<string, string>} The file of each view
 */
function pageNames(place) {
  if (!place || !place.specsRoot) throw new Error('pageNames needs the place of the owner');
  const root = place.specsRoot;
  const owner = place.owner || place.packet;
  const folders = boardKey(place).split('/');
  let name = folders.join('--');
  const last = folders[folders.length - 1];
  if (folders.some((f) => f.includes('--') || f.startsWith('-') || f.endsWith('-')) || /^[0-9a-f]{8}$/i.test(last)) {
    let real = owner;
    try {
      real = fs.realpathSync(owner);
    } catch {
      // The folder is gone; the resolved path still separates the names.
    }
    name += '--' + crypto.createHash('sha256').update(real).digest('hex').slice(0, 8);
  }
  const file = (tab) => path.join(root, 'board--' + name + '--' + tab + '.html');
  return { overview: file('overview'), roadmap: file('roadmap'), kanban: file('kanban'), decisions: file('decisions'), live: file('live') };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. GIT
// ─────────────────────────────────────────────────────────────────────────────

// Turn a remote address into the https base of the branch. SSH addresses become
// https and credentials are dropped. A local path has no https address.
function httpsBase(url, branch) {
  const enc = String(branch || '').split('/').map(encodeURIComponent).join('/');
  if (!enc) return null;
  let host = '';
  let rel = '';
  let m = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/\s]*@)?([^/\s]+)\/(.*)$/i.exec(url);
  if (m) {
    host = m[1];
    rel = m[2];
  } else {
    m = /^(?:[^@\s]*@)?([^:\s]+):(.*)$/.exec(url);
    if (!m) return null;
    host = m[1];
    rel = m[2];
  }
  rel = rel.replace(/\.git\/?$/, '').replace(/^\/+|\/+$/g, '');
  // A host without a dot is a local path or a single word, not an address.
  if (!/^[a-z0-9.-]+(?::\d+)?$/i.test(host) || !host.split(':')[0].includes('.') || !rel) return null;
  const style = /gitlab/i.test(host) ? '/-/tree/' : /bitbucket/i.test(host) ? '/src/' : '/tree/';
  return 'https://' + host + '/' + rel + style + enc + '/';
}

/**
 * The https base of the live page and whether folders stand on the pushed branch.
 * Only the local records of git are read, never the network. The remote branch is
 * the upstream of the present branch, else origin/<branch>. One rev-parse answers
 * the branch and its upstream together; one cat-file --batch-check answers many
 * folders at once, with their names on stdin.
 *
 * @param {Object} place - Owner folder, specs root, repository root and packet
 * @returns {{base: string|null, isPushed: Function, pushed: Function}} The base and the two lookups
 */
function linkBase(place) {
  const root = place && place.repoRoot;
  if (!root) return { base: null, isPushed: () => false, pushed: () => new Set() };
  const git = (args, input) => cp.spawnSync('git', args, { cwd: root, encoding: 'utf8', input });
  const lines = String((git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', 'HEAD', '@{upstream}']) || {}).stdout || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const head = lines[0] || '';
  const branch = head === 'HEAD' ? '' : head;
  let ref = lines[1] || '';
  let remote = 'origin';
  let name = branch;
  if (ref) {
    const slash = ref.indexOf('/');
    remote = slash < 0 ? ref : ref.slice(0, slash);
    name = slash < 0 ? '' : ref.slice(slash + 1);
  } else if (branch) {
    ref = 'origin/' + branch;
  }
  const url = String((git(['remote', 'get-url', remote]) || {}).stdout || '').trim();
  const base = url ? httpsBase(url, name) : null;
  // The folders that stand on the pushed branch, as a set of the names given.
  const pushed = (paths) => {
    const list = (Array.isArray(paths) ? paths : []).filter((p) => typeof p === 'string' && p && !p.startsWith('/') && !p.includes('..'));
    const found = new Set();
    if (!ref || !list.length) return found;
    const r = git(['cat-file', '--batch-check'], list.map((p) => ref + ':' + p).join('\n') + '\n');
    if (r.error || r.status !== 0) return found;
    String(r.stdout || '').split('\n').forEach((line, i) => {
      if (line && !line.endsWith(' missing') && i < list.length) found.add(list[i]);
    });
    return found;
  };
  // One folder asked on its own, for a caller that asks one at a time.
  const isPushed = (p) => pushed([p]).has(p);
  return { base, isPushed, pushed };
}

/**
 * The files git would track among the given ones: everything check-ignore does
 * not list. Outside a repository there is nothing to check; a failed answer
 * refuses every file, because nothing is skipped silently.
 *
 * @param {Object} place - Owner folder, specs root, repository root and packet
 * @param {string[]} files - Files to ask about
 * @returns {string[]} The files git would track
 */
function ignoredByGit(place, files) {
  const root = place && place.repoRoot;
  const list = (Array.isArray(files) ? files : []).filter((f) => typeof f === 'string' && f);
  if (!root || !list.length) return [];
  const inside = [];
  const outside = [];
  for (const f of list) {
    const rel = path.relative(root, f);
    if (rel.startsWith('..') || path.isAbsolute(rel)) outside.push(f);
    else inside.push({ abs: f, rel: rel.split(path.sep).join('/') });
  }
  const ignored = new Set();
  if (inside.length) {
    // -z with --stdin keeps the paths raw: git never quotes a non-ASCII name for display.
    const r = cp.spawnSync('git', ['check-ignore', '-z', '--stdin'], {
      cwd: root,
      encoding: 'utf8',
      input: inside.map((x) => x.rel).join('\0') + '\0',
    });
    if (r.error || (r.status !== 0 && r.status !== 1)) return list.slice();
    for (const line of String(r.stdout || '').split('\0')) if (line) ignored.add(line);
  }
  return outside.concat(inside.filter((x) => !ignored.has(x.rel)).map((x) => x.abs));
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. THEME
// ─────────────────────────────────────────────────────────────────────────────

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

// A plain colour: #rgb, #rrggbb, #rrggbbaa, or light-dark() of two of these.
function plainColour(value) {
  if (HEX.test(value)) return true;
  const m = /^light-dark\(\s*([^,()]+?)\s*,\s*([^,()]+?)\s*\)$/.exec(value);
  return !!m && HEX.test(m[1]) && HEX.test(m[2]);
}

/**
 * The faults of a stored theme: every key must be a token that exists, and every
 * value a plain colour, so a theme cannot break out of the style block. A key that
 * itself fails the scan is named by its position, never repeated.
 *
 * @param {Object} theme - Stored theme
 * @param {string[]} tokenNames - Tokens that exist
 * @returns {string[]} The faults
 */
function checkTheme(theme, tokenNames) {
  const faults = [];
  if (!theme || typeof theme !== 'object') return faults;
  const known = new Set(Array.isArray(tokenNames) ? tokenNames : []);
  let position = 0;
  for (const [key, value] of Object.entries(theme)) {
    position += 1;
    const name = showPlace(key, 'key ' + position);
    if (!known.has(key)) {
      faults.push('theme ' + name + ': no such token in assets/system/tokens');
      continue;
    }
    if (typeof value !== 'string' || !plainColour(value.trim())) faults.push('theme ' + name + ': not a plain colour');
  }
  return faults;
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = { scan, scanPage, pageNames, boardKey, linkBase, ignoredByGit, checkTheme, showPlace, kindsIn };
