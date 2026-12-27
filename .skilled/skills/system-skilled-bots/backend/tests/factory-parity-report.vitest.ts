// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Parity Report Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove that the handover says what was measured and not what a
// bot claims, that nothing unjudged is left out, that text from a design or a
// bot stays text in the page and in the pull request, and that a sheet shows
// the three pictures at one scale with the same numbers on them.

import { crc32, deflateSync, inflateSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import { isAllWhite } from '../factory/capture.js';
import { buildParityPage, buildPictureSheets, buildPullRequestPart } from '../factory/parity-report.js';

import type { Check, Comparison, Gap } from '../factory/parity-compare.js';
import type { ParityReportInput, Picture } from '../factory/parity-report.js';

type Rgb = readonly [number, number, number];

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
  size.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, sum]);
}

/** A PNG whose lines use each of the five filters in turn, as a browser's encoder mixes them. */
function png(width: number, height: number, colorAt: (x: number, y: number) => Rgb): Buffer {
  const stride = width * 3;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) pixels.set(colorAt(x, y), y * stride + x * 3);
  const lines: Buffer[] = [];
  for (let y = 0; y < height; y += 1) {
    const filter = y % 5;
    const line = Buffer.alloc(stride + 1);
    line[0] = filter;
    for (let i = 0; i < stride; i += 1) {
      const at = y * stride + i;
      const left = i >= 3 ? pixels[at - 3]! : 0;
      const up = y > 0 ? pixels[at - stride]! : 0;
      const corner = i >= 3 && y > 0 ? pixels[at - stride - 3]! : 0;
      const guess = left + up - corner;
      const [a, b, c] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)];
      const paeth = a <= b && a <= c ? left : b <= c ? up : corner;
      line[i + 1] = (pixels[at]! - [0, left, up, (left + up) >> 1, paeth][filter]!) & 255;
    }
    lines.push(line);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.concat(lines))), chunk('IEND', Buffer.alloc(0))]);
}

/** Reads a sheet back. The module writes RGB lines without a filter. */
function readSheet(sheet: Buffer): { width: number; height: number; at: (x: number, y: number) => number[] } {
  const [width, height] = [sheet.readUInt32BE(16), sheet.readUInt32BE(20)];
  const size = sheet.readUInt32BE(33);
  const lines = inflateSync(sheet.subarray(41, 41 + size));
  return { width, height, at: (x, y) => [...lines.subarray(y * (width * 3 + 1) + 1 + x * 3, y * (width * 3 + 1) + 4 + x * 3)] };
}

const picture = (color: Rgb): Picture => ({ png: png(300, 200, (x, y) => [color[0], color[1], (x + y) % 256]), origin: { x: 0, y: 0 } });

const BOX = { x: 50, y: 60, width: 80, height: 40 };

const check = (id: string, status: Check['status'], actual: string, more: Partial<Check> = {}): Check => ({
  id, where: id.split(':')[0]!, property: id.split(':')[1]!, design: '16 px', actual, status, designBox: BOX, actualBox: BOX, ...more,
});

const comparison = (checks: Check[], gaps: Gap[] = []): Comparison => ({
  result: 'differs', checks, gaps, guesses: [], failed: checks.filter((one) => one.status === 'fail').length, layersMatched: 41, layersTotal: 43,
});

const TOTAL: Gap = { id: 'text:9', kind: 'text', where: 'Total', reason: 'appears 3 times in the design and 3 times in the code' };
const NOTHING = { findings: [], notChecked: [] };

function report(): ParityReportInput {
  return {
    title: 'Checkout',
    designVersion: '2026-12-21',
    startCommit: 'a1b2c3d'.padEnd(40, '0'),
    branchHead: 'a1b2c3d'.padEnd(40, '0'),
    fix: { status: 'published', commit: 'e4f5a6b'.padEnd(40, '0'), pullRequest: 41, branch: 'feature/checkout', diff: '', changedFiles: ['src/ui/Button.css'] },
    noAfterReason: null,
    ci: 'pending',
    entriesChecked: 6,
    entriesTotal: 9,
    entries: [{
      name: 'Checkout', state: null,
      before: comparison([check('Pay button:distance left', 'fail', '12 px'), check('Summary card:radius', 'fail', '12 px'), check('Title:colour', 'pass', '16 px')], [TOTAL]),
      after: comparison([check('Pay button:distance left', 'pass', '16 px'), check('Summary card:radius', 'fail', '12 px'), check('Title:colour', 'pass', '16 px')], [TOTAL]),
      pictures: { design: picture([10, 0, 0]), before: picture([20, 0, 0]), after: picture([30, 0, 0]) },
      reportOnly: { before: NOTHING, after: NOTHING },
    }],
    claims: [
      { id: 'Checkout/Pay button:distance left', cause: 'wrong token', change: 'src/ui/Button.css' },
      { id: 'Checkout/Summary card:radius', leftBecause: 'card is shared by 6 screens' },
    ],
    notChecked: ['hover on "Pay button" (no line in the map)'],
    mapChanges: [],
    accepted: [{ part: 'Icon', property: 'width', by: 'Ann', on: '2026-12-22' }],
    alsoChanged: ['Cart'],
  };
}

/** Renames the first layer, which has one name in every measurement. */
const rename = (input: ParityReportInput, name: string): void => {
  for (const side of [input.entries[0]?.before, input.entries[0]?.after]) if (side?.checks[0]) side.checks[0].where = name;
};

const page = (input: ParityReportInput): string => {
  const built = buildParityPage(input, new Map());
  if (!built.ok) throw new Error(built.reason);
  return built.value;
};
/** What a reader sees: no tags and one space between words. */
const seen = (html: string): string => html.replace(/<style>.*?<\/style>/s, '').replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/\s+/g, ' ');

describe('the empty page check', () => {
  it('calls only a picture it can read and that is all white empty', () => {
    const white = png(4, 4, () => [255, 255, 255]);
    expect(isAllWhite(white)).toBe(true);
    expect(isAllWhite(png(4, 4, (x) => [255, 255, x === 3 ? 254 : 255]))).toBe(false);
    // More pixels than the reader takes. That says nothing about the page, so it is no refusal.
    const large = Buffer.from(white);
    large.writeUInt32BE(8000, 16);
    large.writeUInt32BE(16384, 20);
    expect(isAllWhite(large)).toBe(false);
  });
});

describe('the page', () => {
  it('shows design, before and after with the measured outcome of each finding', () => {
    const html = page(report());
    const text = seen(html);
    expect(html.match(/<img /g)).toHaveLength(3);
    expect(text).toContain('1 fixed · 1 left · 2 not checked');
    expect(text).toContain('Measured values match (41 of 43 layers) · 6 of 9 mapped entries checked');
    expect(text).toContain('before a1b2c3d · after e4f5a6b · PR #41 into feature/checkout');
    expect(text).toContain('1 Pay button distance left 16 px 12 px 16 px fixed: src/ui/Button.css, wrong token');
    expect(text).toContain('2 Summary card radius 16 px 12 px 12 px left: card is shared by 6 screens');
    expect(text).toContain('src/ui/Button.css (finding 1)');
    expect(text).toContain('text "Total" (appears 3 times in the design and 3 times in the code)');
    expect(text).toContain('hover on "Pay button" (no line in the map)');
    expect(text).toContain('Icon width (Ann, 2026-12-22)');
    expect(text).not.toContain('looks right');
  });

  it('says left when a bot claims a fix the measurement does not show', () => {
    const input = report();
    input.claims = [{ id: 'Checkout/Summary card:radius', cause: 'wrong token', change: 'src/ui/Card.css' }];
    const text = seen(page(input));
    expect(text).toContain('12 px 12 px left: still wrong after the change');
    expect(text).not.toContain('Card.css');
  });

  it('says left when a finding can no longer be measured', () => {
    const input = report();
    input.entries[0]!.after = comparison([check('Summary card:radius', 'pass', '16 px'), check('Title:colour', 'pass', '16 px')]);
    expect(seen(page(input))).toContain('distance left 16 px 12 px not measured left: can no longer be measured');
  });

  it('prints each list also when it is empty', () => {
    const input = report();
    Object.assign(input, { notChecked: [], accepted: [], alsoChanged: [] });
    input.entries[0]!.before.gaps = [];
    input.entries[0]!.after!.gaps = [];
    const text = seen(page(input));
    for (const name of ['Not checked', 'Map changes in this branch', 'Accepted deviations', 'Also changed by this fix']) expect(text).toContain(`${name} none`);
  });

  it('shows a layer named as a script as text', () => {
    const input = report();
    const evil = '<script>alert(1)</script>"\'&\u202E';
    input.title = evil;
    input.entries[0]!.name = evil;
    rename(input, evil);
    input.claims = [{ id: `${evil}/Summary card:radius`, leftBecause: evil }];
    input.notChecked = [evil];
    input.mapChanges = [evil];
    const html = page(input);
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toContain('\u202E');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;&quot;&#39;&amp;');
    expect(seen(html)).toContain('1 &lt;script&gt;alert(1)&lt;/script&gt;"&#39;&amp; distance left');
    expect(html).toContain("default-src 'none'");
  });

  it('names why there is no after picture', () => {
    const input = report();
    Object.assign(input, { fix: null, ci: null, noAfterReason: 'the bot changed nothing' });
    Object.assign(input.entries[0]!, { after: null, pictures: { ...input.entries[0]!.pictures, after: null } });
    const html = page(input);
    expect(html.match(/<img /g)).toHaveLength(2);
    expect(seen(html)).toContain('No change made the bot changed nothing');
    expect(seen(html)).toContain('0 fixed · 2 left');
  });

  it('holds the diff of a fix that was not published', () => {
    const input = report();
    Object.assign(input.fix!, { status: 'not-published', pullRequest: null, diff: '-  gap: 12px;\n+  gap: <b>16px</b>;' });
    const html = page(input);
    expect(seen(html)).toContain('After (not published)');
    expect(html).toContain('-  gap: 12px;\n+  gap: &lt;b&gt;16px&lt;/b&gt;;');
  });

  it.each([['pending', 'CI: pending'], ['none', 'CI: does not run on this branch'], ['failed', 'CI: failed'], ['passed', 'CI: passed']] as const)(
    'prints the real CI state %s', (ci, expected) => {
      expect(seen(page({ ...report(), ci }))).toContain(expected);
    });

  it('names both commits when the branch moved, and each change of the map', () => {
    const text = seen(page({ ...report(), branchHead: 'f'.repeat(40), mapChanges: ['Checkout: address changed'] }));
    expect(text).toContain('checked at a1b2c3d, branch is now at fffffff');
    expect(text).toContain('Map changes in this branch Checkout: address changed');
  });

  it('prints the report only checks before and after, without a finding number', () => {
    const input = report();
    input.entries[0]!.reportOnly = {
      before: { findings: [{ kind: 'contrast', where: 'Terms', value: '3.1 to 1' }, { kind: 'overflow', where: '320 px', value: '24 px too wide' }], notChecked: [] },
      after: { findings: [{ kind: 'contrast', where: 'Terms', value: '2.9 to 1' }, { kind: 'focus', where: 'Back', value: 'no visible focus' }], notChecked: ['contrast on "Photo" (no solid background)'] },
    };
    const text = seen(page(input));
    expect(text).toContain('contrast on "Terms": 2.9 to 1 (before 3.1 to 1)');
    expect(text).toContain('focus on "Back": no visible focus (before no finding)');
    expect(text).toContain('overflow on "320 px": no finding (before 24 px too wide)');
    expect(text).toContain('contrast on "Photo" (no solid background)');
    expect(text).toContain('1 fixed · 1 left · 2 not checked');
  });

  it('never calls a report only finding gone when it was not checked again', () => {
    const input = report();
    input.entries[0]!.reportOnly = {
      before: {
        findings: [
          { kind: 'contrast', where: 'Terms', value: '3.1 to 1' }, { kind: 'focus', where: 'Back', value: 'no visible focus' }, { kind: 'overflow', where: '320 px', value: '24 px too wide' },
        ], notChecked: [],
      },
      after: { findings: [], notChecked: ['contrast on "Terms" (no solid background)', 'visible focus (it could not be measured)', 'overflow at 320 px (it could not be measured)'] },
    };
    const text = seen(page(input));
    expect(text).toContain('contrast on "Terms": not checked (before 3.1 to 1)');
    expect(text).toContain('focus on "Back": not checked (before no visible focus)');
    expect(text).toContain('overflow on "320 px": not checked (before 24 px too wide)');
  });

  it('does not call a lost focus finding gone when elements were left out', () => {
    const input = report();
    input.entries[0]!.reportOnly = {
      before: { findings: [{ kind: 'focus', where: 'Back', value: 'no visible focus' }], notChecked: [] },
      after: { findings: [], notChecked: ['visible focus on 3 more elements'] },
    };
    expect(seen(page(input))).toContain('focus on "Back": not checked (before no visible focus)');
  });

  it('names the entry of each report only line when there are more', () => {
    const input = report();
    const overflow = { findings: [{ kind: 'overflow' as const, where: '320 px', value: '24 px too wide' }], notChecked: ['visible focus on 3 more elements'] };
    input.entries[0]!.reportOnly = { before: overflow, after: null };
    input.entries.push({ ...input.entries[0]!, name: 'Cart' });
    const text = seen(page(input));
    for (const name of ['Checkout', 'Cart']) {
      expect(text).toContain(`${name}: overflow on "320 px": 24 px too wide`);
      expect(text).toContain(`${name}: not checked: visible focus on 3 more elements`);
    }
  });

  it('refuses to hold a stored secret and names only its key', () => {
    const stored = 'planted-figma-token-0123456789';
    const input = { ...report(), notChecked: [`seen ${stored}`] };
    const known = new Map([['vault:figma', stored]]);
    expect(buildParityPage(input, known)).toEqual({ ok: false, reason: 'secret', detail: 'vault:figma' });
    // The page drops this sign, which would put the two halves together again.
    const split = `${stored.slice(0, 5)}\u200e${stored.slice(5)}`;
    expect(buildParityPage({ ...report(), title: split }, known)).toEqual({ ok: false, reason: 'secret', detail: 'vault:figma' });
  });
});

describe('the component lines', () => {
  const components = (): NonNullable<ParityReportInput['components']> => ({
    use: {
      approved: ['Button', 'Card', 'Chip'],
      missing: ['Badge'],
      places: [
        { component: 'Button', entry: 'Checkout', state: null, layer: 'Pay', use: 'used', reason: null },
        { component: 'Button', entry: 'Checkout', state: null, layer: 'Back', use: 'used', reason: null },
        { component: 'Button', entry: 'Cart', state: null, layer: 'Pay', use: 'copied', reason: null },
        { component: 'Button', entry: 'Terms', state: null, layer: 'Pay', use: 'restyled', reason: null },
        { component: 'Card', entry: 'Cart', state: null, layer: 'Sum', use: 'not-judged', reason: 'none of its layers is paired with the code' },
      ],
      findings: [
        { entry: 'Checkout', state: null, checkId: 'Summary card:radius', cause: 'component-wrong', component: 'Card', code: ['src/ui/Card.tsx'], alsoOn: ['Cart'],
          shown: [{ entry: 'Cart', state: null, checkId: 'Sum:radius' }] },
      ],
    },
    changed: [{ component: 'Button', entries: ['Button'], files: ['src/ui/Button.tsx'], shownOn: ['Checkout', 'Cart'] }],
    added: ['src/cart/PayButton.tsx'],
    rootWriters: [{ component: 'Button', path: 'src/cart/Pay.tsx' }],
  });

  it('name the changed component first, each use and the covered entries', () => {
    const text = seen(page({ ...report(), components: components() }));
    expect(text).toContain('Approved components: this branch changes Button, shown on 2 mapped entries');
    expect(text.indexOf('this branch changes Button')).toBeLessThan(text.indexOf('Where Property'));
    expect(text).toContain('6 of 9 mapped entries covered');
    expect(text).toContain('Button: used on Checkout · copied on Cart · restyled on Terms');
    expect(text).toContain('Card: wrong in itself · not judged on Cart (none of its layers is paired with the code)');
    expect(text).toContain('Chip: not shown on a covered entry');
    expect(text).toContain('No code line in the map Badge');
    expect(text).toContain('src/cart/Pay.tsx writes the attribute that Button is found by');
  });

  it('list a new component file without a verdict and with the same score', () => {
    const [plain, listed] = [report(), { ...report(), components: components() }].map((input) => seen(page(input)));
    expect(listed).toContain('New component files src/cart/PayButton.tsx');
    expect(plain).toContain('1 fixed · 1 left · 2 not checked');
    expect(listed).toContain('1 fixed · 1 left · 2 not checked');
  });

  it('give the cause of a finding and say when a component is changed nowhere', () => {
    const input = { ...report(), components: { ...components(), changed: [] } };
    const text = seen(page(input));
    expect(text).toContain('left: card is shared by 6 screens (Card itself is wrong, also on Cart)');
    expect(text).toContain('Approved components: this branch changes none');
    expect(buildPullRequestPart(input)).toContain('Button: used on Checkout');
  });

  it('list a copy that is older than the branch', () => {
    const input = { ...report(), components: components() };
    const copy = { ...check('2:1:component', 'fail', 'copy'), id: '2:1:component', where: 'Pay', property: 'component', design: 'Button' };
    for (const side of [input.entries[0]!.before, input.entries[0]!.after!]) side.checks.push({ ...copy });
    input.claims = [{ id: 'Checkout/2:1:component', leftBecause: 'older than this branch: src/cart/Pay.tsx' }];
    expect(seen(page(input))).toContain('Older than this branch copy of Button on Checkout (src/cart/Pay.tsx)');
  });

  it('show a component named as a script as text', () => {
    const evil = '<script>alert(1)</script> @ann';
    const input = { ...report(), components: components() };
    const { use, changed, added, rootWriters } = input.components;
    Object.assign(use, { approved: [evil], missing: [evil] });
    for (const one of [...use.places, ...use.findings, ...changed, ...rootWriters]) one.component = evil;
    added.push(evil);
    const html = page(input);
    expect(html).not.toMatch(/<script/i);
    expect(html).toContain('this branch changes &lt;script&gt;alert(1)&lt;/script&gt; @ann, shown on');
  });

  it('are left out when no component was judged', () => {
    expect(page(report())).not.toMatch(/approved component/i);
  });
});

describe('a component fault that is counted once', () => {
  const place = (entry: string, checkId: string): { entry: string; state: null; checkId: string } => ({ entry, state: null, checkId });

  /** A fault of Button that Checkout and Cart only show. The `own` entry is there when the task asks about Button too. */
  function shownReport(own: boolean): ParityReportInput {
    const input = report();
    const entryOf = (name: string, checks: Check[]): ParityReportInput['entries'][number] =>
      ({ ...input.entries[0]!, name, before: comparison(checks), after: comparison(checks) });
    input.entries = [
      ...(own ? [entryOf('Button', [check('Label:size', 'fail', '12 px')])] : []),
      entryOf('Checkout', [check('Pay:size', 'shown', '12 px')]), entryOf('Cart', [check('Order:size', 'shown', '12 px')]),
    ];
    input.claims = [{ id: 'Button/Label:size', leftBecause: 'used by 6 screens' }];
    input.notChecked = [];
    input.components = {
      use: {
        approved: ['Button'], missing: [], places: [],
        findings: [{
          ...place('Button', 'Label:size'), cause: 'component-wrong', component: 'Button', code: ['src/ui/Button.tsx'],
          alsoOn: ['Checkout', 'Cart'], shown: [place('Checkout', 'Pay:size'), place('Cart', 'Order:size')],
        }],
      },
      changed: [], added: [], rootWriters: [],
    };
    return input;
  }

  it('is one finding of the first entry that shows it when its own entry is not in the report', () => {
    const input = shownReport(false);
    const text = seen(page(input));
    expect(text).toContain('0 fixed · 1 left · 0 not checked');
    expect(text).toContain('1 Pay size 16 px 12 px 12 px left: used by 6 screens (Button itself is wrong, also on Button, Cart)');
    expect(text).toContain('Its difference is counted under Checkout.');
    expect(text).not.toContain('No finding.');
    expect(buildPullRequestPart(input)).toContain('left: used by 6 screens');
  });

  it('is a finding also when nothing was changed, and broken when the place was right before', () => {
    const unchanged = shownReport(false);
    Object.assign(unchanged, { fix: null, claims: [] });
    for (const entry of unchanged.entries) entry.after = null;
    expect(seen(page(unchanged))).toContain('1 Pay size 16 px 12 px - left: no change made');
    const broken = shownReport(false);
    broken.entries[0]!.before = comparison([check('Pay:size', 'pass', '16 px')]);
    expect(seen(page(broken))).toContain('0 fixed · 0 left · 0 not checked · 1 broken');
  });

  it('is named by the entry it is counted on when that one is in the report', () => {
    const text = seen(page(shownReport(true)));
    expect(text).toContain('0 fixed · 1 left · 0 not checked');
    expect(text.match(/Its difference is counted under Button\./g)).toHaveLength(2);
    expect(text).not.toContain('No finding.');
  });

  it('is fixed on the first entry that showed it, with the change the bot named', () => {
    const input = shownReport(false);
    const { use } = input.components!;
    input.components!.startFindings = use.findings;
    use.findings = [];
    input.claims = [{ id: 'Button/Label:size', change: 'src/ui/Button.css' }];
    for (const [index, id] of ['Pay:size', 'Order:size'].entries()) input.entries[index]!.after = comparison([check(id, 'pass', '16 px')]);
    const text = seen(page(input));
    expect(text).toContain('1 fixed · 0 left · 0 not checked');
    expect(text).toContain('1 Pay size 16 px 12 px 16 px fixed: src/ui/Button.css');
    expect(text).toContain('src/ui/Button.css (finding 1)');
    expect(text).toContain('Its difference is counted under Checkout.');
    expect(text).not.toContain('No finding.');
    expect(buildPullRequestPart(input)).not.toContain('No finding.');
  });

  it('stays a finding of an entry that the last measurement could not measure', () => {
    const input = shownReport(false);
    const { use } = input.components!;
    input.components!.startFindings = use.findings;
    use.findings = [];
    input.entries.pop();
    input.entries[0]!.after = null;
    const text = seen(page(input));
    expect(text).toContain('0 fixed · 1 left · 0 not checked');
    expect(text).not.toContain('No finding.');
  });

  it('is left and not broken when it was only shown before and is counted here now', () => {
    const input = shownReport(false);
    input.components!.use.findings = [];
    input.entries[0]!.after = comparison([check('Pay:size', 'fail', '12 px')]);
    const text = seen(page(input));
    expect(text).toContain('0 fixed · 1 left · 0 not checked');
    expect(text).toContain('left: still wrong');
    expect(text).not.toContain('broken');
  });
});

describe('the pull request part', () => {
  it('is plain text in columns', () => {
    const lines = buildPullRequestPart(report()).split('\n');
    const head = lines.findIndex((line) => line.startsWith('#'));
    const rows = lines.slice(head, head + 3);
    expect(rows[1]).toMatch(/^1 .*fixed: src\/ui\/Button\.css, wrong token$/);
    expect(rows[2]).toMatch(/^2 .*left: card is shared by 6 screens$/);
    expect(new Set([rows[0]!.indexOf('Result'), rows[1]!.indexOf('fixed'), rows[2]!.indexOf('left:')]).size).toBe(1);
    expect(lines.join('\n')).toContain('Not checked: text "Total"');
    expect(rows.join('')).not.toContain('|');
  });

  it('keeps a name with line breaks or great length inside its column', () => {
    const input = report();
    rename(input, `Pay\n# Heading\r${'x'.repeat(200)}`);
    const lines = buildPullRequestPart(input).split('\n');
    const row = lines.find((line) => line.startsWith('1  '));
    expect(row).toContain('Pay # Heading xx');
    expect(row!.length).toBeLessThan(260);
    expect(lines.some((line) => line.startsWith('# Heading'))).toBe(false);
  });
});

describe('a picture sheet', () => {
  it('puts the three pictures side by side at their own scale with a box on each', () => {
    const [sheet] = buildPictureSheets(report());
    expect(sheet!.name).toBe('1-checkout.png');
    const image = readSheet(sheet!.png);
    expect(image.width).toBeGreaterThanOrEqual(900);
    // Every column starts where its first pixel stands, and the filters of the source are undone.
    const starts = [10, 20, 30].map((red) => {
      for (let y = 0; y < image.height; y += 1) for (let x = 0; x < image.width; x += 1) if (image.at(x, y).join() === `${red},0,0`) return { x, y };
      throw new Error(`no column ${red}`);
    });
    expect(new Set(starts.map(({ y }) => y)).size).toBe(1);
    for (const [index, { x, y }] of starts.entries()) {
      expect(image.at(x + 299, y + 199)).toEqual([(index + 1) * 10, 0, 498 % 256]);
      const edge = image.at(x + BOX.x + BOX.width - 1, y + BOX.y + 20);
      expect(edge[0]).toBeGreaterThan(100);
      expect(image.at(x + BOX.x + 60, y + BOX.y + 30)[0]).toBe((index + 1) * 10);
    }
  });

  it('gives one sheet per entry state and keeps outside text out of its name', () => {
    const input = report();
    const entry = input.entries[0]!;
    input.entries.push({ ...entry, name: '../../Button', state: 'State=Hover, Size=M' });
    expect(buildPictureSheets(input).map((sheet) => sheet.name)).toEqual(['1-checkout.png', '2-button-state-hover-size-m.png']);
  });

  it('refuses a picture it cannot read', () => {
    const input = report();
    input.entries[0]!.pictures.before = { png: Buffer.from('not a picture'), origin: { x: 0, y: 0 } };
    expect(() => buildPictureSheets(input)).toThrow(/not a PNG/);
  });
});
