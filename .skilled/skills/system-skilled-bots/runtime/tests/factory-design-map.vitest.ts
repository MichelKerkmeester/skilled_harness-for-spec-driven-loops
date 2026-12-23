// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Design Map Tests
// ───────────────────────────────────────────────────────────────────
//
// The map with one page, one screen and one component set, the links it
// holds, each refusal by the dotted name of its field and the changes a branch
// makes to the map.

import { describe, expect, it } from 'vitest';

import {
  approvedComponents, componentChanges, designMapChanges, entriesShowing, parseDesignMap, parseFigmaLink, uncheckedVariants,
} from '../factory/design-map.js';

import type { DesignFile, FigmaAnswer, FigmaLayer } from '../factory/design-figma.js';
import type { DesignMap } from '../factory/design-map.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

type Entry = Record<string, unknown>;

function entries(): Record<string, Entry> {
  return {
    Checkout: { design: 'https://www.figma.com/design/KEY/App?node-id=12-340', at: 'app:/checkout?fixture=design' },
    'Checkout, card refused': { design: 'https://www.figma.com/design/KEY/App?node-id=12-341', at: 'app:/checkout?fixture=refused', theme: 'dark' },
    Button: {
      design: 'https://www.figma.com/design/LIB/Library?node-id=5-20',
      root: '[data-part=button]',
      code: 'src/ui/Button.tsx',
      states: {
        'State=Default, Size=M': { at: 'stories:button--primary' },
        'State=Hover, Size=M': { at: 'stories:button--primary', force: 'hover' },
      },
      parts: { Icon: '[data-part=icon]' },
      fonts: { Inter: ['__Inter_a1b2c3'] },
      accepted: [{ part: 'Icon', property: 'width', why: 'Icon set is 20 px', by: 'Ann', on: '2026-12-22' }],
    },
  };
}

function text(given: unknown): string {
  return JSON.stringify({ version: 1, entries: given });
}

function parsed(given: Record<string, Entry> = entries()): DesignMap {
  const map = parseDesignMap(text(given));
  if (!map.ok) throw new Error(`${map.reason}: ${map.detail}`);
  return map.value;
}

/** The map with fields of one entry replaced. An undefined value takes the field away. */
function withFields(name: string, fields: Entry): Record<string, Entry> {
  const all = entries();
  return { ...all, [name]: { ...all[name], ...fields } };
}

// ───────────────────────────────────────────────────────────────────
// 2. PARSER
// ───────────────────────────────────────────────────────────────────

describe('parseDesignMap', () => {
  it('reads a page, a screen and a component set', () => {
    const [page, screen, button] = parsed().entries;
    expect(page).toEqual({
      name: 'Checkout',
      kind: 'frame',
      design: { fileKey: 'KEY', nodeId: '12:340' },
      theme: 'light',
      root: null,
      code: null,
      states: [{ variant: null, at: { preview: 'app', address: '/checkout?fixture=design' }, force: null }],
      parts: [],
      fonts: [],
      accepted: [],
    });
    expect(screen).toMatchObject({ kind: 'frame', design: { nodeId: '12:341' }, theme: 'dark' });
    expect(button).toMatchObject({
      kind: 'component',
      design: { fileKey: 'LIB', nodeId: '5:20' },
      root: '[data-part=button]',
      code: 'src/ui/Button.tsx',
      states: [
        { variant: 'State=Default, Size=M', at: { preview: 'stories', address: 'button--primary' }, force: null },
        { variant: 'State=Hover, Size=M', at: { preview: 'stories', address: 'button--primary' }, force: 'hover' },
      ],
      parts: [{ layer: 'Icon', selector: '[data-part=icon]' }],
      fonts: [{ family: 'Inter', names: ['__Inter_a1b2c3'] }],
      accepted: [{ part: 'Icon', property: 'width', why: 'Icon set is 20 px', by: 'Ann', on: '2026-12-22' }],
    });
  });

  it.each<[string, Record<string, Entry>, string, string]>([
    ['a misspelled field', withFields('Checkout', { them: 'dark' }), 'unknown-key', 'entries.Checkout.them'],
    ['a missing design', withFields('Checkout', { design: undefined }), 'field-missing', 'entries.Checkout.design'],
    ['a link without a node', withFields('Checkout', { design: 'https://www.figma.com/design/KEY/App' }), 'field-invalid', 'entries.Checkout.design'],
    ['neither an address nor states', withFields('Checkout', { at: undefined }), 'field-missing', 'entries.Checkout.at'],
    ['an address beside states', withFields('Button', { at: 'app:/x' }), 'field-invalid', 'entries.Button.at'],
    ['a component without a state', withFields('Button', { states: {} }), 'field-invalid', 'entries.Button.states'],
    ['a state without an address', withFields('Button', { states: { 'Size=M': {} } }), 'field-missing', 'entries.Button.states.Size=M.at'],
    ['an address on another host', withFields('Checkout', { at: 'app://evil.example/' }), 'field-invalid', 'entries.Checkout.at'],
    ['another host behind a backslash', withFields('Checkout', { at: 'app:/\\\\evil.example/' }), 'field-invalid', 'entries.Checkout.at'],
    ['an unknown preview', withFields('Checkout', { at: 'https://example.com/' }), 'field-invalid', 'entries.Checkout.at'],
    ['a preview name with one letter too many', withFields('Checkout', { at: 'storiess' }), 'field-invalid', 'entries.Checkout.at'],
    ['a story id with a parameter', withFields('Checkout', { at: 'stories:button&args=x' }), 'field-invalid', 'entries.Checkout.at'],
    ['an unknown theme', withFields('Checkout', { theme: 'blue' }), 'field-invalid', 'entries.Checkout.theme'],
    ['an unknown forced state', withFields('Button', { states: { 'Size=M': { at: 'stories:a', force: 'active' } } }), 'field-invalid', 'entries.Button.states.Size=M.force'],
    ['a source outside the repository', withFields('Button', { code: '../Button.tsx' }), 'field-invalid', 'entries.Button.code'],
    ['an approved component nothing can find', withFields('Button', { root: undefined }), 'field-missing', 'entries.Button.root'],
    ['a source on a page', withFields('Checkout', { code: 'src/Checkout.tsx' }), 'field-invalid', 'entries.Checkout.code'],
    ['an empty selector', withFields('Button', { parts: { Icon: ' ' } }), 'field-invalid', 'entries.Button.parts.Icon'],
    ['a font without a name', withFields('Button', { fonts: { Inter: [] } }), 'field-invalid', 'entries.Button.fonts.Inter'],
    ['a deviation without a reason', withFields('Button', { accepted: [{ part: 'Icon', property: 'width', by: 'Ann', on: '2026-12-22' }] }), 'field-missing', 'entries.Button.accepted[0].why'],
    ['a day that does not exist', withFields('Button', { accepted: [{ part: 'Icon', property: 'width', why: 'x', by: 'Ann', on: '2026-02-30' }] }), 'field-invalid', 'entries.Button.accepted[0].on'],
  ])('refuses %s by name', (_label, given, reason, detail) => {
    expect(parseDesignMap(text(given))).toEqual({ ok: false, reason, detail });
  });

  it('refuses one deviation that is accepted twice', () => {
    const line = { part: 'Icon', property: 'width', why: 'x', by: 'Ann', on: '2026-12-22' };
    const given = withFields('Button', { accepted: [line, { ...line, why: 'y' }] });
    expect(parseDesignMap(text(given))).toEqual({ ok: false, reason: 'field-invalid', detail: 'entries.Button.accepted[1]' });
  });

  it('refuses text that is no JSON, another version and a list of entries', () => {
    expect(parseDesignMap('{')).toEqual({ ok: false, reason: 'design-map-unreadable', detail: 'not JSON' });
    expect(parseDesignMap('{"version":2,"entries":{}}')).toEqual({ ok: false, reason: 'field-invalid', detail: 'version' });
    expect(parseDesignMap('{"version":1,"entries":[]}')).toEqual({ ok: false, reason: 'field-invalid', detail: 'entries' });
  });

  it('keeps an entry named like a property every object has', () => {
    const map = parseDesignMap('{"version":1,"entries":{"__proto__":{"design":"https://www.figma.com/design/KEY/App?node-id=1-2","at":"app:/"}}}');
    expect(map).toMatchObject({ ok: true, value: { entries: [{ name: '__proto__' }] } });
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. LINKS
// ───────────────────────────────────────────────────────────────────

describe('parseFigmaLink', () => {
  it.each([
    ['a design link', 'https://www.figma.com/design/KEY/App?node-id=12-340&t=abc-1', 'KEY', '12:340'],
    ['an older file link', 'https://figma.com/file/KEY/App?node-id=12%3A340', 'KEY', '12:340'],
    ['a branch, which is a file of its own', 'https://www.figma.com/design/KEY/branch/BR4NCH/App?node-id=1-2', 'BR4NCH', '1:2'],
    ['a layer inside an instance', 'https://www.figma.com/design/KEY/App?node-id=I5-20%3B3-1', 'KEY', 'I5:20;3:1'],
  ])('reads %s', (_label, link, fileKey, nodeId) => {
    expect(parseFigmaLink(link)).toEqual({ fileKey, nodeId });
  });

  it.each([
    ['another host', 'https://www.figma.com.evil.example/design/KEY/App?node-id=1-2'],
    ['plain http', 'http://www.figma.com/design/KEY/App?node-id=1-2'],
    ['a board', 'https://www.figma.com/board/KEY/App?node-id=1-2'],
    ['a node id that is a path', 'https://www.figma.com/design/KEY/App?node-id=../../x'],
    ['no node', 'https://www.figma.com/design/KEY/App'],
    ['no link', 'Checkout'],
  ])('gives null for %s', (_label, link) => {
    expect(parseFigmaLink(link)).toBeNull();
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. VARIANTS AND CHANGES
// ───────────────────────────────────────────────────────────────────

describe('uncheckedVariants', () => {
  it('lists the variants of the design that have no line', () => {
    const button = parsed().entries[2];
    const drawn = ['State=Default, Size=M', 'State=Hover, Size=M', 'State=Disabled, Size=M'];
    expect(uncheckedVariants(button, drawn)).toEqual(['State=Disabled, Size=M']);
  });

  it('lists none for a page, whose frame is no variant', () => {
    expect(uncheckedVariants(parsed().entries[0], ['Checkout'])).toEqual([]);
  });
});

describe('designMapChanges', () => {
  it('finds none when only the order and the title in a link changed', () => {
    const { Button, ...rest } = entries();
    const moved = { Button, ...rest, Checkout: { ...rest.Checkout, design: 'https://www.figma.com/design/KEY/New-title?node-id=12-340' } };
    expect(designMapChanges(parsed(), parsed(moved))).toEqual([]);
  });

  it('names each changed field with both values, and each new and removed entry', () => {
    const after = withFields('Button', {
      root: '[data-part=btn]',
      states: { 'State=Default, Size=M': { at: 'stories:button--main' } },
      accepted: [{ part: 'Icon', property: 'width', why: 'It looks fine', by: 'Ann', on: '2026-12-22' }],
    });
    after.Cart = { design: 'https://www.figma.com/design/KEY/App?node-id=9-9', at: 'app:/cart' };
    delete after.Checkout;
    expect(designMapChanges(parsed(), parsed(after))).toEqual([
      { entry: 'Checkout', change: 'removed', fields: [] },
      {
        entry: 'Button',
        change: 'changed',
        fields: [
          { field: 'root', before: '[data-part=button]', after: '[data-part=btn]' },
          { field: 'states.State=Default, Size=M', before: 'stories:button--primary', after: 'stories:button--main' },
          { field: 'states.State=Hover, Size=M', before: 'stories:button--primary, hover', after: null },
          { field: 'accepted.Icon.width', before: 'Icon set is 20 px (Ann, 2026-12-22)', after: 'It looks fine (Ann, 2026-12-22)' },
        ],
      },
      { entry: 'Cart', change: 'added', fields: [] },
    ]);
  });

  it('counts every entry as added when there was no map', () => {
    expect(designMapChanges(null, parsed()).map(({ entry, change }) => [entry, change])).toEqual([
      ['Checkout', 'added'], ['Checkout, card refused', 'added'], ['Button', 'added'],
    ]);
  });
});

// ───────────────────────────────────────────────────────────────────
// 6. APPROVED COMPONENTS
// ───────────────────────────────────────────────────────────────────

describe('approved components', () => {
  const instance = (more: Record<string, unknown> = {}): FigmaLayer => ({ id: '2:1', name: 'Pay', type: 'INSTANCE', componentId: '9:1', ...more });
  const shows = (id: string, children: FigmaLayer[], key = 'set-button'): FigmaAnswer => ({
    document: { id, name: 'Page', type: 'FRAME', children },
    components: { '9:1': { key: 'v1', name: 'State=Default, Size=M', componentSetId: '9:0' } },
    componentSets: { '9:0': { key, name: key === 'set-button' ? 'Button' : 'Chip' } },
  });
  const library = (): FigmaAnswer => ({
    document: {
      id: '5:20', name: 'Button', type: 'COMPONENT_SET',
      children: ['State=Default, Size=M', 'State=Hover, Size=M'].map((name, at) => ({ id: `5:2${at + 1}`, name, type: 'COMPONENT' })),
    },
    components: {}, componentSets: { '5:20': { key: 'set-button', name: 'Button' } },
  });
  const frozen = (pages: Record<string, FigmaAnswer>): DesignFile[] => [
    { fileKey: 'KEY', version: '1', lastModified: '', nodes: pages }, { fileKey: 'LIB', version: '1', lastModified: '', nodes: { '5:20': library() } },
  ];
  const deep = (child: FigmaLayer): FigmaLayer => ({ id: '3:1', name: 'Card', type: 'FRAME', children: [child] });

  it('lists the approved ones and the entries that show each, also inside another layer', () => {
    const files = frozen({ '12:340': shows('12:340', [deep(instance())]), '12:341': shows('12:341', [instance({ visible: false })]) });
    const [button, ...others] = approvedComponents(parsed(), files);
    expect(others).toEqual([]);
    expect(button).toMatchObject({ name: 'Button', setName: 'Button', key: 'set-button' });
    expect(button === undefined ? null : entriesShowing(parsed(), files, button)).toEqual(['Checkout']);
  });

  it('expects a component without code nowhere, so it is no approved one', () => {
    const map = parsed(withFields('Button', { code: undefined }));
    const files = frozen({ '12:340': shows('12:340', [instance()]), '12:341': shows('12:341', []) });
    expect(approvedComponents(map, files)).toEqual([]);
    expect(componentChanges(map, files, [{ path: 'src/ui/Button.tsx', status: 'M' }]).changed).toEqual([]);
  });

  it('takes two entries of one component set as one approved component', () => {
    const map = parsed({ ...entries(), 'Button, dark': { ...entries().Button, theme: 'dark' } });
    const approved = approvedComponents(map, frozen({}));
    expect(approved.map(({ name, entries: own }) => [name, own.map((entry) => entry.name)])).toEqual([['Button', ['Button', 'Button, dark']]]);
  });

  it('names the approved component a branch changes, what shows it and each new component file', () => {
    const files = frozen({ '12:340': shows('12:340', [instance()]), '12:341': shows('12:341', [instance()], 'set-chip') });
    const branch = [
      { path: 'src/ui/Button.tsx', status: 'M' }, { path: 'src/ui/Button.tsx.md', status: 'A' }, { path: 'src/cart/PayButton.tsx', status: 'A' },
      { path: 'src/cart/PayButton.test.tsx', status: 'A' }, { path: 'src/cart/Total.tsx', status: 'M' },
    ];
    expect(componentChanges(parsed(), files, branch)).toEqual({
      changed: [{ component: 'Button', entries: ['Button'], files: ['src/ui/Button.tsx'], shownOn: ['Checkout'] }],
      added: ['src/cart/PayButton.tsx'],
    });
  });

  it('finds every file in the folder of an approved component and no folder with a longer name', () => {
    const map = parsed(withFields('Button', { code: 'src/ui/Button/' }));
    const files = frozen({ '12:340': shows('12:340', []), '12:341': shows('12:341', []) });
    const branch = ['src/ui/Button/index.tsx', 'src/ui/ButtonGroup/index.tsx'].map((path) => ({ path, status: 'A' }));
    expect(componentChanges(map, files, branch)).toMatchObject({ changed: [{ files: ['src/ui/Button/index.tsx'] }], added: ['src/ui/ButtonGroup/index.tsx'] });
  });

  it('stops when the design of an entry was not read, which is no proof that it shows nothing', () => {
    const files = frozen({ '12:340': shows('12:340', []) });
    expect(() => componentChanges(parsed(), files, [{ path: 'src/ui/Button.tsx', status: 'M' }])).toThrow('design-not-frozen: 12:341');
  });
});
