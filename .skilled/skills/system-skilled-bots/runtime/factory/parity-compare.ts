// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Parity Compare
// ───────────────────────────────────────────────────────────────────
//
// Compares one frozen design frame with the values measured on the running
// code. A layer is judged only when it is surely the same thing on both sides:
// by the map's selectors, or by a text that occurs once on each. All else is
// named as not judged, so a missing match never reads as a match. Pictures are
// for people and never fail a check. No function here reads a file or a page.

import type { Result } from '../lib/repo-config.js';
import type { FigmaLayer } from './design-figma.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** CSS pixels at scale 1. Both sides may use any origin, because only distances are compared. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Red, green, blue and alpha, each 0 to 255. Both producers reduce their own notation to this. */
export type Colour = readonly [number, number, number, number];

export interface Shadow {
  inset: boolean;
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: Colour;
}

/**
 * The look of one layer or element. A key that is left out does not apply.
 * `null` means the value exists but is no plain one, such as a gradient or a
 * text in two sizes, so nobody can judge it here. No fill is alpha 0.
 */
export interface StyleValues {
  fontFamily?: string | null;
  fontWeight?: number | null;
  fontSize?: number | null;
  lineHeight?: number | null;
  letterSpacing?: number | null;
  color?: Colour | null;
  background?: Colour | null;
  /** Widths run top, right, bottom, left. */
  border?: { widths: readonly [number, number, number, number]; color: Colour } | null;
  /** Top left, top right, bottom right, bottom left. */
  radius?: readonly [number, number, number, number] | null;
  shadows?: readonly Shadow[] | null;
  opacity?: number | null;
}

/** One visible layer. Hidden ones are left out, and an icon or a photo is one `image` without children. */
export interface DesignLayer {
  id: string;
  name: string;
  kind: 'text' | 'box' | 'image';
  parent: string | null;
  /** For a text: as wide as what is drawn and as high as its lines. */
  box: Box;
  text: string | null;
  /** The width follows from the text in it, so another font may change it without a fault. */
  isSizedByText: boolean;
  values: StyleValues;
}

/** The frame. Its first layer is the frame itself. */
export interface DesignFrame {
  width: number;
  layers: DesignLayer[];
}

/** One visible element. Each run of text is an entry of its own below its element, as it is in a design. */
export interface MeasuredElement {
  id: string;
  kind: 'text' | 'box' | 'image';
  parent: string | null;
  /** The same meaning as in a design layer. */
  box: Box;
  text: string | null;
  values: StyleValues;
}

export interface MeasuredPage {
  rootId: string;
  /** The width the content needs, at the width of the frame. */
  scrollWidth: number;
  /** The ids of the elements each selector of the map entry matched. */
  matches: Record<string, string[]>;
  elements: MeasuredElement[];
}

/** What the comparison needs of one map entry. A screen is a page in one state. */
export interface CompareEntry {
  kind: 'page' | 'component';
  root: string | null;
  /** Layer name to selector. */
  parts: Record<string, string>;
  /** Design family to the names a build tool gave it. */
  fonts: Record<string, readonly string[]>;
  accepted: ReadonlyArray<{ part: string; property: string }>;
}

/** One compared property. The id is the same in every round, because the design is frozen. */
export interface Check {
  id: string;
  where: string;
  property: string;
  design: string;
  actual: string;
  status: 'pass' | 'fail' | 'accepted' | 'shown';
  designBox: Box | null;
  actualBox: Box | null;
}

/** Something nobody judged. */
export interface Gap {
  id: string;
  kind: 'image' | 'container' | 'text' | 'extra-text' | 'value' | 'part';
  where: string;
  reason: string;
}

export type CompareResult = 'aligned' | 'differs' | 'incomplete';

export interface Comparison {
  result: CompareResult;
  checks: Check[];
  gaps: Gap[];
  /** Differences on containers that were only guessed. They are for a person and never count. */
  guesses: Check[];
  failed: number;
  layersMatched: number;
  layersTotal: number;
}

/** One check before and after a round. */
export interface ComparedCheck {
  id: string;
  before: Check | null;
  after: Check | null;
  /** `broken` was right before, `new` was not measured before. */
  outcome: 'fixed' | 'left' | 'broken' | 'new' | 'same';
  /** Measured before and not after, which counts as failed. */
  isLost: boolean;
}

export interface RoundComparison {
  rows: ComparedCheck[];
  failedBefore: number;
  failedAfter: number;
  isBetter: boolean;
}

/** What the capture measured for the checks that are only reported. */
export interface ReportOnlyInput {
  kind: CompareEntry['kind'];
  frameWidth: number;
  /** `backdrop` is the solid colour behind the text, or null when there is none. */
  texts: ReadonlyArray<{ where: string; color: Colour; backdrop: Colour | null; fontSize: number; fontWeight: number }>;
  /** Each element the Tab key reached, compared with itself without focus. Null when that could not be measured. */
  focus: { stops: ReadonlyArray<{ where: string; isPictureEqual: boolean; areStylesEqual: boolean }>; leftOut: number } | null;
  /** The width the content needs at each width of the window, or null when the page did not come to rest there. */
  widths: ReadonlyArray<{ width: number; scrollWidth: number | null }>;
}

export interface ReportOnlyFinding {
  kind: 'contrast' | 'focus' | 'overflow';
  where: string;
  value: string;
}

export interface ReportOnlyResult {
  findings: ReportOnlyFinding[];
  notChecked: string[];
}

interface Pair {
  layer: DesignLayer;
  element: MeasuredElement;
  isMapped: boolean;
}

type Style = keyof StyleValues;

// Starting numbers. They are to be set from real screens and are no setting of a profile.
const LINE_HEIGHT_PX = 0.5;
const LETTER_SPACING_PX = 0.1;
const COLOUR_STEP = 1;
const DISTANCE_PX = 1;
// Both sides come from arithmetic on fractions, so equal numbers can differ in the last digits.
const ROUNDING = 0.01;

const STYLE_NAMES: Readonly<Record<Style, string>> = {
  fontFamily: 'font family',
  fontWeight: 'font weight',
  fontSize: 'font size',
  lineHeight: 'line height',
  letterSpacing: 'letter spacing',
  color: 'colour',
  background: 'background',
  border: 'border',
  radius: 'radius',
  shadows: 'shadow',
  opacity: 'opacity',
};
const STYLES = Object.keys(STYLE_NAMES) as Style[];

const CONTRAST_TEXT = 4.5;
const CONTRAST_LARGE_TEXT = 3;
const LARGE_TEXT_PX = 24;
const LARGE_BOLD_TEXT_PX = 18.66;
const BOLD = 700;

// ───────────────────────────────────────────────────────────────────
// 2. VALUES
// ───────────────────────────────────────────────────────────────────

const isNear = (a: number, b: number, tolerance: number): boolean => Math.abs(a - b) <= tolerance + ROUNDING;

const px = (value: number): string => `${Number(value.toFixed(2))} px`;

function sameColour(a: Colour, b: Colour): boolean {
  if (a[3] === 0 && b[3] === 0) return true;
  return a.every((channel, index) => isNear(channel, b[index] ?? 0, COLOUR_STEP));
}

function hex(color: Colour): string {
  if (color[3] === 0) return 'none';
  const channels = color[3] === 255 ? color.slice(0, 3) : color;
  return `#${channels.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
}

const familyName = (family: string): string => (family.split(',')[0] ?? '').replace(/["']/g, '').trim().toLowerCase();

// Figma and CSS may list the same shadows in another order.
const visibleShadows = (shadows: readonly Shadow[]): Shadow[] => shadows
  .filter((shadow) => shadow.color[3] !== 0)
  .sort((a, b) => a.y - b.y || a.blur - b.blur || a.x - b.x || a.spread - b.spread);

// A radius beyond half the shorter side draws the same round end, so 999 px and 20 px can be one look.
function drawnRadius(radius: readonly number[], box: Box): number[] {
  const most = Math.min(box.width, box.height) / 2;
  return radius.map((corner) => Math.min(corner, most));
}

type Known<TKey extends Style> = NonNullable<StyleValues[TKey]>;
type Judge<TKey extends Style> = (design: Known<TKey>, actual: Known<TKey>, pair: Pair, fonts: CompareEntry['fonts']) => boolean;

const sameNumber = (tolerance: number) => (a: number, b: number): boolean => isNear(a, b, tolerance);

const JUDGES: { [TKey in Style]: Judge<TKey> } = {
  fontFamily: (design, actual, _pair, fonts) => {
    const names = Object.entries(fonts).filter(([family]) => familyName(family) === familyName(design)).flatMap(([, aliases]) => aliases);
    return [design, ...names].some((name) => familyName(name) === familyName(actual));
  },
  fontWeight: sameNumber(0),
  fontSize: sameNumber(0),
  lineHeight: sameNumber(LINE_HEIGHT_PX),
  letterSpacing: sameNumber(LETTER_SPACING_PX),
  color: sameColour,
  background: sameColour,
  border: (design, actual) => {
    if (!design.widths.every((width, side) => isNear(width, actual.widths[side] ?? 0, 0))) return false;
    return design.widths.every((width) => width === 0) || sameColour(design.color, actual.color);
  },
  radius: (design, actual, pair) => {
    const drawn = drawnRadius(actual, pair.element.box);
    return drawnRadius(design, pair.layer.box).every((corner, index) => isNear(corner, drawn[index] ?? 0, 0));
  },
  shadows: (design, actual) => {
    const [a, b] = [visibleShadows(design), visibleShadows(actual)];
    return a.length === b.length && a.every((shadow, index) => {
      const other = b[index];
      return other !== undefined && shadow.inset === other.inset && sameColour(shadow.color, other.color)
        && (['x', 'y', 'blur', 'spread'] as const).every((key) => isNear(shadow[key], other[key], 0));
    });
  },
  opacity: sameNumber(0),
};

const sides = (values: readonly number[]): string => (new Set(values).size === 1 ? px(values[0] ?? 0) : values.map(px).join(' '));

const WRITERS: { [TKey in Style]: (value: Known<TKey>) => string } = {
  fontFamily: (value) => value,
  fontWeight: String,
  fontSize: px,
  lineHeight: px,
  letterSpacing: px,
  color: hex,
  background: hex,
  border: (value) => (value.widths.every((width) => width === 0) ? 'none' : `${sides(value.widths)} ${hex(value.color)}`),
  radius: sides,
  shadows: (value) => visibleShadows(value)
    .map((shadow) => `${shadow.inset ? 'inset ' : ''}${[shadow.x, shadow.y, shadow.blur, shadow.spread].map(px).join(' ')} ${hex(shadow.color)}`)
    .join(', ') || 'none',
  opacity: (value) => String(Number(value.toFixed(3))),
};

// ───────────────────────────────────────────────────────────────────
// 3. DESIGN FRAME
// ───────────────────────────────────────────────────────────────────

type Raw = Record<string, unknown>;

const IMAGE_TYPES = new Set(['VECTOR', 'BOOLEAN_OPERATION', 'STAR', 'LINE', 'ELLIPSE', 'REGULAR_POLYGON']);
const NO_COLOUR: Colour = [0, 0, 0, 0];

const isRaw = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);
const numberOf = (value: unknown, other: number): number => (typeof value === 'number' ? value : other);
const numberOrNull = (value: unknown): number | null => (typeof value === 'number' ? value : null);
const isPlainBlend = (raw: Raw): boolean => raw.blendMode === undefined || raw.blendMode === 'NORMAL' || raw.blendMode === 'PASS_THROUGH';
/** The entries of a list that are drawn. Figma leaves `visible` out when it is true. */
const drawnOnes = (list: unknown): Raw[] => (Array.isArray(list) ? list.filter(isRaw).filter((one) => one.visible !== false && one.opacity !== 0) : []);

function boxFrom(value: unknown): Box | null {
  if (!isRaw(value)) return null;
  const { x, y, width, height } = value;
  if (typeof x !== 'number' || typeof y !== 'number' || typeof width !== 'number' || typeof height !== 'number') return null;
  return { x, y, width, height };
}

/** Figma counts each channel from 0 to 1. */
function colourFrom(value: unknown, opacity: unknown): Colour | null {
  if (!isRaw(value) || typeof value.r !== 'number' || typeof value.g !== 'number' || typeof value.b !== 'number') return null;
  return [value.r * 255, value.g * 255, value.b * 255, numberOf(value.a, 1) * numberOf(opacity, 1) * 255];
}

/** One solid paint is a plain colour. A gradient, a picture or two paints over each other are none. */
function paintColour(paints: unknown): Colour | null {
  const [paint, second] = drawnOnes(paints);
  if (paint === undefined) return NO_COLOUR;
  return second === undefined && paint.type === 'SOLID' && isPlainBlend(paint) ? colourFrom(paint.color, paint.opacity) : null;
}

function strokeWidths(raw: Raw): readonly [number, number, number, number] {
  if (drawnOnes(raw.strokes).length === 0) return [0, 0, 0, 0];
  const all = numberOf(raw.strokeWeight, 0);
  const own = isRaw(raw.individualStrokeWeights) ? raw.individualStrokeWeights : {};
  return [numberOf(own.top, all), numberOf(own.right, all), numberOf(own.bottom, all), numberOf(own.left, all)];
}

function shadowsFrom(effects: unknown): Shadow[] | null {
  const shadows: Shadow[] = [];
  for (const effect of drawnOnes(effects)) {
    const color = colourFrom(effect.color, 1);
    const isInner = effect.type === 'INNER_SHADOW';
    // A blur or a glass effect has no value here, so the layer stays unjudged and is not passed over.
    if ((effect.type !== 'DROP_SHADOW' && !isInner) || color === null || !isRaw(effect.offset) || !isPlainBlend(effect)) return null;
    shadows.push({
      inset: isInner, x: numberOf(effect.offset.x, 0), y: numberOf(effect.offset.y, 0),
      blur: numberOf(effect.radius, 0), spread: numberOf(effect.spread, 0), color,
    });
  }
  return shadows;
}

const opacityFrom = (raw: Raw): number | null => (isPlainBlend(raw) ? numberOf(raw.opacity, 1) : null);

/** The box with its border in it, as CSS measures it, and the look of a layer that is no text. */
function boxLook(raw: Raw, box: Box): { box: Box; values: StyleValues } {
  const widths = strokeWidths(raw);
  const outside = raw.strokeAlign === 'OUTSIDE' ? 1 : raw.strokeAlign === 'CENTER' ? 0.5 : 0;
  const [top, end, under, left] = [widths[0] * outside, widths[1] * outside, widths[2] * outside, widths[3] * outside];
  const all = numberOf(raw.cornerRadius, 0);
  const own: unknown[] = Array.isArray(raw.rectangleCornerRadii) ? raw.rectangleCornerRadii : [];
  const corner = (index: number): number => {
    const radius = numberOf(own[index], all);
    return radius === 0 ? 0 : radius + top;
  };
  const isDashed = Array.isArray(raw.strokeDashes) && raw.strokeDashes.length > 0;
  const stroke = paintColour(raw.strokes);
  return {
    box: { x: box.x - left, y: box.y - top, width: box.width + left + end, height: box.height + top + under },
    values: {
      background: paintColour(raw.fills),
      border: stroke === null || isDashed ? null : { widths, color: stroke },
      radius: [corner(0), corner(1), corner(2), corner(3)],
      shadows: shadowsFrom(raw.effects),
      opacity: opacityFrom(raw),
    },
  };
}

function textValues(raw: Raw): StyleValues {
  const style = isRaw(raw.style) ? raw.style : {};
  // A part of the text with its own look makes that property no single value.
  const table = isRaw(raw.styleOverrideTable) ? raw.styleOverrideTable : {};
  const used = new Set<unknown>(Array.isArray(raw.characterStyleOverrides) ? raw.characterStyleOverrides : []);
  const mixed = new Set([...used].flatMap((id) => {
    const own = table[String(id)];
    return isRaw(own) ? Object.keys(own) : [];
  }));
  const single = (key: string): unknown => (mixed.has(key) ? null : style[key]);
  const family = single('fontFamily');
  return {
    fontFamily: typeof family === 'string' ? family : null,
    fontWeight: numberOrNull(single('fontWeight')),
    fontSize: numberOrNull(single('fontSize')),
    lineHeight: numberOrNull(single('lineHeightPx')),
    letterSpacing: mixed.has('letterSpacing') ? null : numberOf(style.letterSpacing, 0),
    color: mixed.has('fills') ? null : paintColour(raw.fills),
    ...(drawnOnes(raw.effects).length === 0 ? {} : { shadows: null }),
    opacity: opacityFrom(raw),
  };
}

/** The part of a text box that its letters fill, because the code is measured that way too. */
function drawnTextBox(raw: Raw, box: Box): Box {
  const style = isRaw(raw.style) ? raw.style : {};
  const ink = boxFrom(raw.absoluteRenderBounds);
  if (ink === null || style.textAutoResize === 'WIDTH_AND_HEIGHT') return box;
  const width = Math.min(ink.width, box.width);
  const share = style.textAlignHorizontal === 'RIGHT' ? 1 : style.textAlignHorizontal === 'CENTER' ? 0.5 : 0;
  const drawn = { ...box, x: box.x + (box.width - width) * share, width };
  if (style.textAutoResize === 'HEIGHT') return drawn;
  const lineHeight = numberOf(style.lineHeightPx, 0);
  if (lineHeight <= 0) return drawn;
  const lines = 1 + Math.round(Math.max(0, ink.height - numberOf(style.fontSize, 0)) / lineHeight);
  const height = lines * lineHeight;
  const down = style.textAlignVertical === 'BOTTOM' ? 1 : style.textAlignVertical === 'CENTER' ? 0.5 : 0;
  return { ...drawn, y: box.y + (box.height - height) * down, height };
}

function shownText(raw: Raw): string {
  const text = typeof raw.characters === 'string' ? raw.characters : '';
  const textCase = isRaw(raw.style) ? raw.style.textCase : undefined;
  if (textCase === 'UPPER') return text.toUpperCase();
  if (textCase === 'LOWER') return text.toLowerCase();
  return textCase === 'TITLE' ? text.replace(/(^|\s)(\p{L})/gu, (_match, gap: string, letter: string) => gap + letter.toUpperCase()) : text;
}

const isHidden = (raw: Raw): boolean => raw.visible === false || raw.opacity === 0 || raw.type === 'SLICE' || raw.isMask === true;

const drawsNothing = (raw: Raw): boolean => drawnOnes(raw.fills).length === 0 && drawnOnes(raw.strokes).length === 0
  && drawnOnes(raw.effects).length === 0 && opacityFrom(raw) === 1;

/**
 * Read the layers of a frozen Figma node into the values the comparison knows.
 *
 * A wrapper that draws nothing is no visible layer, so it is left out unless the
 * map names it, and its children are measured from the container around it. A
 * wrapper with nothing but drawings in it is one icon.
 *
 * @returns The frame, or the refusal `design-unreadable` that names the layer.
 */
export function readDesignFrame(node: FigmaLayer, parts: CompareEntry['parts']): Result<DesignFrame> {
  const layers: DesignLayer[] = [];
  let unreadable: string | null = null;

  const childrenOf = (layer: FigmaLayer): FigmaLayer[] => (layer.children ?? []).filter((child) => !isHidden(child));
  const isDrawing = (layer: FigmaLayer): boolean => {
    if (IMAGE_TYPES.has(layer.type)) return true;
    const children = childrenOf(layer);
    return children.length > 0 && drawsNothing(layer) && children.every(isDrawing);
  };
  const hasText = (layer: FigmaLayer): boolean => layer.type === 'TEXT' || childrenOf(layer).some(hasText);

  const visit = (layer: FigmaLayer, parent: string | null, isParentSized: boolean): void => {
    const isTop = parent === null;
    const given = boxFrom(layer.absoluteBoundingBox);
    if (given === null) {
      unreadable ??= layer.name;
      return;
    }
    const base = { id: layer.id, name: layer.name, parent };
    if (layer.type === 'TEXT') {
      layers.push({ ...base, kind: 'text', box: drawnTextBox(layer, given), text: shownText(layer), isSizedByText: true, values: textValues(layer) });
      return;
    }
    const children = childrenOf(layer);
    const isPhoto = children.length === 0 && drawnOnes(layer.fills).some((paint) => paint.type === 'IMAGE');
    if (!isTop && (isPhoto || isDrawing(layer))) {
      layers.push({ ...base, kind: 'image', box: given, text: null, isSizedByText: false, values: {} });
      return;
    }
    const isHug = layer.layoutSizingHorizontal === 'HUG' || (layer.layoutSizingHorizontal === 'FILL' && isParentSized);
    const isSizedByText = isHug && hasText(layer);
    const isKept = isTop || !drawsNothing(layer) || Object.hasOwn(parts, layer.name);
    if (isKept) layers.push({ ...base, kind: 'box', text: null, isSizedByText, ...boxLook(layer, given) });
    for (const child of children) visit(child, isKept ? layer.id : parent, isSizedByText);
  };
  visit(node, null, false);

  const frame = layers[0];
  if (unreadable !== null || frame === undefined) return { ok: false, reason: 'design-unreadable', detail: `${unreadable ?? node.name} has no box` };
  return { ok: true, value: { width: frame.box.width, layers } };
}

// ───────────────────────────────────────────────────────────────────
// 4. PAIRING
// ───────────────────────────────────────────────────────────────────

const plainText = (text: string | null): string => (text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();

/** The ids from an element up to the top, nearest first. */
function ancestors<T extends { id: string; parent: string | null }>(from: T, byId: ReadonlyMap<string, T>): T[] {
  const path: T[] = [];
  for (let id = from.parent; id !== null;) {
    const next = byId.get(id);
    if (next === undefined || path.includes(next)) break;
    path.push(next);
    id = next.parent;
  }
  return path;
}

/** The entries by text, without the empty ones. */
function byText<T extends { text: string | null }>(entries: readonly T[]): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const entry of entries) {
    const text = plainText(entry.text);
    if (text !== '') groups.set(text, [...(groups.get(text) ?? []), entry]);
  }
  return groups;
}

interface Pairing {
  pairs: Map<string, Pair>;
  missing: DesignLayer[];
  gaps: Gap[];
  /** The elements of the entry: the whole page, or what is inside the component's root. */
  inside: MeasuredElement[];
}

function pairUp(entry: CompareEntry, design: DesignFrame, page: MeasuredPage): Result<Pairing> {
  const selectors = [...(entry.root === null ? [] : [entry.root]), ...Object.values(entry.parts)];
  for (const selector of selectors) {
    const count = page.matches[selector]?.length ?? 0;
    // A part that is gone is a fault of the code and is found as one. Without a root there is nothing to compare.
    if (count > 1 || (count === 0 && selector === entry.root)) {
      return { ok: false, reason: 'selector-not-unique', detail: `${selector} matches ${count} elements` };
    }
  }
  const elements = new Map(page.elements.map((element) => [element.id, element]));
  const matched = (selector: string): MeasuredElement | undefined => elements.get(page.matches[selector]?.[0] ?? '');
  const root = entry.root === null ? elements.get(page.rootId) : matched(entry.root);
  const frame = design.layers[0];
  if (root === undefined || frame === undefined) return { ok: false, reason: 'capture-invalid', detail: 'no root to compare' };

  const inside = page.elements.filter((element) => element === root || ancestors(element, elements).includes(root));
  const pairs = new Map<string, Pair>([[frame.id, { layer: frame, element: root, isMapped: true }]]);
  const missing: DesignLayer[] = [];
  const gaps: Gap[] = [];

  for (const [name, selector] of Object.entries(entry.parts)) {
    const layers = design.layers.filter((layer) => layer.name === name);
    const layer = layers[0];
    if (layer === undefined || layers.length > 1) {
      gaps.push({ id: `part:${name}`, kind: 'part', where: name, reason: `the design has ${layers.length} layers with this name` });
      continue;
    }
    const element = matched(selector);
    if (element === undefined) {
      missing.push(layer);
      continue;
    }
    // The selector names the element around a text, and the look belongs to the text in it.
    const texts = layer.kind === 'text' ? inside.filter((one) => one.kind === 'text' && ancestors(one, elements).includes(element)) : [];
    pairs.set(layer.id, { layer, element: texts.length === 1 && texts[0] !== undefined ? texts[0] : element, isMapped: true });
  }

  const used = new Set([...pairs.values()].map((pair) => pair.element));
  const drawnTexts = byText(design.layers.filter((layer) => layer.kind === 'text' && !pairs.has(layer.id) && !missing.includes(layer)));
  const shownTexts = byText(inside.filter((element) => element.kind === 'text' && !used.has(element)));
  for (const [text, layers] of drawnTexts) {
    const shown = shownTexts.get(text) ?? [];
    const [layer, element] = [layers[0], shown[0]];
    if (layers.length === 1 && shown.length === 1 && layer !== undefined && element !== undefined) {
      pairs.set(layer.id, { layer, element, isMapped: false });
      continue;
    }
    const reason = shown.length === 0 ? 'not found in the code' : `appears ${layers.length} times in the design and ${shown.length} times in the code`;
    for (const one of layers) gaps.push({ id: `text:${one.id}`, kind: 'text', where: text, reason });
  }
  for (const [text, shown] of shownTexts) {
    // One gap for each text too many, so one more copy of a doubled text is seen as new.
    for (let extra = drawnTexts.get(text)?.length ?? 0, nth = 1; extra < shown.length; extra += 1, nth += 1) {
      gaps.push({ id: `extra-text:${text}#${nth}`, kind: 'extra-text', where: text, reason: 'visible text that the design does not have' });
    }
  }
  return { ok: true, value: { pairs, missing, gaps, inside } };
}

// ───────────────────────────────────────────────────────────────────
// 5. CHECKS
// ───────────────────────────────────────────────────────────────────

const right = (box: Box): number => box.x + box.width;
const bottom = (box: Box): number => box.y + box.height;
const overlaps = (startA: number, endA: number, startB: number, endB: number): boolean => Math.min(endA, endB) - Math.max(startA, startB) > ROUNDING;
const besides = (a: Box, b: Box): boolean => overlaps(a.y, bottom(a), b.y, bottom(b));
const inColumn = (a: Box, b: Box): boolean => overlaps(a.x, right(a), b.x, right(b));

function check(pair: Pair, property: string, design: string, actual: string, isSame: boolean, key = property): Check {
  const { layer, element } = pair;
  return {
    id: `${layer.id}:${key}`, where: layer.name, property, design, actual,
    status: isSame ? 'pass' : 'fail', designBox: layer.box, actualBox: element.box,
  };
}

function lengthCheck(pair: Pair, property: string, design: number, actual: number, tolerance = DISTANCE_PX, key = property): Check {
  return check(pair, property, px(design), px(actual), isNear(design, actual, tolerance), key);
}

function styleChecks(pair: Pair, fonts: CompareEntry['fonts']): { checks: Check[]; unjudged: string[] } {
  const checks: Check[] = [];
  const unjudged: string[] = [];
  const judge = <TKey extends Style>(key: TKey): void => {
    const design = pair.layer.values[key];
    const actual = pair.element.values[key];
    if (design === undefined) return;
    if (design === null || actual === undefined || actual === null) {
      unjudged.push(STYLE_NAMES[key]);
      return;
    }
    const known: [Known<TKey>, Known<TKey>] = [design as Known<TKey>, actual as Known<TKey>];
    checks.push(check(pair, STYLE_NAMES[key], WRITERS[key](known[0]), WRITERS[key](known[1]), JUDGES[key](known[0], known[1], pair, fonts)));
  };
  for (const key of STYLES) judge(key);
  return { checks, unjudged };
}

function sizeChecks(pair: Pair): Check[] {
  const { layer, element } = pair;
  const width = lengthCheck(pair, 'width', layer.box.width, element.box.width);
  // A text is too high when it breaks into more lines. Its line height is a check of its own.
  const tolerance = layer.kind === 'text' ? (layer.values.lineHeight ?? 0) / 2 : DISTANCE_PX;
  return [
    layer.isSizedByText || layer.kind === 'text' ? { ...width, status: 'shown' } : width,
    lengthCheck(pair, 'height', layer.box.height, element.box.height, tolerance),
  ];
}

/**
 * The place of each layer in its container: how far it is from the neighbour or
 * the edge on its left and above it. With the sizes this fixes the other two
 * sides, so one fault gives one finding. Only a container sized by its text has
 * no size to rely on, and there the right side is measured too.
 *
 * A part that comes back or goes away in a round changes what a layer is
 * measured from. So the id names the side only, and each side is always there,
 * or the other layers would seem to have lost a measurement.
 */
function placeChecks(container: Pair, children: readonly Pair[]): Check[] {
  const checks: Check[] = [];
  for (const pair of children) {
    const [drawn, shown] = [pair.layer.box, pair.element.box];
    const others = children.filter((other) => other !== pair);
    const row = others.filter((other) => besides(other.layer.box, drawn));
    // A text in another font is a little wider, which moves what stands in its row without a fault there.
    const slack = container.layer.isSizedByText ? 0 : [pair, ...row]
      .filter((other) => other.layer.isSizedByText)
      .reduce((sum, other) => sum + Math.abs(other.element.box.width - other.layer.box.width), 0);

    const before = row.filter((other) => right(other.layer.box) <= drawn.x + ROUNDING)
      .sort((a, b) => right(b.layer.box) - right(a.layer.box))[0];
    checks.push(before === undefined
      ? lengthCheck(pair, 'distance left', drawn.x - container.layer.box.x, shown.x - container.element.box.x, DISTANCE_PX + slack, 'left')
      : lengthCheck(pair, 'gap left', drawn.x - right(before.layer.box), shown.x - right(before.element.box), DISTANCE_PX + slack, 'left'));

    const isRightNeeded = container.layer.isSizedByText && !row.some((other) => other.layer.box.x >= right(drawn) - ROUNDING);
    const toRight = lengthCheck(
      pair, 'distance right', right(container.layer.box) - right(drawn), right(container.element.box) - right(shown), DISTANCE_PX, 'right',
    );
    checks.push(isRightNeeded ? toRight : { ...toRight, status: 'shown' });

    const above = others.filter((other) => inColumn(other.layer.box, drawn) && bottom(other.layer.box) <= drawn.y + ROUNDING)
      .sort((a, b) => bottom(b.layer.box) - bottom(a.layer.box))[0];
    checks.push(above === undefined
      ? lengthCheck(pair, 'distance top', drawn.y - container.layer.box.y, shown.y - container.element.box.y, DISTANCE_PX, 'above')
      : lengthCheck(pair, 'gap above', drawn.y - bottom(above.layer.box), shown.y - bottom(above.element.box), DISTANCE_PX, 'above'));
  }
  return checks;
}

/** The smallest element around the paired texts of a container, or null. */
function guessElement(layer: DesignLayer, pairing: Pairing, layers: ReadonlyMap<string, DesignLayer>): MeasuredElement | null {
  const elements = new Map(pairing.inside.map((element) => [element.id, element]));
  const paths = [...pairing.pairs.values()]
    .filter((pair) => pair.layer.kind === 'text' && ancestors(pair.layer, layers).includes(layer))
    .map((pair) => ancestors(pair.element, elements));
  const taken = new Set([...pairing.pairs.values()].map((pair) => pair.element));
  const guess = paths[0]?.find((element) => paths.every((path) => path.includes(element)));
  return guess === undefined || taken.has(guess) ? null : guess;
}

/**
 * The boxes and pictures the code draws beside the paired ones. A faded wrapper
 * or an extra picture changes the look while every pair still matches.
 */
function extraDrawings({ pairs, inside }: Pairing, elements: ReadonlyMap<string, MeasuredElement>): MeasuredElement[] {
  const used = new Set([...pairs.values()].map((pair) => pair.element));
  const holders = new Set(inside.filter((element) => element.kind !== 'text').map((element) => element.parent));
  return inside.filter((element) => {
    if (element.kind === 'text' || used.has(element)) return false;
    if (element.kind === 'image') return true;
    const { background, border, shadows, opacity } = element.values;
    // A text carries the opacity of the plain element around it, so there it is judged with the text.
    if (typeof opacity === 'number' && opacity < 1 && holders.has(element.id)) return true;
    if (border === null || (border !== undefined && border.color[3] !== 0 && border.widths.some((width) => width > 0))) return true;
    if (shadows === null || visibleShadows(shadows ?? []).length > 0) return true;
    if (background === null) return true;
    if (background === undefined || background[3] === 0) return false;
    const behind = ancestors(element, elements).map((one) => one.values.background).find((one) => one === null || (one !== undefined && one[3] !== 0));
    return behind === undefined || behind === null || !sameColour(background, behind);
  });
}

// ───────────────────────────────────────────────────────────────────
// 6. COMPARISON
// ───────────────────────────────────────────────────────────────────

/** The result word for a list of checks and gaps. The caller adds the findings about components first. */
export function verdict(checks: readonly Check[], gaps: readonly Gap[]): CompareResult {
  if (checks.some((one) => one.status === 'fail')) return 'differs';
  return gaps.length > 0 ? 'incomplete' : 'aligned';
}

/**
 * Compare one design frame with one measured page or component.
 *
 * @returns The comparison, or the refusal `selector-not-unique` when a selector
 * of the map does not name exactly one element.
 */
export function compareEntry(entry: CompareEntry, design: DesignFrame, page: MeasuredPage): Result<Comparison> {
  const paired = pairUp(entry, design, page);
  if (!paired.ok) return paired;
  const { pairs, missing } = paired.value;
  const gaps = [...paired.value.gaps];
  const layers = new Map(design.layers.map((layer) => [layer.id, layer]));
  const frame = design.layers[0];
  const checks: Check[] = [];
  const guesses: Check[] = [];
  const unmatched = new Set<string>();
  const inside = new Map(paired.value.inside.map((element) => [element.id, element]));

  const isPage = entry.kind === 'page';
  if (isPage) {
    const isOver = page.scrollWidth > design.width;
    checks.push({
      id: 'page:overflow', where: 'Page', property: 'overflow', design: px(design.width), actual: px(page.scrollWidth),
      status: isOver ? 'fail' : 'pass', designBox: null, actualBox: null,
    });
  }

  for (const layer of design.layers) {
    const pair = pairs.get(layer.id);
    if (layer.kind === 'image') {
      gaps.push({ id: `image:${layer.id}`, kind: 'image', where: layer.name, reason: 'a picture, an icon or a drawing' });
      unmatched.add(layer.id);
    }
    if (pair === undefined) {
      unmatched.add(layer.id);
      if (missing.includes(layer)) {
        checks.push({
          id: `${layer.id}:present`, where: layer.name, property: 'present', design: 'present', actual: 'missing',
          status: 'fail', designBox: layer.box, actualBox: null,
        });
      } else if (layer.kind === 'box') {
        gaps.push({ id: `container:${layer.id}`, kind: 'container', where: layer.name, reason: 'no line for this part in the map' });
        const element = guessElement(layer, paired.value, layers);
        if (element !== null) {
          const guessed: Pair = { layer, element, isMapped: false };
          guesses.push(...[...styleChecks(guessed, entry.fonts).checks, ...sizeChecks(guessed)].filter((one) => one.status === 'fail'));
        }
      }
      continue;
    }
    if (pair.isMapped && layer !== frame) checks.push(check(pair, 'present', 'present', 'present', true));
    const styles = styleChecks(pair, entry.fonts);
    checks.push(...styles.checks);
    if (styles.unjudged.length > 0) {
      gaps.push({ id: `value:${layer.id}`, kind: 'value', where: layer.name, reason: `no plain value for ${styles.unjudged.join(', ')}` });
      unmatched.add(layer.id);
    }
    // A page is as high as the window makes it, and its width is the one the capture set.
    if (!(isPage && layer === frame)) checks.push(...sizeChecks(pair));
    if (pair.isMapped && layer.kind === 'text') {
      const shown = plainText(pair.element.text ?? paired.value.inside
        .filter((one) => one.kind === 'text' && ancestors(one, inside).includes(pair.element))
        .map((one) => one.text).join(' '));
      checks.push(check(pair, 'text', plainText(layer.text), shown, plainText(layer.text) === shown));
    }
  }

  // An unpaired layer has a gap of its own and explains one drawing. What is left over is drawn by the code alone.
  const extra = extraDrawings(paired.value, inside).length - design.layers.filter((layer) => layer.kind !== 'text' && !pairs.has(layer.id)).length;
  if (extra > 0) {
    gaps.push({ id: 'extra-drawing', kind: 'container', where: 'Code', reason: `${extra} visible boxes or pictures that the design does not have` });
  }

  const groups = new Map<Pair, Pair[]>();
  for (const pair of pairs.values()) {
    const container = ancestors(pair.layer, layers).map((layer) => pairs.get(layer.id)).find((one) => one !== undefined);
    if (container !== undefined) groups.set(container, [...(groups.get(container) ?? []), pair]);
  }
  for (const [container, children] of groups) checks.push(...placeChecks(container, children));

  for (const one of checks) {
    const isAccepted = entry.accepted.some(({ part, property }) => part === one.where && property === one.property);
    if (one.status === 'fail' && isAccepted) one.status = 'accepted';
    if (one.status === 'fail') unmatched.add(one.id.slice(0, one.id.lastIndexOf(':')));
  }
  return {
    ok: true,
    value: {
      result: verdict(checks, gaps), checks, gaps, guesses,
      failed: checks.filter((one) => one.status === 'fail').length,
      layersMatched: design.layers.filter((layer) => !unmatched.has(layer.id)).length,
      layersTotal: design.layers.length,
    },
  };
}

/**
 * Compare the measurements before and after a round. A check that was measured
 * before and cannot be measured now counts as failed, because removing a wrong
 * text would else remove its findings too. So does visible text that is new.
 */
export function compareMeasurements(before: Comparison, after: Comparison): RoundComparison {
  const later = new Map(after.checks.map((one) => [one.id, one]));
  const earlier = new Set(before.checks.map((one) => one.id));
  const rows: ComparedCheck[] = before.checks.map((one) => {
    const now = later.get(one.id) ?? null;
    const isLost = now === null && (one.status === 'pass' || one.status === 'fail');
    const isWrong = isLost || now?.status === 'fail';
    const wasWrong = one.status === 'fail';
    const outcome = isWrong ? (wasWrong ? 'left' : 'broken') : wasWrong && now?.status === 'pass' ? 'fixed' : 'same';
    return { id: one.id, before: one, after: now, outcome, isLost };
  });
  for (const one of after.checks) {
    if (!earlier.has(one.id)) rows.push({ id: one.id, before: null, after: one, outcome: 'new', isLost: false });
  }
  const known = new Set(before.gaps.map((gap) => gap.id));
  for (const gap of after.gaps) {
    if (gap.kind !== 'extra-text' || known.has(gap.id)) continue;
    const added: Check = {
      id: gap.id, where: gap.where, property: 'extra text', design: 'none', actual: gap.where, status: 'fail', designBox: null, actualBox: null,
    };
    rows.push({ id: gap.id, before: null, after: added, outcome: 'broken', isLost: false });
  }
  const failedAfter = rows.filter((row) => row.isLost || row.after?.status === 'fail').length;
  return {
    rows, failedBefore: before.failed, failedAfter,
    isBetter: failedAfter < before.failed && !rows.some((row) => row.outcome === 'broken'),
  };
}

// ───────────────────────────────────────────────────────────────────
// 7. REPORT ONLY CHECKS
// ───────────────────────────────────────────────────────────────────

function luminance(rgb: readonly number[]): number {
  const [red = 0, green = 0, blue = 0] = rgb.map((channel) => {
    const part = channel / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(color: Colour, backdrop: Colour): number {
  const alpha = color[3] / 255;
  const seen = [0, 1, 2].map((index) => (color[index] ?? 0) * alpha + (backdrop[index] ?? 0) * (1 - alpha));
  const [low = 0, high = 0] = [luminance(seen), luminance(backdrop.slice(0, 3))].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

/**
 * Contrast, visible focus and overflow at other widths. A design holds no right
 * value for them, so they are shown to a person and never reach a score.
 */
export function reportOnlyChecks(input: ReportOnlyInput): ReportOnlyResult {
  const findings: ReportOnlyFinding[] = [];
  const notChecked: string[] = [];
  if (input.kind !== 'page') return { findings, notChecked };
  for (const { where, color, backdrop, fontSize, fontWeight } of input.texts) {
    if (backdrop === null) {
      notChecked.push(`contrast on "${where}" (no solid background)`);
      continue;
    }
    const isLarge = fontSize >= LARGE_TEXT_PX || (fontSize >= LARGE_BOLD_TEXT_PX && fontWeight >= BOLD);
    const ratio = contrast(color, backdrop);
    // Rounded down, so a value that fails never prints as the one that passes.
    if (ratio < (isLarge ? CONTRAST_LARGE_TEXT : CONTRAST_TEXT)) {
      findings.push({ kind: 'contrast', where, value: `${(Math.floor(ratio * 10) / 10).toFixed(1)} to 1` });
    }
  }
  for (const stop of input.focus?.stops ?? []) {
    if (stop.isPictureEqual && stop.areStylesEqual) findings.push({ kind: 'focus', where: stop.where, value: 'no visible focus' });
  }
  if (input.focus === null) notChecked.push('visible focus (it could not be measured)');
  else if (input.focus.leftOut > 0) notChecked.push(`visible focus on ${input.focus.leftOut} more elements`);
  for (const { width, scrollWidth } of input.widths) {
    if (width === input.frameWidth) notChecked.push(`overflow at ${width} px (the frame has that width)`);
    else if (scrollWidth === null) notChecked.push(`overflow at ${width} px (it could not be measured)`);
    else if (scrollWidth > width) findings.push({ kind: 'overflow', where: `${width} px`, value: `${scrollWidth - width} px too wide` });
  }
  return { findings, notChecked };
}
