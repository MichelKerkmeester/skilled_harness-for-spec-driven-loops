// ───────────────────────────────────────────────────────────────────
// MODULE: Parallel Task Overlap
// ───────────────────────────────────────────────────────────────────

// Finds the files that two or more parallel tasks of one tasks.md say they
// will touch, so a fan-out can run those tasks one after another instead of
// handing one file to two agents at once. Both exported functions are pure:
// they read no file, spawn no process and never resolve a claim on disk. Only
// the command at the bottom reads the one tasks.md it is given.

// ─────────────────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const USAGE = 'usage: parallel-task-overlap <tasks.md>';
const TASK_ROW_PATTERN = /^\s*[-*]\s+\[[ xXB]\]\s+(T\d+)\b(.*)$/;
const LEADING_TAGS_PATTERN = /^(?:\s*\[[^\]]*\])*/;
const ANNOTATION_PATTERN = /<!--([\s\S]*?)-->/g;
const TOUCHED_FILES_KEY = /touched-files\s*:\s*/;
const GLOB_CHARS = /[*?[{]/;

const SEVERITY_BY_KIND = Object.freeze({
  identical: 'high',
  'glob-covers-path': 'medium',
  'glob-nesting': 'low',
});
const SEVERITY_RANK = Object.freeze({ high: 3, medium: 2, low: 1 });

// ─────────────────────────────────────────────────────────────────────────────
// 2. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function compareCodeUnits(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

// Task ids sort by their number, so T9 comes before T10.
function compareTaskIds(a, b) {
  const delta = Number(a.slice(1)) - Number(b.slice(1));
  return delta !== 0 ? delta : compareCodeUnits(a, b);
}

function normalizeClaim(claim) {
  let value = claim.trim().replace(/\\/g, '/').replace(/\/{2,}/g, '/');
  while (value.startsWith('./')) value = value.slice(2);
  return value;
}

function isGlob(claim) {
  return GLOB_CHARS.test(claim);
}

/**
 * The directory part of a glob before its first wildcard, ending in a slash,
 * or the empty string when the wildcard sits in the first segment.
 */
function literalPrefix(glob) {
  const head = glob.slice(0, glob.search(GLOB_CHARS));
  return head.slice(0, head.lastIndexOf('/') + 1);
}

function escapeRegExp(text) {
  return text.replace(/[.+^$()|\\/]/g, '\\$&');
}

/**
 * Turns a glob into an anchored regular expression. `**` crosses folders,
 * `*` and `?` stay inside one segment, `{a,b}` picks one alternative and a
 * `[...]` class passes through. Anything else matches itself.
 */
function globToRegExp(glob) {
  let source = '';
  let braceDepth = 0;
  for (let index = 0; index < glob.length; index += 1) {
    const char = glob[index];
    if (char === '*') {
      if (glob[index + 1] === '*') {
        const slashFollows = glob[index + 2] === '/';
        source += slashFollows ? '(?:.*/)?' : '.*';
        index += slashFollows ? 2 : 1;
      } else {
        source += '[^/]*';
      }
    } else if (char === '?') {
      source += '[^/]';
    } else if (char === '[') {
      const close = glob.indexOf(']', index + 1);
      if (close === -1) {
        source += '\\[';
      } else {
        source += `[${glob.slice(index + 1, close).replace(/^!/, '^').replace(/\\/g, '\\\\')}]`;
        index = close;
      }
    } else if (char === '{') {
      braceDepth += 1;
      source += '(?:';
    } else if (char === '}' && braceDepth > 0) {
      braceDepth -= 1;
      source += ')';
    } else if (char === ',' && braceDepth > 0) {
      source += '|';
    } else {
      source += escapeRegExp(char);
    }
  }
  if (braceDepth > 0) return null;
  try {
    return new RegExp(`^${source}$`);
  } catch {
    return null;
  }
}

/**
 * Reads the JSON array that follows `touched-files:` in an annotation. The
 * scan honours quotes, so a `]` inside a quoted glob does not end the list.
 * Returns the claims, or null when the list is not a JSON array of strings.
 */
function readTouchedFiles(annotation) {
  const key = TOUCHED_FILES_KEY.exec(annotation);
  if (!key) return null;
  const start = key.index + key[0].length;
  if (annotation[start] !== '[') return null;
  let inString = false;
  let end = -1;
  for (let index = start + 1; index < annotation.length; index += 1) {
    const char = annotation[index];
    if (inString) {
      if (char === '\\') index += 1;
      else if (char === '"') inString = false;
    } else if (char === '"') {
      inString = true;
    } else if (char === ']') {
      end = index;
      break;
    }
  }
  if (end === -1) return null;
  const body = annotation.slice(start, end + 1);
  let list;
  try {
    list = JSON.parse(body);
  } catch {
    list = readUnquotedList(body.slice(1, -1));
  }
  if (!Array.isArray(list) || list.some((item) => typeof item !== 'string' || item.trim() === '')) {
    return null;
  }
  return list;
}

/**
 * Reads a bracket body written without JSON quotes, such as `a.ts, b.ts`. The
 * plan workflow never required quoting, so lists like this exist on disk.
 * Commas inside braces belong to a glob, so `src/{a,b}.ts` stays one claim, and
 * commas inside double quotes belong to their item, so a mixed list such as
 * `"docs/a,b.md", docs/c.md` keeps its quoted name whole. A body holding `[`
 * is refused: the bracket scan ends at the first unquoted `]`, so a character
 * class like `src/[a-z].ts` arrives cut short, and a truncated claim would
 * overlap the wrong files.
 * Returns the items, or null when a brace or quote is left open, the body
 * holds a bracket, or an item is empty.
 */
function readUnquotedList(inner) {
  if (inner.trim() === '') return [];
  if (inner.includes('[')) return null;
  const items = [];
  let depth = 0;
  let inString = false;
  let current = '';
  for (const char of inner) {
    if (char === '"') inString = !inString;
    else if (!inString && char === '{') depth += 1;
    else if (!inString && char === '}') depth -= 1;
    if (depth < 0) return null;
    if (char === ',' && depth === 0 && !inString) {
      items.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  if (depth !== 0 || inString) return null;
  items.push(current);
  const claims = items.map((item) => item.trim().replace(/^(['"])(.*)\1$/, '$2'));
  return claims.some((claim) => claim === '') ? null : claims;
}

// A row may carry other comments too, so every comment on the line is checked
// and the first one that names touched-files wins.
function annotationOf(line) {
  for (const match of line.matchAll(ANNOTATION_PATTERN)) {
    if (TOUCHED_FILES_KEY.test(match[1])) return match[1];
  }
  return null;
}

function isStandaloneAnnotation(line) {
  const trimmed = line.trim();
  return trimmed.startsWith('<!--') && trimmed.endsWith('-->') && annotationOf(trimmed) !== null;
}

/**
 * Compares one claim of each task and names the path they share, or returns
 * null when the two claims cannot touch one file.
 */
function matchClaims(left, right) {
  if (left.text === right.text) {
    return { path: left.text, kind: 'identical' };
  }
  if (left.glob && !right.glob) {
    return left.regExp && left.regExp.test(right.text) ? { path: right.text, kind: 'glob-covers-path' } : null;
  }
  if (!left.glob && right.glob) {
    return right.regExp && right.regExp.test(left.text) ? { path: left.text, kind: 'glob-covers-path' } : null;
  }
  if (left.glob && right.glob) {
    const [outer, inner] = left.prefix.length <= right.prefix.length ? [left, right] : [right, left];
    if (!inner.prefix.startsWith(outer.prefix)) return null;
    const broader = outer.prefix.length === inner.prefix.length
      ? [left.text, right.text].sort(compareCodeUnits)[0]
      : outer.text;
    return { path: broader, kind: 'glob-nesting' };
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Reads the `[P]` task rows of a tasks.md and the files each one claims. A
 * row's claims come from the `touched-files` list of an HTML comment on the
 * row itself or on the line just above it.
 *
 * @param {string} text - The tasks.md content.
 * @returns {{ tasks: Array<{ id: string, touchedFiles: string[] }>, unchecked: string[] }}
 *   `tasks` holds every `[P]` row whose list could be read, in file order.
 *   `unchecked` names, sorted by id, every `[P]` row with no list or a list
 *   that is not a JSON array of non-empty strings.
 */
export function parseParallelTasks(text) {
  const lines = String(text ?? '').split(/\r?\n/);
  const tasks = [];
  const unchecked = new Set();
  lines.forEach((line, index) => {
    const row = TASK_ROW_PATTERN.exec(line);
    if (!row) return;
    const [, id, rest] = row;
    if (!/\[P\]/.test(LEADING_TAGS_PATTERN.exec(rest)[0])) return;
    const previous = index > 0 ? lines[index - 1] : '';
    const annotation = annotationOf(line)
      ?? (isStandaloneAnnotation(previous) ? annotationOf(previous) : null);
    const claims = annotation === null ? null : readTouchedFiles(annotation);
    if (claims === null) {
      unchecked.add(id);
      return;
    }
    tasks.push({ id, touchedFiles: claims });
  });
  return { tasks, unchecked: [...unchecked].sort(compareTaskIds) };
}

/**
 * Groups the paths that two or more tasks claim. An identical claim is
 * `high`, a glob that covers another task's literal path is `medium` and two
 * globs whose literal prefixes nest are `low`. The severity ranks attention
 * only: every task a group names has to run on its own.
 *
 * @param {Array<{ id: string, touchedFiles: string[] }>} tasks - Rows from parseParallelTasks.
 * @returns {Array<{ path: string, tasks: string[], severity: string, kinds: string[] }>}
 *   One group per shared path, sorted by path, with task ids sorted ascending.
 */
export function findOverlapGroups(tasks) {
  const prepared = (tasks ?? []).map((task) => ({
    id: task.id,
    claims: [...new Set((task.touchedFiles ?? []).map(normalizeClaim).filter(Boolean))].map((text) => {
      const glob = isGlob(text);
      return { text, glob, prefix: glob ? literalPrefix(text) : text, regExp: glob ? globToRegExp(text) : null };
    }),
  }));
  const groups = new Map();
  for (let leftIndex = 0; leftIndex < prepared.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < prepared.length; rightIndex += 1) {
      const left = prepared[leftIndex];
      const right = prepared[rightIndex];
      if (left.id === right.id) continue;
      for (const leftClaim of left.claims) {
        for (const rightClaim of right.claims) {
          const match = matchClaims(leftClaim, rightClaim);
          if (!match) continue;
          const group = groups.get(match.path) ?? { ids: new Set(), kinds: new Set() };
          group.ids.add(left.id);
          group.ids.add(right.id);
          group.kinds.add(match.kind);
          groups.set(match.path, group);
        }
      }
    }
  }
  return [...groups.entries()]
    .sort(([a], [b]) => compareCodeUnits(a, b))
    .map(([path, group]) => {
      const kinds = [...group.kinds].sort(compareCodeUnits);
      const severity = kinds
        .map((kind) => SEVERITY_BY_KIND[kind])
        .sort((a, b) => SEVERITY_RANK[b] - SEVERITY_RANK[a])[0];
      return { path, tasks: [...group.ids].sort(compareTaskIds), severity, kinds };
    });
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. COMMAND
// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);
  if (args.length !== 1 || args[0] === '') {
    console.error(USAGE);
    return 2;
  }
  const { readFileSync } = await import('node:fs');
  let text;
  try {
    text = readFileSync(args[0], 'utf8');
  } catch {
    console.error(USAGE);
    return 2;
  }
  const { tasks, unchecked } = parseParallelTasks(text);
  process.stdout.write(`${JSON.stringify({ groups: findOverlapGroups(tasks), unchecked })}\n`);
  return 0;
}

if (import.meta.main) {
  process.exitCode = await main();
}
