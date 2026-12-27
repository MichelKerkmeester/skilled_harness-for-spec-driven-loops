// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Component Use Tests
// ───────────────────────────────────────────────────────────────────
//
// Three pages that show an approved button of a library, one of them clean.
// Each planted fault has to end with its own cause, and a copy that looks
// right has to be found although every value on it matches.

import { describe, expect, it } from 'vitest';

import { checkComponentUse, componentChecksOnly, rootWriters } from '../factory/component-use.js';
import { parseDesignMap } from '../factory/design-map.js';
import { compareMeasurements } from '../factory/parity-compare.js';

import type { ComponentUse, ComponentUseInput, MeasuredState } from '../factory/component-use.js';
import type { DesignFile, FigmaLayer } from '../factory/design-figma.js';
import type { Comparison, MeasuredElement, StyleValues } from '../factory/parity-compare.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

type Rgb = readonly [number, number, number];

const WHITE: Rgb = [255, 255, 255];
const BLUE: Rgb = [0, 0, 255];
const RED: Rgb = [255, 0, 0];
const PAGES = ['Checkout', 'Cart', 'Terms'] as const;
const VARIANT = 'State=Default';
const DESKTOP = 1280;

const solid = ([r, g, b]: Rgb): unknown[] => [{ type: 'SOLID', color: { r: r / 255, g: g / 255, b: b / 255, a: 1 } }];

/** A button of 88 by 40 with a text in it, as Figma tells a variant and an instance of it. */
function button(id: string, type: string, x: number, label: string, more: Record<string, unknown> = {}): FigmaLayer {
  const text: FigmaLayer = {
    id: type === 'INSTANCE' ? `${id.startsWith('I') ? '' : 'I'}${id};5:22` : '5:22', name: 'Label', type: 'TEXT', characters: label, fills: solid(WHITE),
    absoluteBoundingBox: { x: x + 16, y: 24, width: 56, height: 24 },
    style: { fontFamily: 'Inter', fontWeight: 400, fontSize: 16, lineHeightPx: 24, textAutoResize: 'WIDTH_AND_HEIGHT' },
  };
  return {
    id, name: type === 'INSTANCE' ? 'Pay button' : VARIANT, type, fills: solid(BLUE), cornerRadius: 8,
    absoluteBoundingBox: { x, y: 16, width: 88, height: 40 }, children: [text], ...more,
  };
}

const OF_BUTTON = { components: { '9:1': { key: 'v1', name: VARIANT, componentSetId: '9:0' } }, componentSets: { '9:0': { key: 'set-button', name: 'Button' } } };

function files(): DesignFile[] {
  const file = (fileKey: string, nodes: DesignFile['nodes']): DesignFile => ({ fileKey, version: '1', lastModified: '2026-12-21', nodes });
  return [
    file('APP', Object.fromEntries(PAGES.map((name, at) => [`1:${at}`, {
      document: {
        id: `1:${at}`, name, type: 'FRAME', fills: solid(WHITE), absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 600 },
        children: [button(`2:${at}`, 'INSTANCE', 16, 'Pay now', { componentId: '9:1' })],
      },
      ...OF_BUTTON,
    }]))),
    file('LIB', {
      '5:20': {
        document: { id: '5:20', name: 'Button', type: 'COMPONENT_SET', children: [button('5:21', 'COMPONENT', 0, 'Button')] },
        components: { '5:21': { key: 'v1', name: VARIANT, componentSetId: '5:20' } }, componentSets: { '5:20': { key: 'set-button', name: 'Button' } },
      },
    }),
  ];
}

function entries(): Record<string, Record<string, unknown>> {
  return {
    ...Object.fromEntries(PAGES.map((name, at) => [name, {
      design: `https://www.figma.com/design/APP/App?node-id=1-${at}`, at: `app:/${name}`, parts: { 'Pay button': '[data-spot=pay]' },
    }])),
    Button: {
      design: 'https://www.figma.com/design/LIB/Library?node-id=5-20', root: '[data-part=button]', code: 'src/ui/Button.tsx',
      states: { [VARIANT]: { at: 'stories:button--primary' } },
    },
  };
}

const values = (background: Rgb): StyleValues => ({
  background: [...background, 255], border: { widths: [0, 0, 0, 0], color: [0, 0, 0, 255] }, radius: [8, 8, 8, 8], shadows: [], opacity: 1,
});

function elements(label: string): MeasuredElement[] {
  return [
    { id: 'body', kind: 'box', parent: null, box: { x: 0, y: 0, width: 400, height: 900 }, text: null, values: { ...values(WHITE), radius: [0, 0, 0, 0] } },
    { id: 'pay', kind: 'box', parent: 'body', box: { x: 16, y: 16, width: 88, height: 40 }, text: null, values: values(BLUE) },
    {
      id: 'label', kind: 'text', parent: 'pay', box: { x: 32, y: 24, width: 56, height: 24 }, text: label,
      values: { fontFamily: 'Inter', fontWeight: 400, fontSize: 16, lineHeight: 24, letterSpacing: 0, color: [255, 255, 255, 255], opacity: 1 },
    },
  ];
}

const state = (entry: string, variant: string | null = null): MeasuredState => ({
  entry, variant, viewport: DESKTOP,
  page: {
    rootId: 'body', scrollWidth: 400, elements: elements(variant === null ? 'Pay now' : 'Button'),
    matches: { '[data-part=button]': ['pay'], '[data-spot=pay]': ['pay'] },
  },
});

interface Scene {
  map: Record<string, Record<string, unknown>>;
  files: DesignFile[];
  pages: MeasuredState[];
  own: MeasuredState;
  isOwnChecked: boolean;
}

/** Three clean pages and the button alone. Each call builds new ones, so a test may plant a fault. */
const scene = (): Scene => ({ map: entries(), files: files(), pages: PAGES.map((name) => state(name)), own: state('Button', VARIANT), isOwnChecked: false });

function judge(one: Scene): ComponentUse {
  const map = parseDesignMap(JSON.stringify({ version: 1, entries: one.map }));
  if (!map.ok) throw new Error(map.detail);
  const input: ComponentUseInput = {
    map: map.value, files: one.files,
    checked: one.isOwnChecked ? [...one.pages, one.own] : one.pages, references: one.isOwnChecked ? [] : [one.own],
  };
  return checkComponentUse(input);
}

const comparisons = (use: ComponentUse): Comparison[] => use.entries.map(({ result }) => {
  if (!result.ok) throw new Error(`${result.reason}: ${result.detail ?? ''}`);
  return result.value;
});
const failing = (use: ComponentUse): string[] => comparisons(use).flatMap(({ checks }) => checks.filter(({ status }) => status === 'fail').map(({ id }) => id));
const causes = (use: ComponentUse): string[] => use.findings.map(({ entry, checkId, cause }) => `${entry} ${checkId} ${cause}`);
const found = (one: MeasuredState, id = 'pay'): MeasuredElement => {
  const element = one.page.elements.find((other) => other.id === id);
  if (element === undefined) throw new Error(id);
  return element;
};
const page = (one: Scene, at: number): MeasuredState => {
  const hit = one.pages[at];
  if (hit === undefined) throw new Error(String(at));
  return hit;
};
const makeCopy = (one: MeasuredState): void => { one.page.matches['[data-part=button]'] = []; };

// ───────────────────────────────────────────────────────────────────
// 2. USE AND CAUSE
// ───────────────────────────────────────────────────────────────────

describe('component use', () => {
  it('gives no finding on clean pages', () => {
    const use = judge(scene());
    expect(use.findings).toEqual([]);
    expect(comparisons(use).map(({ result, failed, layersMatched, layersTotal }) => [result, failed, layersMatched, layersTotal]))
      .toEqual(PAGES.map(() => ['aligned', 0, 3, 3]));
    expect(use.places.map(({ entry, use: how }) => `${entry} ${how}`)).toEqual(['Checkout used', 'Cart used', 'Terms used']);
    expect(use).toMatchObject({ approved: ['Button'], missing: [] });
  });

  it('finds a copy whose values all match', () => {
    const one = scene();
    makeCopy(page(one, 1));
    const use = judge(one);
    expect(failing(use)).toEqual(['2:1:component']);
    expect(causes(use)).toEqual(['Cart 2:1:component one-off']);
    expect(use.findings[0]).toMatchObject({ component: 'Button', code: ['src/ui/Button.tsx'], alsoOn: [] });
    expect(comparisons(use)[1]).toMatchObject({ result: 'differs', failed: 1, layersMatched: 2 });
    expect(comparisons(use)[1]?.checks.at(-1)).toMatchObject({ where: 'Pay button', property: 'component', design: 'Button', actual: 'copy' });
    expect(use.places[1]).toMatchObject({ entry: 'Cart', use: 'copied' });
  });

  it('counts a broken component once for three pages, and a restyled place for itself', () => {
    const one = scene();
    for (const each of [...one.pages, one.own]) found(each).values.radius = [12, 12, 12, 12];
    found(page(one, 2)).values.background = [0, 200, 0, 255];
    const use = judge(one);
    expect(causes(use)).toEqual(['Checkout 2:0:radius component-wrong', 'Terms 2:2:background used-wrong']);
    expect(use.findings[0]?.alsoOn).toEqual(['Cart', 'Terms']);
    expect(failing(use)).toEqual(['2:0:radius', '2:2:background']);
    // The page is still wrong, although its fault is counted on another one.
    expect(comparisons(use)[1]).toMatchObject({ result: 'differs', failed: 0, layersMatched: 2 });
    expect(use.places.map(({ use: how }) => how)).toEqual(['used', 'used', 'restyled']);
  });

  it('counts a place apart when its wrong value is another one than the component has', () => {
    const one = scene();
    for (const each of [...one.pages, one.own]) found(each).values.radius = [12, 12, 12, 12];
    // A fraction of a pixel is the same fault, and 20 px stays wrong after the component is repaired.
    found(page(one, 1)).values.radius = [12.02, 12.02, 12.02, 12.02];
    found(page(one, 2)).values.radius = [20, 20, 20, 20];
    const use = judge(one);
    expect(causes(use)).toEqual(['Checkout 2:0:radius component-wrong', 'Terms 2:2:radius component-wrong']);
    expect(use.findings.map(({ alsoOn }) => alsoOn)).toEqual([['Cart'], []]);

    const repaired = scene();
    found(page(repaired, 2)).values.radius = [20, 20, 20, 20];
    const [before, after] = [use, judge(repaired)].map((each) => comparisons(each)[2]);
    if (before === undefined || after === undefined) throw new Error('no comparison');
    expect(compareMeasurements(before, after).rows.filter(({ outcome }) => outcome !== 'same').map(({ id, outcome }) => `${id} ${outcome}`)).toEqual(['2:2:radius left']);
  });

  it('counts a broken component in its own entry when that is checked too', () => {
    const one = { ...scene(), isOwnChecked: true };
    for (const each of [...one.pages, one.own]) found(each).values.radius = [12, 12, 12, 12];
    const use = judge(one);
    expect(causes(use)).toEqual(['Button 5:21:radius component-wrong']);
    expect(use.findings[0]).toMatchObject({ state: VARIANT, alsoOn: [...PAGES] });
  });

  it('expects what the design itself changes on an instance', () => {
    const one = scene();
    const drawn = one.files[0]?.nodes['1:0']?.document.children?.[0];
    if (drawn !== undefined) drawn.fills = solid(RED);
    found(page(one, 0)).values.background = [...RED, 255];
    expect(judge(one).findings).toEqual([]);
  });

  it.each<[string, (one: Scene) => void]>([
    ['at another width', (one) => { page(one, 0).viewport = 390; }],
    ['in another theme', (one) => { Object.assign(one.map.Checkout ?? {}, { theme: 'dark' }); }],
    ['in another state', (one) => { Object.assign(one.map.Button ?? {}, { states: { [VARIANT]: { at: 'stories:button--primary', force: 'hover' } } }); }],
    ['not at all, because its root is not unique', (one) => { one.own.page.matches['[data-part=button]'] = ['pay', 'label']; }],
  ])('leaves the cause open when the component was measured %s', (_name, change) => {
    const one = scene();
    found(page(one, 0)).values.radius = [0, 0, 0, 0];
    change(one);
    const use = judge(one);
    expect(causes(use)).toEqual(['Checkout 2:0:radius unknown']);
    expect(failing(use)).toEqual(['2:0:radius']);
  });

  it('leaves the size and the place of an instance to the page', () => {
    const one = scene();
    Object.assign(found(page(one, 0)).box, { x: 26, height: 60 });
    const use = judge(one);
    expect(failing(use)).toEqual(expect.arrayContaining(['2:0:height', '2:0:left']));
    expect(use.findings.filter(({ checkId }) => checkId.startsWith('2:0:'))).toEqual([]);
  });

  it('ends a finding a person accepted, on the page and on the component', () => {
    const accepted = (part: string, property: string): unknown => ({ accepted: [{ part, property, why: 'agreed', by: 'Ann', on: '2026-12-22' }] });
    const one = scene();
    makeCopy(page(one, 0));
    Object.assign(one.map.Checkout ?? {}, accepted('Pay button', 'component'));
    for (const each of [page(one, 1), one.own]) found(each).values.radius = [12, 12, 12, 12];
    Object.assign(one.map.Button ?? {}, accepted(VARIANT, 'radius'));
    const use = judge(one);
    expect(use.findings).toEqual([]);
    expect(failing(use)).toEqual([]);
    expect(comparisons(use)[1]).toMatchObject({ result: 'aligned', layersMatched: 3 });
    expect(use.places[0]?.use).toBe('accepted');
  });

  it('judges an instance without a line in the map by the text in it', () => {
    const one = scene();
    for (const name of PAGES) delete one.map[name]?.parts;
    makeCopy(page(one, 1));
    // Without any pair there is nothing to judge it by.
    found(page(one, 2), 'label').text = 'Pay later';
    const use = judge(one);
    expect(use.places.map(({ use: how, reason }) => [how, reason])).toEqual([
      ['used', null], ['copied', null], ['not-judged', 'none of its layers is paired with the code'],
    ]);
    expect(comparisons(use).map(({ result }) => result)).toEqual(['incomplete', 'differs', 'incomplete']);
  });

  it('refuses a page whose capture did not look for the component', () => {
    const one = scene();
    page(one, 0).page.matches = { '[data-spot=pay]': ['pay'] };
    const use = judge(one);
    expect(use.entries[0]?.result).toEqual({ ok: false, reason: 'capture-invalid', detail: '[data-part=button] was not looked up' });
    expect(use.entries[1]?.result.ok).toBe(true);
  });

  it('shows a component of the same name as a hint, and names a set without a line in the map', () => {
    const one = scene();
    const sets = (at: number, about: unknown): void => { Object.assign(one.files[0]?.nodes[`1:${at}`] ?? {}, { componentSets: { '9:0': about } }); };
    sets(0, { key: 'another', name: 'Button' });
    sets(1, { key: 'chip', name: 'Chip' });
    makeCopy(page(one, 0));
    const use = judge(one);
    expect(use.findings).toEqual([]);
    expect(use.places).toMatchObject([{ entry: 'Checkout', use: 'not-judged' }, { entry: 'Terms', use: 'used' }]);
    expect(use.missing).toEqual(['Chip']);
  });

  it('blames the outer component for a copy of another one inside of it', () => {
    const one = scene();
    const card = (id: string, type: string, inner: string, more: Record<string, unknown> = {}): FigmaLayer => ({
      id, name: 'Card', type, fills: solid(WHITE), absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 300 },
      children: [button(inner, 'INSTANCE', 16, 'Pay now', { componentId: '9:1' })], ...more,
    });
    const about = { components: { ...OF_BUTTON.components, '7:1': { key: 'card', name: 'Card' } }, componentSets: OF_BUTTON.componentSets };
    for (const at of [0, 1]) {
      const top = one.files[0]?.nodes[`1:${at}`];
      if (top === undefined) throw new Error('no page');
      top.document.children = [card(`3:${at}`, 'INSTANCE', `I3:${at};7:2`, { componentId: '7:1' })];
      Object.assign(top, about);
    }
    Object.assign(one.files[1]?.nodes ?? {}, { '7:1': { document: card('7:1', 'COMPONENT', '7:2'), ...about } });
    one.map.Card = {
      design: 'https://www.figma.com/design/LIB/Library?node-id=7-1', root: '[data-part=card]', code: 'src/ui/Card.tsx',
      states: { Card: { at: 'stories:card' } }, parts: { 'Pay button': '[data-spot=pay]' },
    };
    const cardState = (entry: string, variant: string | null): MeasuredState => {
      const made = state(entry);
      made.variant = variant;
      made.page.elements.push({ id: 'card', kind: 'box', parent: 'body', box: { x: 0, y: 0, width: 400, height: 300 }, text: null, values: { ...values(WHITE), radius: [0, 0, 0, 0] } });
      found(made).parent = 'card';
      Object.assign(made.page.matches, { '[data-part=card]': ['card'], '[data-part=button]': [] });
      return made;
    };
    one.pages = [cardState('Checkout', null), cardState('Cart', null)];
    const references = [cardState('Card', 'Card'), one.own];
    const map = parseDesignMap(JSON.stringify({ version: 1, entries: one.map }));
    if (!map.ok) throw new Error(map.detail);
    const input = { map: map.value, files: one.files };
    const use = checkComponentUse({ ...input, checked: one.pages, references });
    expect(use.findings).toMatchObject([{ entry: 'Checkout', checkId: 'I3:0;7:2:component', cause: 'component-wrong', component: 'Card', alsoOn: ['Cart'] }]);
    const all = checkComponentUse({ ...input, checked: [...one.pages, ...references], references: [] });
    expect(all.findings).toMatchObject([{ entry: 'Card', checkId: '7:2:component', cause: 'one-off', component: 'Button', alsoOn: ['Checkout', 'Cart'] }]);
  });

  it('keeps only the checks about components for a list of component use', () => {
    const one = scene();
    makeCopy(page(one, 0));
    found(page(one, 0), 'body').values.background = [250, 0, 0, 255];
    const use = judge(one);
    const whole = comparisons(use)[0];
    if (whole === undefined) throw new Error('no comparison');
    expect(whole.failed).toBe(2);
    const only = componentChecksOnly(use, 'Checkout', null, whole);
    expect(only).toMatchObject({ result: 'differs', failed: 1 });
    expect(only.checks.map(({ id }) => id)).toEqual(['2:0:component']);
  });

  it('calls no place aligned whose component fault is counted on another entry', () => {
    const one = scene();
    for (const each of [page(one, 0), page(one, 1), one.own]) found(each).values.radius = [12, 12, 12, 12];
    const use = judge(one);
    const results = comparisons(use).map((each, at) => componentChecksOnly(use, PAGES[at] ?? '', null, each));
    expect(results.map(({ result, failed }) => [result, failed])).toEqual([['differs', 1], ['differs', 0], ['aligned', 0]]);
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. SOURCE FILES
// ───────────────────────────────────────────────────────────────────

describe('files that write the root of a component', () => {
  it('lists each file outside the component and none that only selects by it', () => {
    const map = parseDesignMap(JSON.stringify({ version: 1, entries: entries() }));
    if (!map.ok) throw new Error(map.detail);
    const sources = [
      { path: 'src/ui/Button.tsx', text: '<button data-part="button">' },
      { path: 'src/cart/Pay.tsx', text: "<a data-part={'button'}>" },
      { path: 'src/cart/props.ts', text: "{ 'data-part': 'button' }" },
      { path: 'src/cart/Group.tsx', text: '<div data-part="button-group">' },
      { path: 'src/cart/pay.css', text: '[data-part=button] { color: red }' },
    ];
    expect(rootWriters(map.value, sources)).toEqual([{ component: 'Button', path: 'src/cart/Pay.tsx' }, { component: 'Button', path: 'src/cart/props.ts' }]);
  });

  it('reads a file and a selector with a long run of spaces without a long wait', () => {
    const spaces = ' '.repeat(40_000);
    const start = performance.now();
    const map = parseDesignMap(JSON.stringify({ version: 1, entries: entries() }));
    if (!map.ok) throw new Error(map.detail);
    expect(rootWriters(map.value, [{ path: 'src/cart/Pay.tsx', text: `<a data-part=${spaces}>` }])).toEqual([]);
    const odd = parseDesignMap(JSON.stringify({ version: 1, entries: { Button: { ...entries().Button, root: `[data-part=${' '.repeat(1500)}` } } }));
    if (!odd.ok) throw new Error(odd.detail);
    expect(rootWriters(odd.value, [])).toEqual([]);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
