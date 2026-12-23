// ───────────────────────────────────────────────────────────────
// MODULE: Refused Skill Mentions
// ───────────────────────────────────────────────────────────────

// A prompt that says "skip the deep review" names the review as plainly as one
// that asks for it, so every lane scored the skill the reader had just turned
// down. The refused words are blanked once, before any lane reads the prompt,
// because a rule inside one lane leaves the others lifting the same skill.
//
// Only a plain shape is read: a refusal that stands alone, or one with nothing but
// plain orders such as "fix" or "commit" beside it. The rule names what may surround
// a refusal, because the ways to govern one or take it back have no end and a list of
// them always misses some. When in doubt the prompt passes unchanged: a missed refusal
// costs one unneeded suggestion, while a lost request costs the right skill. The Python
// fallback mirrors every list and pattern, and the parity tests compare the copies.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

import type { AdvisorProjection } from './types.js';

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

// Python's `$` also matches before a final newline, so both copies spell the end out.
const TEXT_END = '(?![\\s\\S])';
const DETERMINER = '(?:(?:an?|the)\\s+)?';
// "Create", "write" and "open" are left out, because "don't create a new one, update
// the old one" refuses a thing and still wants the skill.
const USE_VERB = '(?:run|start|use|invoke|do)';
const ORDER = '(?:fix|commit|write|draft|answer|update|bump|push|edit|leave|explain|create|open)';
const LEAD_IN = '\\s*(?:(?:please|but|just|-|\\d+[.)])\\s+)*';
// A remark that explains the refusal or asks for the answer itself. Any other remark,
// such as "I am still pushing" or "a lighter one will do", may only delay the skill.
const REMARK = "(?:i(?:'m)? (?:only|just)|i configured|an? \\w+ (?:summary|answer)|tell me what you (?:already )?know)";
const CONDITION = 'if|when|unless|until';
const TAIL = '(?:\\s+(?:here|for now|at all|please|(?:for|on) this(?: branch| change| one)?)\\b)*';

// Markup and every blank but the line break read as a space. The two languages do
// not agree on which characters `\s` matches, so the set is spelled out.
export const READ_AS_SPACE = '[`*\\t\\v\\f\\r\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000\\ufeff]';

// The names readers give a skill that its id does not spell. A mode of a wider
// skill, such as the code review, is left out: refusing it says nothing about the
// other work of that skill, which the rest of the prompt may well ask for.
export const SPOKEN_SKILL_NAMES: readonly string[] = [
  'deep review', 'deep research', 'skill advisor', 'create command', 'doctor setup',
];
// "The deep review command" is still the deep review, while "deep review findings"
// and "deep review defaults" are other things.
export const SURFACE_NOUNS: readonly string[] = ['command', 'skill', 'workflow', 'run'];

// The wordings that refuse a skill, up to the name. Group 1 marks the verbs that
// refuse by themselves. "Without", "instead of" and "no" are left out, because "never
// merge without a deep review" and "no deep review has run yet" ask for the skill.
export const REFUSAL_PHRASE = "(?<![\\w'-])(?:(skip|avoid|hold off on)\\s+(?:running\\s+)?"
  + `|(?:do not|don'?t|never)\\s+(?:${USE_VERB}|(?:want|need)(?:\\s+to\\s+${USE_VERB})?|bother with)\\s+`
  + `|(?:no need (?:for|to\\s+${USE_VERB})|not asking for)\\s+)${DETERMINER}`;

// A sentence ends at its mark and never at a line break, which may only wrap it. The
// digit keeps "2. skip the deep review" in the sentence of its list.
export const SENTENCE_BREAK = '(?<!\\d)[.!?]\\s';
export const CLAUSE_BREAK = '(?<!\\d)[.!;,]\\s|[\\n(]|\\s-\\s|\\sand\\s';
// Every clause after the refusal, to the end of the prompt, is a plain order or such
// a remark. "Sorry" and "later today we do it" open no order, so no list names them.
export const PLAIN_CLAUSE = `^${LEAD_IN}(?:${TEXT_END}|(?:${ORDER}|${REMARK})\\b)`;
// Every clause before it in the sentence is a short order. A longer one may govern the
// refusal: "fix the job so authors stop pushing and skip the deep review".
export const SHORT_ORDER = `^${LEAD_IN}(?:${TEXT_END}|${ORDER}(?:\\s+[^\\s:"]+){0,3}\\s*${TEXT_END})`;
export const REFUSAL_OPENS = `^${LEAD_IN}(?:(?:could you|let'?s|i|we|there'?s|there is|i'?m)\\s+)?${TEXT_END}`;

// The clause ends at the name or at a tail, group 1, which is refused with the name:
// left in place, the words "for this change" would score a skill of their own. Group 2
// marks an "and", because "do not run the deep review and commit" may refuse only the
// two together.
export const REFUSAL_ENDS = `(${TAIL})\\s*(?:${TEXT_END}|[.!;,)\\n]|(and\\s))`;
export const REFUSED_LIST_JOIN = `\\s+n?or\\s+${DETERMINER}`;
// An order beside it can still want the skill when it points back to it, waits for its
// start, hands it over, puts something before it, names it again, asks about it or
// holds a condition.
export const REFUSAL_TAKEN_BACK = '\\?|\\b(?:it|its|ones?|that|run|start|go|hand|first|before'
  + `|review|research|doctor|advisor|skill|how|why|${CONDITION})\\b`;

const SURFACES = new Set(SURFACE_NOUNS);
const SPACES = new RegExp(READ_AS_SPACE, 'g');
const REFUSAL = new RegExp(REFUSAL_PHRASE, 'g');
const BREAK = new RegExp(SENTENCE_BREAK);
const CLAUSES = new RegExp(CLAUSE_BREAK);
const PLAIN = new RegExp(PLAIN_CLAUSE);
const SHORT = new RegExp(SHORT_ORDER);
const OPENS = new RegExp(REFUSAL_OPENS);
const ENDS = new RegExp(REFUSAL_ENDS, 'y');
const LIST_JOIN = new RegExp(REFUSED_LIST_JOIN, 'y');
const TAKEN_BACK = new RegExp(REFUSAL_TAKEN_BACK);
const NAME_WORD = /[a-z0-9_][\w'-]*/y;
const NAME_SPACE = /\s+/y;
const NAME_MAX_WORDS = 5;
// A refusal this far into its sentence is not plain. The bound also keeps a long
// prompt that repeats a refusal linear in its length.
const SENTENCE_WINDOW = 200;

// ───────────────────────────────────────────────────────────────────
// 3. HELPERS
// ───────────────────────────────────────────────────────────────────

// Readers write "spec kit", "spec-kit" and "speckit" for the same name.
function compact(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

// The names are a property of the projection, which one process scores many
// prompts against.
const namesByProjection = new WeakMap<AdvisorProjection, ReadonlySet<string>>();

function refusableNames(projection: AdvisorProjection): ReadonlySet<string> {
  const known = namesByProjection.get(projection);
  if (known) return known;
  const names = new Set(SPOKEN_SKILL_NAMES.map(compact));
  for (const skill of projection.skills) {
    // A command id carries a colon or the `command-` prefix and is no skill.
    if (skill.kind !== 'skill' || /:|^command-/.test(skill.id)) continue;
    names.add(compact(skill.id));
    // "The spec kit" is system-spec-kit. A lone last word such as `tooling` is
    // ordinary, so the shorter name needs two parts.
    names.add(compact(skill.id.replace(/^(?:system|mcp)-(?=[^-]+-)/, '')));
  }
  namesByProjection.set(projection, names);
  return names;
}

function endOf(pattern: RegExp, text: string, at: number): number {
  pattern.lastIndex = at;
  return pattern.test(text) ? pattern.lastIndex : -1;
}

/** Return whether the sentence before a refusal leaves it plain. */
function opensPlainly(text: string, start: number): boolean {
  const before = text.slice(Math.max(0, start - SENTENCE_WINDOW), start);
  const sentence = before.split(BREAK).at(-1) ?? '';
  if (sentence.length >= SENTENCE_WINDOW || TAKEN_BACK.test(sentence)) return false;
  const clauses = sentence.split(CLAUSES);
  return OPENS.test(clauses.pop() ?? '') && clauses.every((clause) => SHORT.test(clause));
}

/** Return whether nothing after a refusal may still want the skill. */
function endsPlainly(following: string): boolean {
  return !TAKEN_BACK.test(following) && following.split(CLAUSES).every((clause) => PLAIN.test(clause));
}

/** Return where the refused words and their clause end when the clause ends with them, else null. */
function refusedNameEnd(
  text: string, at: number, refusesByVerb: boolean, names: ReadonlySet<string>,
): { readonly refused: number; readonly clause: number } | null {
  let words: string[] = [];
  let position = at;
  while (position !== -1 && words.length < NAME_MAX_WORDS) {
    const end = endOf(NAME_WORD, text, position);
    if (end === -1) return null;
    words.push(text.slice(position, end));
    position = endOf(NAME_SPACE, text, end);
    const spoken = SURFACES.has(words[words.length - 1]) ? words.slice(0, -1) : words;
    if (!names.has(compact(words.join(''))) && !names.has(compact(spoken.join('')))) continue;
    ENDS.lastIndex = end;
    const ending = ENDS.exec(text);
    if (ending && (refusesByVerb || ending[2] === undefined)) {
      return { refused: end + ending[1].length, clause: ENDS.lastIndex };
    }
    const next = endOf(LIST_JOIN, text, end);
    if (next === -1) continue;
    words = [];
    position = next;
  }
  return null;
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/**
 * Blank every phrase that plainly refuses a skill, so no lane scores the skill it names.
 *
 * A typed slash command is left in place: the command guards withhold that command,
 * and refusing one command does not refuse the skill that serves it.
 */
export function maskRefusedMentions(prompt: string, projection: AdvisorProjection): string {
  const lower = prompt.toLowerCase();
  // Lowercasing can lengthen a few letters, and a shifted offset would blank the
  // wrong words.
  const source = lower.length === prompt.length ? prompt : lower;
  let text = lower.replace(SPACES, ' ').replace(/[‘’]/g, "'");
  let masked = '';
  // Read from the back, so a refusal that is blanked no longer counts as the words
  // that follow an earlier one.
  for (const refusal of [...text.matchAll(REFUSAL)].reverse()) {
    const start = refusal.index;
    if (!opensPlainly(text, start)) continue;
    const end = refusedNameEnd(text, start + refusal[0].length, refusal[1] !== undefined, refusableNames(projection));
    if (end === null) continue;
    // What keeps this refusal from being plain stands after every earlier one too.
    if (!endsPlainly(text.slice(end.clause))) break;
    masked = ' '.repeat(end.refused - start) + source.slice(end.refused, text.length) + masked;
    text = text.slice(0, start);
  }
  return masked === '' ? prompt : source.slice(0, text.length) + masked;
}
