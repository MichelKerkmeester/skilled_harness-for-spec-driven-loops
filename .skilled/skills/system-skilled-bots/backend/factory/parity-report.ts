// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Parity Report
// ───────────────────────────────────────────────────────────────────
//
// The handover of a design check: one page, one picture sheet per entry state
// and the part of the pull request. Each outcome comes from the measurements.
// What a bot says is only a reason beside it. Layer names, page text and a
// bot's words come from outside, so they are cleaned and escaped at the one
// place where they enter a page or a line.

import { crc32, deflateSync, inflateSync } from 'node:zlib';

import { findSecretLiteral } from '../lib/dispatch.js';
import { compareMeasurements } from './parity-compare.js';

import type { KnownSecrets } from '../lib/dispatch.js';
import type { Result } from '../lib/repo-config.js';
import type { ComponentFinding, ComponentPlace, ComponentUse, RootWriter } from './component-use.js';
import type { ComponentChange } from './design-map.js';
import type { Box, Check, Comparison, Gap, ReportOnlyFinding, ReportOnlyResult } from './parity-compare.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** A picture at scale 1. `origin` is the place of its top left corner in the coordinates of the boxes. */
export interface Picture {
  png: Uint8Array;
  origin: { x: number; y: number };
}

/** One page, screen or component variant that was checked. */
export interface ReportEntry {
  name: string;
  state: string | null;
  before: Comparison;
  after: Comparison | null;
  pictures: { design: Picture; before: Picture; after: Picture | null };
  reportOnly: { before: ReportOnlyResult; after: ReportOnlyResult | null };
}

/** What the bot said about one finding: what it changed, or why it left it. */
export interface Claim {
  id: string;
  cause?: string;
  change?: string;
  leftBecause?: string;
}

/** What is told about the approved components beside their findings in the table. */
export interface ReportComponents {
  /** Of the last measurement, so of the fix when there is one. */
  use: Pick<ComponentUse, 'approved' | 'missing' | 'places' | 'findings'>;
  /** Of the start commit, for what the last measurement holds no longer: a repaired fault, or one of an entry it could not measure. */
  startFindings?: ComponentFinding[];
  changed: ComponentChange[];
  /** New component files. A person judges them, so they get no verdict and no count. */
  added: string[];
  rootWriters: RootWriter[];
}

export interface ParityReportInput {
  title: string;
  designVersion: string;
  startCommit: string;
  /** The head of the checked branch now. */
  branchHead: string;
  /** The best round, or null when nothing was changed. */
  fix: {
    status: 'published' | 'not-published';
    commit: string;
    pullRequest: number | null;
    branch: string;
    diff: string;
    changedFiles: string[];
  } | null;
  noAfterReason: string | null;
  /** `none` means that no CI runs on this branch. Null without a pull request. */
  ci: 'pending' | 'none' | 'passed' | 'failed' | null;
  /** Entries whose every state was compared. A refused one is not counted here and stands in `notChecked` with its reason. */
  entriesChecked: number;
  entriesTotal: number;
  entries: ReportEntry[];
  claims: Claim[];
  /** What the program could not check beside the gaps of each entry. */
  notChecked: string[];
  mapChanges: string[];
  accepted: Array<{ part: string; property: string; by: string; on: string }>;
  /** Other mapped entries that look different after the fix. */
  alsoChanged: string[];
  /** Left out when the check judged no components, as for a link without a map entry. */
  components?: ReportComponents;
}

interface Row {
  number: number;
  id: string;
  entry: ReportEntry;
  check: Check;
  before: string;
  after: string;
  outcome: 'fixed' | 'left' | 'broken';
  result: string;
  boxes: { design: Box | null; before: Box | null; after: Box | null };
}

interface Pixels {
  width: number;
  height: number;
  rgb: Buffer;
}

const CI_TEXT = { pending: 'pending', none: 'does not run on this branch', passed: 'passed', failed: 'failed' } as const;
const CELL_MAX = 40;
const RESULT_MAX = 100;
const OLDER = /^older than this branch\W*/i;

const PNG_SIGNATURE = Buffer.from('89504e470d0a1a0a', 'hex');
// A page that grows without end must not take the memory of the machine.
const PIXELS_MAX = 100_000_000;
const CAPTION_HEIGHT = 32;
const COLUMN_GAP = 24;
const COLUMN_MIN = 280;
const GLYPH_SCALE = 3;
const PAPER = [240, 240, 240] as const;
const DARK = [30, 30, 30] as const;
const MARK_COLOURS = { fixed: [22, 130, 60], left: [205, 40, 40], broken: [205, 40, 40] } as const;

// Three by five dots per sign, row by row. A sheet is made without a browser or a font.
const GLYPHS: Readonly<Record<string, string>> = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111',
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', R: '110101110101101',
  S: '011100010001110', T: '111010010010010', U: '101101101101111',
};

// ───────────────────────────────────────────────────────────────────
// 2. ROWS & LISTS
// ───────────────────────────────────────────────────────────────────

const plain = (text: string): string => text.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ').replace(/\p{Bidi_Control}/gu, '').replace(/ +/g, ' ').trim();

const short = (commit: string): string => commit.slice(0, 7);

const entryName = (entry: Pick<ReportEntry, 'name' | 'state'>): string => (entry.state === null ? entry.name : `${entry.name} (${entry.state})`);

/** The id of a finding in the list a bot gets and in its answer. */
export function findingId(entry: Pick<ReportEntry, 'name' | 'state'>, checkId: string): string {
  return `${entry.name}${entry.state === null ? '' : `#${entry.state}`}/${checkId}`;
}

function resultText(outcome: Row['outcome'], isLost: boolean, claim: Claim | undefined, input: ParityReportInput): string {
  if (outcome === 'broken') return isLost ? 'broken: can no longer be measured' : 'broken: was right before';
  if (outcome === 'fixed') {
    const why = [claim?.change, claim?.cause].filter((part) => part !== undefined && part !== '').join(', ');
    return why === '' ? 'fixed' : `fixed: ${why}`;
  }
  if (isLost) return 'left: can no longer be measured';
  if (claim?.leftBecause !== undefined) return `left: ${claim.leftBecause}`;
  if (claim?.change !== undefined) return 'left: still wrong after the change';
  return input.fix === null ? 'left: no change made' : 'left: still wrong';
}

function causeText({ cause, component, entry, alsoOn }: ComponentFinding, countedOn: string): string {
  const others = [entry, ...alsoOn].filter((name) => name !== countedOn);
  const also = others.length === 0 ? '' : `, also on ${others.join(', ')}`;
  if (cause === 'component-wrong') return ` (${component} itself is wrong${also})`;
  if (cause === 'used-wrong') return ` (${component} is right on its own)`;
  // The row of a copy already says so.
  return cause === 'unknown' ? ` (cause unknown, ${component} was not measured alone like this)` : '';
}

type FaultPlace = ComponentFinding['shown'][number];

const placeId = ({ entry, state, checkId }: FaultPlace): string => findingId({ name: entry, state }, checkId);

interface CountedFault {
  finding: ComponentFinding;
  counted: FaultPlace;
}

/**
 * Where this report counts each component fault, by the id of every place that
 * has it. The entry it was counted on can be outside the report, and then the
 * first entry that shows it tells it, so no page looks clean while it differs.
 */
function countedPlaces(input: ParityReportInput, findings: readonly ComponentFinding[]): Map<string, CountedFault> {
  const listed = new Set(input.entries.map(entryName));
  return new Map(findings.flatMap((finding) => {
    const places = [finding, ...finding.shown];
    const counted = places.find(({ entry, state }) => listed.has(entryName({ name: entry, state })));
    return counted === undefined ? [] : places.map((place) => [placeId(place), { finding, counted }] as const);
  }));
}

/** Gives the component fault behind a check of an entry: the one it has now, or the one it had when it is right now or was not measured again. */
function faultFinder(input: ParityReportInput): (entry: ReportEntry, checkId: string) => CountedFault | undefined {
  const findings = input.components?.use.findings ?? [];
  const now = countedPlaces(input, findings);
  const start = countedPlaces(input, input.components?.startFindings ?? findings);
  return (entry, checkId) => {
    const isPast = entry.after === null || entry.after.checks.some(({ id, status }) => id === checkId && status === 'pass');
    return (isPast ? start : now).get(findingId(entry, checkId));
  };
}

function reportRows(input: ParityReportInput): Row[] {
  const claims = new Map(input.claims.map((claim) => [claim.id, claim]));
  const faultOf = faultFinder(input);
  const rows: Row[] = [];
  for (const entry of input.entries) {
    const compared = entry.after === null
      ? entry.before.checks.map((one) => ({ id: one.id, before: one, after: null, outcome: one.status === 'fail' ? 'left' as const : 'same' as const, isLost: false }))
      : compareMeasurements(entry.before, entry.after).rows;
    for (const { id: checkId, before, after, outcome: change, isLost } of compared) {
      const check = after ?? before;
      if (check === null) continue;
      const ownId = findingId(entry, checkId);
      const fault = faultOf(entry, checkId);
      const isRepaired = before?.status === 'shown' && check.status === 'pass';
      const isCountedHere = (check.status === 'shown' || isRepaired) && fault !== undefined && placeId(fault.counted) === ownId;
      if (!isCountedHere && (change === 'same' || (change === 'new' && check.status !== 'fail'))) continue;
      // What was only shown before was wrong already, so counting it here now breaks nothing.
      const outcome = isCountedHere && isRepaired ? 'fixed'
        : isCountedHere ? (before?.status === 'pass' ? 'broken' : 'left')
        : change === 'fixed' || (change === 'broken' && before?.status !== 'shown') ? change : 'left';
      // A bot answers with the id of the finding, also when another entry tells it.
      const id = isCountedHere ? placeId(fault.finding) : ownId;
      const cause = outcome === 'fixed' ? undefined : fault?.finding;
      rows.push({
        number: rows.length + 1, id, entry, check, outcome,
        before: before?.actual ?? 'not measured',
        after: after?.actual ?? (entry.after === null ? '-' : 'not measured'),
        result: `${resultText(outcome, isLost, claims.get(id), input)}${cause === undefined ? '' : causeText(cause, entry.name)}`,
        boxes: { design: check.designBox, before: before?.actualBox ?? null, after: after?.actualBox ?? null },
      });
    }
  }
  return rows;
}

const GAP_NAMES: Readonly<Record<Gap['kind'], string>> = {
  image: 'picture', container: 'container', text: 'text', 'extra-text': 'extra text', value: 'values of', part: 'part',
};

function uncheckedLines(input: ParityReportInput): string[] {
  const gaps = input.entries.flatMap((entry) => (entry.after ?? entry.before).gaps.map((gap) => {
    const line = `${GAP_NAMES[gap.kind]} "${gap.where}" (${gap.reason})`;
    return input.entries.length === 1 ? line : `${entryName(entry)}: ${line}`;
  }));
  return [...gaps, ...input.notChecked];
}

/** The value of one report-only finding in a measurement that may lack it. A check that was not made, or left elements out, found nothing either. */
function reportOnlyValue({ findings, notChecked }: ReportOnlyResult, { kind, where }: ReportOnlyFinding): string {
  const found = findings.find((one) => one.kind === kind && one.where === where);
  if (found !== undefined) return found.value;
  const start = { contrast: `contrast on "${where}" (`, focus: 'visible focus ', overflow: `overflow at ${where} (` }[kind];
  return notChecked.some((line) => line.startsWith(start)) ? 'not checked' : 'no finding';
}

function reportOnlyLines(input: ParityReportInput): string[] {
  return input.entries.flatMap((entry) => {
    const { before, after } = entry.reportOnly;
    const now = after ?? before;
    const lines = new Set([...now.findings, ...before.findings].map((one) => {
      const line = `${one.kind} on "${one.where}": ${reportOnlyValue(now, one)}`;
      return after === null ? line : `${line} (before ${reportOnlyValue(before, one)})`;
    }));
    return [...lines, ...now.notChecked.map((line) => `not checked: ${line}`)]
      .map((line) => (input.entries.length === 1 ? line : `${entryName(entry)}: ${line}`));
  });
}

function lookLines(input: ParityReportInput): string[] {
  const lines = input.entries.flatMap((entry) => {
    const { guesses, gaps } = entry.after ?? entry.before;
    return [
      ...gaps.filter((gap) => gap.kind === 'image').map((gap) => gap.where),
      ...guesses.map((guess) => `${guess.where}, a guessed match: ${guess.property} is ${guess.design} in the design and ${guess.actual} in the code`),
    ];
  });
  return input.fix === null ? lines : [...lines, 'check the diff for special cases made for the test page'];
}

function changeLines(input: ParityReportInput, rows: readonly Row[]): string[] {
  const claims = new Map(input.claims.map((claim) => [claim.id, claim]));
  return (input.fix?.changedFiles ?? []).map((file) => {
    const base = file.slice(file.lastIndexOf('/') + 1);
    const numbers = rows.filter((row) => row.outcome === 'fixed' && claims.get(row.id)?.change?.includes(base)).map((row) => row.number);
    return numbers.length === 0 ? `${file} (no finding named)` : `${file} (finding ${numbers.join(', ')})`;
  });
}

const PLACE_NAMES: Readonly<Record<ComponentPlace['use'], string>> = {
  used: 'used on', copied: 'copied on', restyled: 'restyled on', accepted: 'accepted copy on', 'not-judged': 'not judged on',
};

/** One line per approved component: where the design shows it and what the code has there. */
function componentLine(name: string, { places, findings }: ReportComponents['use']): string {
  const own = places.filter(({ component }) => component === name);
  const uses = (Object.keys(PLACE_NAMES) as Array<ComponentPlace['use']>).flatMap((use) => {
    const names = own.filter((place) => place.use === use).map(({ entry, state, reason }) =>
      `${entry}${state === null ? '' : ` (${state})`}${reason === null ? '' : ` (${reason})`}`);
    return names.length === 0 ? [] : [`${PLACE_NAMES[use]} ${[...new Set(names)].join(', ')}`];
  });
  const isWrong = findings.some(({ component, cause }) => component === name && cause === 'component-wrong');
  const parts = [...(isWrong ? ['wrong in itself'] : []), ...uses];
  return `${name}: ${parts.length === 0 ? 'not shown on a covered entry' : parts.join(' · ')}`;
}

function componentSections(input: ParityReportInput, rows: readonly Row[]): Array<[title: string, lines: string[]]> {
  const { components } = input;
  if (components === undefined) return [];
  const older = new Map(input.claims.filter(({ leftBecause }) => leftBecause !== undefined && OLDER.test(leftBecause)).map((claim) => [claim.id, claim.leftBecause ?? '']));
  return [
    ['Approved components', [
      `${input.entriesChecked} of ${input.entriesTotal} mapped entries covered`,
      ...components.use.approved.map((name) => componentLine(name, components.use)),
    ]],
    ['New component files', components.added],
    ['Files that can pass as a component', components.rootWriters.map(({ component, path }) => `${path} writes the attribute that ${component} is found by`)],
    ['No code line in the map', components.use.missing],
    ['Older than this branch', rows.filter((row) => row.outcome === 'left' && older.has(row.id)).map((row) => {
      const what = row.check.property === 'component' ? `copy of ${row.check.design}` : `${row.check.property} of "${row.check.where}"`;
      const detail = (older.get(row.id) ?? '').replace(OLDER, '');
      return `${what} on ${entryName(row.entry)}${detail === '' ? '' : ` (${detail})`}`;
    })],
  ];
}

function sections(input: ParityReportInput, rows: readonly Row[]): Array<[title: string, lines: string[]]> {
  return [
    ...componentSections(input, rows),
    ['What changed', changeLines(input, rows)],
    ['Not checked', uncheckedLines(input)],
    ['UI/UX, not repaired', reportOnlyLines(input)],
    ['Map changes in this branch', input.mapChanges],
    ['Accepted deviations', input.accepted.map((one) => `${one.part} ${one.property} (${one.by}, ${one.on})`)],
    ['Look at this yourself', lookLines(input)],
    ['Also changed by this fix', input.alsoChanged],
  ];
}

function componentHead({ changed }: ReportComponents): string {
  const names = changed.map(({ component, shownOn }) => `${component}, shown on ${shownOn.length} mapped ${shownOn.length === 1 ? 'entry' : 'entries'}`);
  return `Approved components: this branch changes ${names.length === 0 ? 'none' : names.join(' · ')}`;
}

function headLines(input: ParityReportInput, rows: readonly Row[]): string[] {
  const count = (outcome: Row['outcome']): number => rows.filter((row) => row.outcome === outcome).length;
  const sum = (key: 'layersMatched' | 'layersTotal'): number => input.entries.reduce((total, entry) => total + (entry.after ?? entry.before)[key], 0);
  const { fix } = input;
  const counts = [`${count('fixed')} fixed`, `${count('left')} left`, `${uncheckedLines(input).length} not checked`];
  if (count('broken') > 0) counts.push(`${count('broken')} broken`);
  const versions = [`Design v. ${input.designVersion}`, `before ${short(input.startCommit)}`];
  if (fix !== null) versions.push(`after ${short(fix.commit)}`);
  if (fix !== null && fix.pullRequest !== null) versions.push(`PR #${fix.pullRequest} into ${fix.branch}`);
  return [
    counts.join(' · '),
    `Measured values match (${sum('layersMatched')} of ${sum('layersTotal')} layers) · ${input.entriesChecked} of ${input.entriesTotal} mapped entries checked`,
    versions.join(' · '),
    ...(input.branchHead === input.startCommit ? [] : [`checked at ${short(input.startCommit)}, branch is now at ${short(input.branchHead)}`]),
    `CI: ${input.ci === null ? 'no pull request' : CI_TEXT[input.ci]}`,
    ...(input.components === undefined ? [] : [componentHead(input.components)]),
  ];
}

// ───────────────────────────────────────────────────────────────────
// 3. PAGE
// ───────────────────────────────────────────────────────────────────

const ENTITIES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (sign) => ENTITIES[sign] ?? '');
const html = (text: string): string => escapeHtml(plain(text));

const STYLE = `
:root{color-scheme:light}
body{margin:0;padding:24px;font:15px/1.5 system-ui,sans-serif;color:#1c1c1e;background:#f4f4f5}
h1{margin:0 0 8px;font-size:24px}h2{margin:32px 0 8px;font-size:18px}
.head p{margin:0}
.pictures{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:start}
figure{margin:0}figcaption{font-weight:600;margin-bottom:4px}
.shot{position:relative;border:1px solid #c7c7cc;background:#fff}
.shot img{display:block;width:100%}
.mark{position:absolute;box-sizing:border-box;border:2px solid #cd2828}
.mark b{position:absolute;top:-2px;left:-2px;padding:0 5px;font-size:12px;line-height:18px;color:#fff;background:#cd2828}
.mark.fixed{border-color:#16823c}.mark.fixed b{background:#16823c}
.table{overflow-x:auto}
table{border-collapse:collapse;width:100%;background:#fff}
th,td{padding:6px 10px;text-align:left;vertical-align:top;border:1px solid #d9d9de;overflow-wrap:anywhere}
pre{overflow-x:auto;padding:12px;background:#fff;border:1px solid #d9d9de}
ul{margin:0;padding-left:20px}`;

const percent = (part: number, whole: number): string => `${((part / whole) * 100).toFixed(3)}%`;

function afterCaption(input: ParityReportInput): string {
  if (input.fix === null) return 'No change made';
  return input.fix.status === 'published' ? 'After' : 'After (not published)';
}

function figure(caption: string, side: keyof Row['boxes'], picture: Picture | null, rows: readonly Row[], reason: string): string {
  if (picture === null) return `<figure><figcaption>${html(caption)}</figcaption><p>${html(reason)}</p></figure>`;
  const { width, height } = pngSize(picture.png);
  const marks = rows.map((row) => {
    const box = row.boxes[side];
    if (box === null) return '';
    const place = [
      `left:${percent(box.x - picture.origin.x, width)}`, `top:${percent(box.y - picture.origin.y, height)}`,
      `width:${percent(box.width, width)}`, `height:${percent(box.height, height)}`,
    ].join(';');
    return `<span class="mark ${row.outcome}" style="${place}"><b>${row.number}</b></span>`;
  }).join('');
  const source = `data:image/png;base64,${Buffer.from(picture.png).toString('base64')}`;
  return `<figure><figcaption>${html(caption)}</figcaption><div class="shot"><img alt="${html(caption)}" src="${source}">${marks}</div></figure>`;
}

/** What stands in place of the table of an entry without a row of its own. */
function noRowText(entry: ReportEntry, faultOf: ReturnType<typeof faultFinder>): string {
  const checks = [entry.before, entry.after].flatMap((side) => side?.checks ?? []);
  const names = checks.filter(({ status }) => status === 'shown').flatMap(({ id }) => {
    const counted = faultOf(entry, id)?.counted;
    return counted === undefined ? [] : [entryName({ name: counted.entry, state: counted.state })];
  });
  return names.length === 0 ? 'No finding.' : `Its difference is counted under ${[...new Set(names)].join(', ')}.`;
}

function table(rows: readonly Row[], noRow: string): string {
  if (rows.length === 0) return `<p>${html(noRow)}</p>`;
  const body = rows.map((row) => {
    const cells = [String(row.number), row.check.where, row.check.property, row.check.design, row.before, row.after, row.result];
    return `<tr>${cells.map((cell) => `<td>${html(cell)}</td>`).join('')}</tr>`;
  }).join('\n');
  const head = ['#', 'Where', 'Property', 'Design', 'Before', 'After', 'Result'].map((name) => `<th>${name}</th>`).join('');
  return `<div class="table"><table><thead><tr>${head}</tr></thead><tbody>\n${body}\n</tbody></table></div>`;
}

/** Every text of the report, without the pictures. */
function textsOf(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value !== 'object' || value === null || value instanceof Uint8Array) return [];
  return Object.values(value).flatMap(textsOf);
}

/**
 * The self-contained page with design, before and after side by side.
 *
 * @returns The page, or the refusal `secret` that names the key and not the value.
 */
export function buildParityPage(input: ParityReportInput, known: KnownSecrets): Result<string> {
  const texts = textsOf(input);
  // Also as the page shows them, because the signs it drops can stand in the middle of a secret.
  const match = findSecretLiteral([...texts, ...texts.map(plain)].join('\n'), known);
  if (match !== null) return { ok: false, reason: 'secret', detail: match.name };

  const rows = reportRows(input);
  const faultOf = faultFinder(input);
  const title = `Design parity: ${input.title}`;
  const reason = input.noAfterReason ?? 'no reason given';
  const entries = input.entries.map((entry) => {
    const own = rows.filter((row) => row.entry === entry);
    return [
      `<h2>${html(entryName(entry))}</h2>`,
      '<div class="pictures">',
      figure('Design', 'design', entry.pictures.design, own, reason),
      figure('Before', 'before', entry.pictures.before, own, reason),
      figure(afterCaption(input), 'after', entry.pictures.after, own, reason),
      '</div>',
      table(own, noRowText(entry, faultOf)),
    ].join('\n');
  });
  const lists = sections(input, rows).map(([name, lines]) => {
    const items = lines.length === 0 ? '<p>none</p>' : `<ul>${lines.map((line) => `<li>${html(line)}</li>`).join('')}</ul>`;
    return `<h2>${name}</h2>\n${items}`;
  });
  // The lines of a diff stay, and every other sign that hides or turns text goes.
  const diff = input.fix?.status === 'not-published'
    ? [`<h2>The fix, not published</h2>\n<pre>${escapeHtml(input.fix.diff.replace(/(?![\n\t])[\p{Cc}\p{Bidi_Control}]/gu, ''))}</pre>`]
    : [];
  const page = [
    '<!doctype html>',
    '<html lang="en"><head><meta charset="utf-8">',
    // Nothing in the page may load or run, whatever text it holds.
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${html(title)}</title><style>${STYLE}</style></head><body>`,
    `<div class="head"><h1>${html(title)}</h1>`,
    ...headLines(input, rows).map((line) => `<p>${html(line)}</p>`),
    '</div>',
    ...entries, ...lists, ...diff,
    '</body></html>',
    '',
  ].join('\n');
  return { ok: true, value: page };
}

// ───────────────────────────────────────────────────────────────────
// 4. PULL REQUEST PART
// ───────────────────────────────────────────────────────────────────

function cell(text: string, max: number): string {
  const signs = [...plain(text)];
  return signs.length > max ? `${signs.slice(0, max - 1).join('')}…` : signs.join('');
}

/** The part of the pull request, as plain text columns. The publisher quotes it as code, where a table would not show. */
export function buildPullRequestPart(input: ParityReportInput): string {
  const rows = reportRows(input);
  const isMany = input.entries.length > 1;
  const cells = [
    ['#', 'Where', 'Property', 'Design', 'Before', 'After', 'Result'],
    ...rows.map((row) => [
      String(row.number), isMany ? `${entryName(row.entry)}: ${row.check.where}` : row.check.where,
      row.check.property, row.check.design, row.before, row.after, row.result,
    ]),
  ].map((line) => line.map((text, index) => cell(text, index === line.length - 1 ? RESULT_MAX : CELL_MAX)));
  const widths = (cells[0] ?? []).map((_, column) => Math.max(...cells.map((line) => (line[column] ?? '').length)));
  const columns = cells.map((line) => line.map((text, column) => text.padEnd(widths[column] ?? 0)).join('  ').trimEnd());
  return [
    plain(`Design parity: ${input.title}`),
    ...headLines(input, rows).map(plain),
    '',
    ...(rows.length === 0 ? ['No finding.'] : columns),
    '',
    ...sections(input, rows).map(([name, lines]) => `${name}: ${lines.length === 0 ? 'none' : lines.map(plain).join(' · ')}`),
  ].join('\n');
}

// ───────────────────────────────────────────────────────────────────
// 5. PICTURES
// ───────────────────────────────────────────────────────────────────

function pngSize(png: Uint8Array): { width: number; height: number } {
  const bytes = Buffer.from(png.buffer, png.byteOffset, png.byteLength);
  if (bytes.length < 33 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error('the picture is not a PNG');
  const [width, height] = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  if (width === 0 || height === 0 || width * height > PIXELS_MAX) throw new Error(`the picture has a size of ${width} by ${height}`);
  return { width, height };
}

/** Reads the kind of PNG that Chrome and Figma write: 8 bits, RGB or RGBA, not interlaced. */
export function decodePng(png: Uint8Array): Pixels {
  const { width, height } = pngSize(png);
  const bytes = Buffer.from(png.buffer, png.byteOffset, png.byteLength);
  const [depth, type, interlace] = [bytes[24], bytes[25], bytes[28]];
  if (depth !== 8 || (type !== 2 && type !== 6) || interlace !== 0) throw new Error(`the PNG kind ${depth}/${type}/${interlace} is not supported`);
  const size = type === 6 ? 4 : 3;
  const parts: Buffer[] = [];
  for (let at = 8; at + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(at);
    if (bytes.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(bytes.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  const stride = width * size;
  const data = inflateSync(Buffer.concat(parts), { maxOutputLength: (stride + 1) * height });
  if (data.length !== (stride + 1) * height) throw new Error('the PNG is cut off');

  const rgb = Buffer.alloc(width * height * 3);
  let above = Buffer.alloc(stride);
  for (let y = 0; y < height; y += 1) {
    const start = y * (stride + 1);
    const filter = data[start] ?? 0;
    const line = data.subarray(start + 1, start + 1 + stride);
    for (let i = 0; i < stride; i += 1) {
      const left = i >= size ? line[i - size] ?? 0 : 0;
      const up = above[i] ?? 0;
      let guess = 0;
      if (filter === 1) guess = left;
      else if (filter === 2) guess = up;
      else if (filter === 3) guess = (left + up) >> 1;
      else if (filter === 4) {
        const corner = i >= size ? above[i - size] ?? 0 : 0;
        const [a, b, c] = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      line[i] = ((line[i] ?? 0) + guess) & 255;
    }
    for (let x = 0; x < width; x += 1) {
      // See-through parts of an exported component stand on white, as they do on the page.
      const alpha = size === 4 ? (line[x * size + 3] ?? 255) / 255 : 1;
      for (let c = 0; c < 3; c += 1) rgb[(y * width + x) * 3 + c] = Math.round((line[x * size + c] ?? 0) * alpha + 255 * (1 - alpha));
    }
    above = line;
  }
  return { width, height, rgb };
}

function encodePng({ width, height, rgb }: Pixels): Buffer {
  const chunk = (type: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const [length, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    length.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const stride = width * 3;
  const lines = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) rgb.copy(lines, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  return Buffer.concat([PNG_SIGNATURE, chunk('IHDR', header), chunk('IDAT', deflateSync(lines)), chunk('IEND', Buffer.alloc(0))]);
}

function fill(sheet: Pixels, x: number, y: number, width: number, height: number, color: readonly [number, number, number]): void {
  const [left, top] = [Math.max(0, Math.round(x)), Math.max(0, Math.round(y))];
  const [end, under] = [Math.min(sheet.width, Math.round(x + width)), Math.min(sheet.height, Math.round(y + height))];
  for (let row = top; row < under; row += 1) {
    for (let column = left; column < end; column += 1) sheet.rgb.set(color, (row * sheet.width + column) * 3);
  }
}

function write(sheet: Pixels, text: string, x: number, y: number, color: readonly [number, number, number]): void {
  [...text].forEach((sign, index) => {
    [...(GLYPHS[sign] ?? '')].forEach((dot, place) => {
      if (dot !== '1') return;
      const column = x + (index * 4 + (place % 3)) * GLYPH_SCALE;
      fill(sheet, column, y + Math.floor(place / 3) * GLYPH_SCALE, GLYPH_SCALE, GLYPH_SCALE, color);
    });
  });
}

function mark(sheet: Pixels, row: Row, x: number, y: number, { width, height }: Box): void {
  const color = MARK_COLOURS[row.outcome];
  fill(sheet, x, y, width, 2, color);
  fill(sheet, x, y + height - 2, width, 2, color);
  fill(sheet, x, y, 2, height, color);
  fill(sheet, x + width - 2, y, 2, height, color);
  const label = String(row.number);
  fill(sheet, x, y, (label.length * 4 + 1) * GLYPH_SCALE, 7 * GLYPH_SCALE, color);
  write(sheet, label, x + GLYPH_SCALE, y + GLYPH_SCALE, [255, 255, 255]);
}

function drawSheet(entry: ReportEntry, rows: readonly Row[], input: ParityReportInput): Buffer {
  const { design, before, after } = entry.pictures;
  const sources = [
    { caption: 'DESIGN', side: 'design', picture: design },
    { caption: 'BEFORE', side: 'before', picture: before },
    { caption: afterCaption(input).toUpperCase().replace(/[()]/g, ''), side: 'after', picture: after },
  ] as const;
  const columns = sources.map((source) => ({ ...source, pixels: source.picture === null ? null : decodePng(source.picture.png) }));
  const column = Math.max(COLUMN_MIN, ...columns.map(({ pixels }) => pixels?.width ?? 0));
  const width = column * 3 + COLUMN_GAP * 4;
  const height = CAPTION_HEIGHT + Math.max(...columns.map(({ pixels }) => pixels?.height ?? 0)) + COLUMN_GAP;
  const sheet: Pixels = { width, height, rgb: Buffer.alloc(width * height * 3) };
  fill(sheet, 0, 0, width, height, PAPER);
  columns.forEach(({ caption, side, picture, pixels }, index) => {
    const left = COLUMN_GAP + index * (column + COLUMN_GAP);
    write(sheet, caption, left, 9, DARK);
    if (picture === null || pixels === null) return;
    for (let y = 0; y < pixels.height; y += 1) {
      const from = y * pixels.width * 3;
      pixels.rgb.copy(sheet.rgb, ((CAPTION_HEIGHT + y) * width + left) * 3, from, from + pixels.width * 3);
    }
    for (const row of rows) {
      const box = row.boxes[side];
      if (box !== null) mark(sheet, row, left + box.x - picture.origin.x, CAPTION_HEIGHT + box.y - picture.origin.y, box);
    }
  });
  return encodePng(sheet);
}

/**
 * One PNG per entry state with the three pictures side by side at one scale.
 *
 * @throws When a picture is no PNG of the kind a browser writes.
 */
export function buildPictureSheets(input: ParityReportInput): Array<{ name: string; png: Buffer }> {
  const rows = reportRows(input);
  return input.entries.map((entry, index) => {
    const slug = entryName(entry).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-|-$/g, '');
    return { name: `${index + 1}-${slug || 'entry'}.png`, png: drawSheet(entry, rows.filter((row) => row.entry === entry), input) };
  });
}
