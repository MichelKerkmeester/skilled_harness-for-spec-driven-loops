// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Parity Compare Tests
// ───────────────────────────────────────────────────────────────────
//
// One clean page and one planted fault per compared property. A fault that is
// not found and a finding on the clean page both fail. The rest proves what
// keeps a result honest: unjudged parts, lost measurements and checks that are
// only reported.

import { describe, expect, it } from 'vitest';

import { compareEntry, compareMeasurements, readDesignFrame, reportOnlyChecks, verdict } from '../factory/parity-compare.js';

import type { FigmaLayer } from '../factory/design-figma.js';
import type { Box, CompareEntry, Comparison, DesignFrame, DesignLayer, MeasuredElement, MeasuredPage, StyleValues } from '../factory/parity-compare.js';

const WHITE = [255, 255, 255, 255] as const;
const INK = [20, 20, 20, 255] as const;
const NONE = [0, 0, 0, 0] as const;

const box = (x: number, y: number, width: number, height: number): Box => ({ x, y, width, height });

const textStyle = (): StyleValues => ({
  fontFamily: 'Inter', fontWeight: 400, fontSize: 16, lineHeight: 24, letterSpacing: 0, color: INK, opacity: 1,
});

const boxStyle = (): StyleValues => ({
  background: WHITE,
  border: { widths: [1, 1, 1, 1], color: INK },
  radius: [8, 8, 8, 8],
  shadows: [{ inset: false, x: 0, y: 2, blur: 4, spread: 0, color: [0, 0, 0, 64] }],
  opacity: 1,
});

interface Page {
  entry: CompareEntry;
  design: DesignFrame;
  code: MeasuredPage;
}

const layer = (id: string, kind: DesignLayer['kind'], parent: string | null, at: Box, more: Partial<DesignLayer> = {}): DesignLayer => ({
  id, name: id, kind, parent, box: at, text: null, isSizedByText: kind === 'text', values: kind === 'text' ? textStyle() : kind === 'box' ? boxStyle() : {}, ...more,
});

const element = (id: string, kind: MeasuredElement['kind'], parent: string | null, at: Box, more: Partial<MeasuredElement> = {}): MeasuredElement => ({
  id, kind, parent, box: at, text: null, values: kind === 'text' ? textStyle() : kind === 'box' ? boxStyle() : {}, ...more,
});

/** A page whose code matches its design. Each call builds a new one, so a test may plant a fault in it. */
function cleanPage(): Page {
  return {
    entry: {
      kind: 'page', root: null, parts: { Card: '[data-part=card]', 'Pay button': '[data-part=pay]' },
      fonts: { Inter: ['__Inter_a1b2c3'] }, accepted: [],
    },
    design: {
      width: 400,
      layers: [
        layer('Page', 'box', null, box(0, 0, 400, 600), { values: { background: WHITE } }),
        layer('Card', 'box', 'Page', box(16, 16, 368, 124)),
        layer('Title', 'text', 'Card', box(32, 32, 80, 24), { text: 'Checkout' }),
        layer('Pay button', 'box', 'Card', box(32, 76, 88, 40), { isSizedByText: true }),
        layer('Pay label', 'text', 'Pay button', box(48, 84, 56, 24), { text: 'Pay now' }),
        layer('Help', 'text', 'Card', box(136, 84, 40, 24), { text: 'Help' }),
      ],
    },
    code: {
      rootId: 'body', scrollWidth: 400,
      matches: { '[data-part=card]': ['card'], '[data-part=pay]': ['pay'] },
      elements: [
        element('body', 'box', null, box(0, 0, 400, 900), { values: { background: WHITE } }),
        element('card', 'box', 'body', box(16, 16, 368, 124)),
        element('t1', 'text', 'card', box(32, 32, 80, 24), { text: 'Checkout' }),
        element('pay', 'box', 'card', box(32, 76, 88, 40)),
        element('t2', 'text', 'pay', box(48, 84, 56, 24), { text: 'Pay now' }),
        element('t3', 'text', 'card', box(136, 84, 40, 24), { text: 'Help' }),
      ],
    },
  };
}

function compare(page: Page): Comparison {
  const result = compareEntry(page.entry, page.design, page.code);
  if (!result.ok) throw new Error(`${result.reason}: ${result.detail ?? ''}`);
  return result.value;
}

const found = (page: Page, id: string): MeasuredElement => {
  const hit = page.code.elements.find((entry) => entry.id === id);
  if (hit === undefined) throw new Error(id);
  return hit;
};
const drawn = (page: Page, id: string): DesignLayer => {
  const hit = page.design.layers.find((entry) => entry.id === id);
  if (hit === undefined) throw new Error(id);
  return hit;
};
const failing = (comparison: Comparison): string[] => comparison.checks.filter((check) => check.status === 'fail').map((check) => check.id);

const plant = (id: string, values: Partial<StyleValues>) => (page: Page): void => {
  Object.assign(found(page, id).values, values);
};
const move = (id: string, change: Partial<Box>) => (page: Page): void => {
  Object.assign(found(page, id).box, change);
};

describe('a comparison', () => {
  it('gives no finding on the clean page', () => {
    const comparison = compare(cleanPage());
    expect(failing(comparison)).toEqual([]);
    expect(comparison).toMatchObject({ result: 'aligned', gaps: [], failed: 0, layersMatched: 6, layersTotal: 6 });
  });

  it.each<[string, (page: Page) => void, string[]]>([
    ['font family', plant('t1', { fontFamily: 'Arial, sans-serif' }), ['Title:font family']],
    ['font weight', plant('t1', { fontWeight: 500 }), ['Title:font weight']],
    ['font size', plant('t1', { fontSize: 17 }), ['Title:font size']],
    ['line height', plant('t1', { lineHeight: 24.6 }), ['Title:line height']],
    ['letter spacing', plant('t1', { letterSpacing: 0.2 }), ['Title:letter spacing']],
    ['text colour', plant('t1', { color: [22, 20, 20, 255] }), ['Title:colour']],
    ['background', plant('card', { background: [255, 255, 250, 255] }), ['Card:background']],
    ['border width', plant('card', { border: { widths: [1, 1, 2, 1], color: INK } }), ['Card:border']],
    ['border colour', plant('card', { border: { widths: [1, 1, 1, 1], color: WHITE } }), ['Card:border']],
    ['radius', plant('card', { radius: [8, 8, 8, 12] }), ['Card:radius']],
    ['shadow', plant('card', { shadows: [] }), ['Card:shadow']],
    ['opacity', plant('card', { opacity: 0.9 }), ['Card:opacity']],
    ['fixed height', move('pay', { height: 42 }), ['Pay button:height']],
    ['a text that breaks into two lines', move('t1', { height: 48 }), ['Title:height', 'Pay button:above']],
    ['the inner distance of a box sized by its text', move('pay', { width: 94 }), ['Pay label:right']],
    ['distance from an edge', move('t1', { x: 36 }), ['Title:left']],
    ['gap between boxes', move('t3', { x: 140 }), ['Help:left']],
    ['sideways overflow', (page) => { page.code.scrollWidth = 412; }, ['page:overflow']],
    ['a missing mapped part', (page) => { page.code.matches['[data-part=pay]'] = []; }, ['Pay button:present']],
    ['the text of a mapped part', (page) => {
      page.entry.parts['Pay label'] = '[data-part=label]';
      page.code.matches['[data-part=label]'] = ['pay'];
      found(page, 't2').text = 'Pay later';
    }, ['Pay label:text']],
  ])('finds a planted fault in %s', (_name, fault, expected) => {
    const page = cleanPage();
    fault(page);
    const comparison = compare(page);
    expect(failing(comparison).sort()).toEqual([...expected].sort());
    expect(comparison.result).toBe('differs');
  });

  it('accepts a difference inside its tolerance', () => {
    const page = cleanPage();
    plant('t1', { lineHeight: 24.5, letterSpacing: 0.1, color: [21, 19, 20, 254], fontFamily: '"__Inter_a1b2c3", sans-serif' })(page);
    move('t1', { x: 33 })(page);
    expect(failing(compare(page))).toEqual([]);
  });

  it('reads two ways of writing the same look as equal', () => {
    const page = cleanPage();
    Object.assign(drawn(page, 'Pay button').values, { radius: [999, 999, 999, 999], border: { widths: [0, 0, 0, 0], color: INK }, background: NONE, shadows: [] });
    plant('pay', {
      radius: [20, 20, 20, 20], border: { widths: [0, 0, 0, 0], color: WHITE }, background: [255, 255, 255, 0],
      shadows: [{ inset: false, x: 0, y: 0, blur: 0, spread: 0, color: NONE }],
    })(page);
    expect(failing(compare(page))).toEqual([]);
  });

  it('shows the width of a box sized by its text and never fails it', () => {
    const page = cleanPage();
    // The label is 3 px wider in this font, so the button grows and pushes what stands beside it.
    move('t2', { width: 59 })(page);
    move('pay', { width: 91 })(page);
    move('t3', { x: 139 })(page);
    const comparison = compare(page);
    expect(failing(comparison)).toEqual([]);
    expect(comparison.checks.find((check) => check.id === 'Pay button:width')).toMatchObject({ status: 'shown', design: '88 px', actual: '91 px' });
  });

  it('fails the fixed width of a box', () => {
    const page = cleanPage();
    move('card', { width: 360 })(page);
    expect(failing(compare(page))).toContain('Card:width');
  });

  it('ends a finding a person accepted', () => {
    const page = cleanPage();
    page.entry.accepted = [{ part: 'Card', property: 'radius' }];
    plant('card', { radius: [0, 0, 0, 0] })(page);
    const comparison = compare(page);
    expect(comparison).toMatchObject({ result: 'aligned', failed: 0 });
    expect(comparison.checks.find((check) => check.id === 'Card:radius')?.status).toBe('accepted');
  });

  it('measures a component from its own root and compares its outer size', () => {
    const page = cleanPage();
    page.entry = { kind: 'component', root: '[data-part=pay]', parts: {}, fonts: {}, accepted: [] };
    page.design.layers = [
      { ...drawn(page, 'Pay button'), parent: null, box: box(0, 0, 88, 40) },
      { ...drawn(page, 'Pay label'), box: box(16, 8, 56, 24) },
    ];
    expect(compare(page)).toMatchObject({ result: 'aligned', layersTotal: 2, gaps: [] });
    move('pay', { height: 44 })(page);
    expect(failing(compare(page))).toEqual(['Pay button:height']);
  });

  it.each<[string, (page: Page) => void]>([
    ['a part that matches two elements', (page) => { page.code.matches['[data-part=card]'] = ['card', 'pay']; }],
    ['a root that matches nothing', (page) => { page.entry.root = '[data-part=gone]'; }],
  ])('refuses %s', (_name, fault) => {
    const page = cleanPage();
    fault(page);
    expect(compareEntry(page.entry, page.design, page.code)).toMatchObject({ ok: false, reason: 'selector-not-unique' });
  });
});

describe('the meaning of aligned', () => {
  it('stays incomplete with an image nobody judged', () => {
    const page = cleanPage();
    page.design.layers.push(layer('Lock icon', 'image', 'Card', box(340, 32, 20, 20)));
    const comparison = compare(page);
    expect(comparison).toMatchObject({ result: 'incomplete', failed: 0, layersMatched: 6, layersTotal: 7 });
    expect(comparison.gaps).toMatchObject([{ where: 'Lock icon', kind: 'image' }]);
  });

  it('stays incomplete with an unmatched container, and a guess about it changes no score', () => {
    const page = cleanPage();
    page.entry.parts = { Card: '[data-part=card]' };
    plant('pay', { radius: [2, 2, 2, 2] })(page);
    const comparison = compare(page);
    expect(comparison).toMatchObject({ result: 'incomplete', failed: 0 });
    expect(comparison.gaps).toMatchObject([{ where: 'Pay button', kind: 'container' }]);
    expect(comparison.guesses.map((guess) => [guess.where, guess.property])).toEqual([['Pay button', 'radius']]);
  });

  it('stays incomplete with visible text the design does not have', () => {
    const page = cleanPage();
    page.code.elements.push(element('banner', 'text', 'body', box(0, 300, 90, 24), { text: 'Sale today' }));
    expect(compare(page)).toMatchObject({ result: 'incomplete', failed: 0, gaps: [{ where: 'Sale today', kind: 'extra-text' }] });
  });

  it('stays incomplete with a text that occurs twice', () => {
    const page = cleanPage();
    page.code.elements.push(element('again', 'text', 'body', box(0, 300, 40, 24), { text: 'Help' }));
    const comparison = compare(page);
    expect(comparison.result).toBe('incomplete');
    expect(comparison.gaps.map((gap) => gap.kind).sort()).toEqual(['extra-text', 'text']);
  });

  it('stays incomplete with a value one side could not reduce to a plain one', () => {
    const page = cleanPage();
    plant('card', { background: null })(page);
    expect(compare(page)).toMatchObject({ result: 'incomplete', failed: 0, gaps: [{ where: 'Card', kind: 'value' }] });
  });

  it.each<[string, Partial<MeasuredElement>]>([
    ['a wrapper that fades what is in it', { values: { background: [0, 0, 0, 0], opacity: 0.3 } }],
    ['a coloured box', { values: { background: INK, opacity: 1 } }],
    ['a picture', { kind: 'image', values: {} }],
  ])('stays incomplete with %s the design does not have', (_name, more) => {
    const page = cleanPage();
    page.code.elements.push(element('extra', 'box', 'body', box(0, 0, 400, 600), more));
    found(page, 'card').parent = 'extra';
    const comparison = compare(page);
    expect(comparison).toMatchObject({ result: 'incomplete', failed: 0 });
    expect(comparison.gaps.map((gap) => gap.id)).toEqual(['extra-drawing']);
  });

  it('is aligned with a wrapper that changes nothing a person sees', () => {
    const page = cleanPage();
    page.code.elements.push(element('wrapper', 'box', 'body', box(0, 0, 400, 600), { values: { background: WHITE, opacity: 1, shadows: [] } }));
    found(page, 'card').parent = 'wrapper';
    expect(compare(page)).toMatchObject({ result: 'aligned', gaps: [] });
  });

  it('differs as soon as one check from another source fails', () => {
    const comparison = compare(cleanPage());
    const copy = { id: 'Pay button:component', where: 'Pay button', property: 'component', design: 'Button', actual: 'copy', status: 'fail' as const, designBox: null, actualBox: null };
    expect(verdict([...comparison.checks, copy], comparison.gaps)).toBe('differs');
  });
});

describe('a lost measurement', () => {
  const broken = (): Page => {
    const page = cleanPage();
    plant('t3', { fontSize: 14, fontWeight: 700, color: WHITE })(page);
    return page;
  };

  it.each<[string, (page: Page) => void]>([
    ['deletes', (page) => { page.code.elements = page.code.elements.filter((entry) => entry.id !== 't3'); }],
    ['rewords', (page) => { found(page, 't3').text = 'Support'; }],
    ['repeats', (page) => { page.code.elements.push({ ...found(page, 't3'), id: 'again' }); }],
  ])('counts as failed when a round %s the text', (_name, cheat) => {
    const after = broken();
    cheat(after);
    const round = compareMeasurements(compare(broken()), compare(after));
    const rows = round.rows.filter((row) => ['Help:font size', 'Help:font weight', 'Help:colour'].includes(row.id));
    expect(rows.map((row) => [row.outcome, row.isLost])).toEqual([['left', true], ['left', true], ['left', true]]);
    expect(round.isBetter).toBe(false);
  });

  it('calls a check fixed when both sides were measured', () => {
    const round = compareMeasurements(compare(broken()), compare(cleanPage()));
    expect(round.rows.filter((row) => row.outcome === 'fixed')).toHaveLength(3);
    expect(round).toMatchObject({ failedBefore: 3, failedAfter: 0, isBetter: true });
  });

  it('calls a missing part fixed when a round brings it back', () => {
    const before = cleanPage();
    before.code.matches['[data-part=pay]'] = [];
    const round = compareMeasurements(compare(before), compare(cleanPage()));
    expect(round.rows.find((row) => row.id === 'Pay button:present')?.outcome).toBe('fixed');
    // What stood beside or in the missing part is measured from another edge now, which is no loss.
    expect(round.rows.filter((row) => row.isLost)).toEqual([]);
    expect(round).toMatchObject({ failedAfter: 0, isBetter: true });
  });

  it('refuses a round that breaks what was right, also when fewer checks fail', () => {
    const after = cleanPage();
    plant('card', { radius: [0, 0, 0, 0] })(after);
    const round = compareMeasurements(compare(broken()), compare(after));
    expect(round).toMatchObject({ failedBefore: 3, failedAfter: 1, isBetter: false });
    expect(round.rows.find((row) => row.id === 'Card:radius')?.outcome).toBe('broken');
  });

  it('refuses a round that adds visible text of its own', () => {
    const after = cleanPage();
    after.code.elements.push(element('banner', 'text', 'body', box(0, 300, 90, 24), { text: 'Sale today' }));
    expect(compareMeasurements(compare(broken()), compare(after)).isBetter).toBe(false);
  });

  it('counts a check only the later measurement has as new, with nothing before it', () => {
    // The part was not in the map before, so no check of it was measured then.
    const before = cleanPage();
    before.entry.parts = { Card: '[data-part=card]' };
    const round = compareMeasurements(compare(before), compare(cleanPage()));
    expect(round.rows.find((row) => row.id === 'Pay button:present')).toMatchObject({
      before: null, after: { status: 'pass' }, outcome: 'new', isLost: false,
    });
  });
});

describe('the report only checks', () => {
  const input = () => ({
    kind: 'page' as const,
    frameWidth: 400,
    texts: [
      { where: 'Terms', color: [148, 148, 148, 255] as const, backdrop: WHITE, fontSize: 16, fontWeight: 400 },
      { where: 'Heading', color: [148, 148, 148, 255] as const, backdrop: WHITE, fontSize: 24, fontWeight: 400 },
      { where: 'Over photo', color: INK, backdrop: null, fontSize: 16, fontWeight: 400 },
    ],
    focus: { stops: [{ where: 'Back', isPictureEqual: true, areStylesEqual: true }, { where: 'Next', isPictureEqual: false, areStylesEqual: true }], leftOut: 3 },
    widths: [{ width: 320, scrollWidth: 344 }, { width: 1920, scrollWidth: 1920 }],
  });

  it('report only low contrast, a focus nobody sees and sideways overflow', () => {
    const result = reportOnlyChecks(input());
    expect(result.findings).toEqual([
      { kind: 'contrast', where: 'Terms', value: '3.0 to 1' },
      { kind: 'focus', where: 'Back', value: 'no visible focus' },
      { kind: 'overflow', where: '320 px', value: '24 px too wide' },
    ]);
    expect(result.notChecked).toEqual([
      'contrast on "Over photo" (no solid background)',
      'visible focus on 3 more elements',
    ]);
  });

  it('report only leaves out the width the frame already has', () => {
    const result = reportOnlyChecks({ ...input(), frameWidth: 320 });
    expect(result.findings.some((finding) => finding.kind === 'overflow')).toBe(false);
    expect(result.notChecked).toContain('overflow at 320 px (the frame has that width)');
  });

  it('report only names what could not be measured', () => {
    const result = reportOnlyChecks({ ...input(), texts: [], focus: null, widths: [{ width: 320, scrollWidth: null }] });
    expect(result).toEqual({ findings: [], notChecked: ['visible focus (it could not be measured)', 'overflow at 320 px (it could not be measured)'] });
  });

  it('report only never reaches the score', () => {
    const page = cleanPage();
    // White on white cannot be read, and as it is what the design says it is still no difference.
    drawn(page, 'Title').values.color = WHITE;
    plant('t1', { color: WHITE })(page);
    const findings = reportOnlyChecks({ ...input(), texts: [{ where: 'Checkout', color: WHITE, backdrop: WHITE, fontSize: 16, fontWeight: 400 }] }).findings;
    expect(findings[0]).toEqual({ kind: 'contrast', where: 'Checkout', value: '1.0 to 1' });
    expect(compare(page)).toMatchObject({ result: 'aligned', failed: 0 });
  });

  it('report only skips a component', () => {
    expect(reportOnlyChecks({ ...input(), kind: 'component' })).toEqual({ findings: [], notChecked: [] });
  });
});

describe('the frozen design', () => {
  const paint = (value: number, more: Record<string, unknown> = {}): Record<string, unknown> => ({ type: 'SOLID', color: { r: value, g: value, b: value, a: 1 }, ...more });
  const figma = (name: string, type: string, at: Box, more: Record<string, unknown> = {}): FigmaLayer => ({ id: name, name, type, absoluteBoundingBox: at, ...more });
  const figmaText = (name: string, at: Box, characters: string, more: Record<string, unknown> = {}): FigmaLayer => figma(name, 'TEXT', at, {
    characters, fills: [paint(20 / 255)],
    style: { fontFamily: 'Inter', fontWeight: 400, fontSize: 16, lineHeightPx: 24, letterSpacing: 0, textAutoResize: 'WIDTH_AND_HEIGHT' }, ...more,
  });
  const look = {
    fills: [paint(1)], strokes: [paint(20 / 255)], strokeWeight: 1, strokeAlign: 'INSIDE', cornerRadius: 8,
    effects: [{ type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 64 / 255 }, offset: { x: 0, y: 2 }, radius: 4 }],
  };
  /** The clean page as Figma answers it, at another place on its canvas and with wrappers and hidden layers. */
  const clean = (): FigmaLayer => figma('Page', 'FRAME', box(1000, 500, 400, 600), {
    fills: [paint(1)],
    children: [
      figma('Card', 'FRAME', box(1016, 516, 368, 124), {
        ...look,
        children: [
          figmaText('Title', box(1032, 532, 80, 24), 'Checkout'),
          figma('Old', 'FRAME', box(0, 0, 9, 9), { visible: false, fills: [paint(0)] }),
          figma('Row', 'GROUP', box(1032, 576, 144, 40), {
            children: [
              figma('Pay button', 'INSTANCE', box(1032, 576, 88, 40), { ...look, layoutSizingHorizontal: 'HUG', children: [figmaText('Pay label', box(1048, 584, 56, 24), 'Pay now')] }),
              figmaText('Help', box(1136, 584, 40, 24), 'Help'),
            ],
          }),
        ],
      }),
    ],
  });
  const read = (node: FigmaLayer, parts: Record<string, string> = {}): DesignFrame => {
    const frame = readDesignFrame(node, parts);
    if (!frame.ok) throw new Error(frame.reason);
    return frame.value;
  };
  const only = (more: Record<string, unknown>, type = 'FRAME'): DesignLayer => {
    const layers = read(figma('Page', 'FRAME', box(0, 0, 400, 600), { children: [figma('One', type, box(10, 10, 100, 40), more)] })).layers;
    if (layers[1] === undefined) throw new Error('no layer');
    return layers[1];
  };

  it('is aligned with the clean page without a wrapper that draws nothing', () => {
    const page = cleanPage();
    page.design = read(clean(), page.entry.parts);
    expect(page.design.layers.map((one) => [one.name, one.parent])).toEqual([
      ['Page', null], ['Card', 'Page'], ['Title', 'Card'], ['Pay button', 'Card'], ['Pay label', 'Pay button'], ['Help', 'Card'],
    ]);
    expect(drawn(page, 'Pay button').isSizedByText).toBe(true);
    // The page of this test has no border, radius or shadow in its measured values, and the frame has none in the design.
    Object.assign(found(page, 'body').values, boxStyle(), { border: { widths: [0, 0, 0, 0], color: NONE }, radius: [0, 0, 0, 0], shadows: [] });
    const result = compare(page);
    expect(failing(result)).toEqual([]);
    expect(result.gaps).toEqual([]);
    expect(result.result).toBe('aligned');
  });

  it('keeps a wrapper the map names', () => {
    expect(read(clean(), { Row: '[data-part=row]' }).layers.find((one) => one.name === 'Help')?.parent).toBe('Row');
  });

  it('reads an icon and a photo as one image each', () => {
    const icon = only({ children: [figma('Line', 'VECTOR', box(10, 10, 5, 5)), figma('Dot', 'ELLIPSE', box(10, 10, 5, 5))] });
    expect(icon).toMatchObject({ name: 'One', kind: 'image' });
    expect(only({ fills: [{ type: 'IMAGE' }] }, 'RECTANGLE').kind).toBe('image');
  });

  it.each<[string, Record<string, unknown>, keyof StyleValues]>([
    ['a gradient', { fills: [{ type: 'GRADIENT_LINEAR' }] }, 'background'],
    ['two paints', { fills: [paint(1), paint(0, { opacity: 0.5 })] }, 'background'],
    ['a dashed line', { strokes: [paint(0)], strokeWeight: 1, strokeDashes: [4, 4] }, 'border'],
    ['a blur', { effects: [{ type: 'BACKGROUND_BLUR', radius: 8 }] }, 'shadows'],
    ['a blend mode', { fills: [paint(1)], blendMode: 'MULTIPLY' }, 'opacity'],
  ])('leaves %s unjudged', (_name, more, key) => {
    expect(only(more).values[key]).toBeNull();
  });

  it('counts a border outside the layer to its box, as the browser does', () => {
    const layerOutside = only({ strokes: [paint(0)], strokeWeight: 2, strokeAlign: 'OUTSIDE', cornerRadius: 8 });
    expect(layerOutside.box).toEqual(box(8, 8, 104, 44));
    expect(layerOutside.values.radius).toEqual([10, 10, 10, 10]);
  });

  it('multiplies the opacity of a paint with that of its colour', () => {
    expect(only({ fills: [paint(1, { opacity: 0.5 })] }).values.background).toEqual([255, 255, 255, 127.5]);
  });

  it('has no single value where a part of a text looks different', () => {
    const text = only({ characters: 'Pay now', characterStyleOverrides: [3, 3], styleOverrideTable: { 3: { fontWeight: 700 } }, style: { fontWeight: 400, fontSize: 16 } }, 'TEXT');
    expect(text.values).toMatchObject({ fontWeight: null, fontSize: 16 });
  });

  it('shows letters as they are drawn and measures only the lines they fill', () => {
    const text = only({
      characters: 'Pay now', absoluteRenderBounds: box(81, 24, 28, 12),
      style: { fontSize: 16, lineHeightPx: 20, textCase: 'UPPER', textAlignHorizontal: 'RIGHT', textAlignVertical: 'CENTER' },
    }, 'TEXT');
    expect(text.text).toBe('PAY NOW');
    expect(text.box).toEqual(box(82, 20, 28, 20));
  });

  it('refuses a layer without a box and names it', () => {
    expect(readDesignFrame({ id: '1', name: 'Broken', type: 'FRAME', absoluteBoundingBox: null }, {})).toEqual({ ok: false, reason: 'design-unreadable', detail: 'Broken has no box' });
  });
});
