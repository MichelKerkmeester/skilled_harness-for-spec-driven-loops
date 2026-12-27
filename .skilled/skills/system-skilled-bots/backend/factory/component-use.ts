// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Component Use
// ───────────────────────────────────────────────────────────────────
//
// Tells whether a place uses the approved component the design shows there,
// and why a value on it is wrong. Both are judged on the running page, so a
// copy that looks right is found in every framework. A value is held against
// the component's own entry, measured in the same variant, theme and width.
// Without that measurement the cause stays unknown, because a patch on the
// page could hide a fault in the component.

import { approvedComponents, designInstances, designNode, isUnder } from './design-map.js';
import { compareEntry, readDesignFrame, verdict } from './parity-compare.js';

import type { Result } from '../lib/repo-config.js';
import type { DesignFile, FigmaLayer } from './design-figma.js';
import type { ApprovedComponent, DesignEntry, DesignInstance, DesignMap } from './design-map.js';
import type { Check, CompareEntry, Comparison, DesignFrame, Gap, MeasuredElement, MeasuredPage } from './parity-compare.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** One measured state of a map entry. */
export interface MeasuredState {
  entry: string;
  /** The variant, or null for a page or a screen. */
  variant: string | null;
  /** The width of the window it was measured in. Only equal widths are the same responsive width. */
  viewport: number;
  /** Its `matches` have to hold the `root` of every approved component the design shows. */
  page: MeasuredPage;
}

export interface ComponentUseInput {
  map: DesignMap;
  /** The frozen design, with every entry that is measured here and every approved component. */
  files: readonly DesignFile[];
  /** What is judged, in the order of the page. */
  checked: readonly MeasuredState[];
  /** States of approved components that were measured only to find a cause. */
  references: readonly MeasuredState[];
}

export type ComponentCause = 'one-off' | 'component-wrong' | 'used-wrong' | 'unknown';

/** Why one failed check is wrong. A failed check without a finding belongs to the page itself. */
export interface ComponentFinding {
  entry: string;
  state: string | null;
  /** The id of the check in the comparison of that entry. */
  checkId: string;
  cause: ComponentCause;
  component: string;
  /** The source files or folders of the component. */
  code: string[];
  /** Other entries with the same fault of the component, which is counted here only. */
  alsoOn: string[];
  /** The checks this one stands for. They have the status `shown`, and their entries differ all the same. */
  shown: Array<{ entry: string; state: string | null; checkId: string }>;
}

/** One instance of an approved component in a checked design, and what the code shows there. */
export interface ComponentPlace {
  component: string;
  entry: string;
  state: string | null;
  layer: string;
  use: 'used' | 'copied' | 'restyled' | 'accepted' | 'not-judged';
  /** Why it was not judged, else null. */
  reason: string | null;
}

export interface ComponentUse {
  /** One comparison per checked state, in the asked order, with the checks about components in it. */
  entries: Array<{ entry: string; variant: string | null; result: Result<Comparison> }>;
  findings: ComponentFinding[];
  places: ComponentPlace[];
  /** The names of the approved components. */
  approved: string[];
  /** Component sets the checked designs show that have no `code` line in the map. */
  missing: string[];
}

/** A file outside a component that writes the attribute the component is found by. */
export interface RootWriter {
  component: string;
  path: string;
}

interface Placed {
  instance: DesignInstance;
  component: ApprovedComponent;
  use: ComponentPlace['use'];
  reason: string | null;
  /** The place of each layer in the instance, by the id of the layer. */
  paths: Map<string, string>;
}

interface Judged {
  state: MeasuredState;
  entry: DesignEntry;
  isForced: boolean;
  /** The approved component this entry shows alone. */
  own: ApprovedComponent | null;
  paths: Map<string, string>;
  frame: DesignFrame;
  comparison: Comparison;
  placed: Placed[];
}

interface Cause {
  cause: ComponentCause;
  component: ApprovedComponent;
  /** One fault of a component, with an id that is equal wherever it shows. Null for a fault of this place alone. */
  fault: { id: string; owner: ApprovedComponent } | null;
}

const COMPONENT = 'component';
/** The outer size and the place of an instance belong to the page around it. */
const OUTER = ['width', 'height', 'left', 'right', 'above', 'present'];

// ───────────────────────────────────────────────────────────────────
// 2. LAYERS
// ───────────────────────────────────────────────────────────────────

const layerOf = (checkId: string): string => checkId.slice(0, checkId.lastIndexOf(':'));
const keyOf = (checkId: string): string => checkId.slice(checkId.lastIndexOf(':') + 1);

/**
 * The place of each layer below a node, by names. An instance has layer ids of
 * its own, while its layers keep the names and the order of the component.
 */
function layerPaths(top: FigmaLayer): Map<string, string> {
  const paths = new Map([[top.id, '']]);
  const visit = (node: FigmaLayer, path: string): void => {
    const seen = new Map<string, number>();
    for (const child of node.children ?? []) {
      const nth = seen.get(child.name) ?? 0;
      seen.set(child.name, nth + 1);
      const childPath = `${path}/${JSON.stringify(child.name)}${nth}`;
      paths.set(child.id, childPath);
      visit(child, childPath);
    }
  };
  visit(top, '');
  return paths;
}

function compareInput(entry: DesignEntry): CompareEntry {
  return {
    kind: entry.kind === 'frame' ? 'page' : 'component',
    root: entry.root,
    parts: Object.fromEntries(entry.parts.map(({ layer, selector }) => [layer, selector])),
    fonts: Object.fromEntries(entry.fonts.map(({ family, names }) => [family, names])),
    accepted: entry.accepted,
  };
}

/** A layer matches when it is paired, nothing on it is unjudged and no check on it fails. */
function countMatched(frame: DesignFrame, checks: readonly Check[], gaps: readonly Gap[]): number {
  const paired = new Set(checks.filter((one) => one.actualBox !== null).map((one) => layerOf(one.id)));
  const unmatched = new Set([
    ...checks.filter((one) => one.status === 'fail').map((one) => layerOf(one.id)),
    ...gaps.map((gap) => gap.id.slice(gap.id.indexOf(':') + 1)),
  ]);
  return frame.layers.filter(({ id }, index) => (index === 0 || paired.has(id)) && !unmatched.has(id)).length;
}

// ───────────────────────────────────────────────────────────────────
// 3. ONE STATE
// ───────────────────────────────────────────────────────────────────

/** Whether an element is one of these roots or stands inside one. */
function isInside(element: MeasuredElement, roots: ReadonlySet<string>, elements: ReadonlyMap<string, MeasuredElement>): boolean {
  const seen = new Set<string>();
  for (let id: string | null = element.id; id !== null && !seen.has(id); id = elements.get(id)?.parent ?? null) {
    if (roots.has(id)) return true;
    seen.add(id);
  }
  return false;
}

function judgeState(state: MeasuredState, input: ComponentUseInput, approved: readonly ApprovedComponent[]): Result<Judged> {
  const entry = input.map.entries.find(({ name }) => name === state.entry);
  if (entry === undefined) throw new Error(`no map entry: ${state.entry}`);
  const compared = compareInput(entry);
  const node = designNode(input.files, entry, state.variant);
  const frame = readDesignFrame(node, compared.parts);
  if (!frame.ok) return frame;
  const comparison = compareEntry(compared, frame.value, state.page);
  if (!comparison.ok) return comparison;

  const { gaps } = comparison.value;
  const checks = comparison.value.checks.map((one) => ({ ...one }));
  const elements = new Map(state.page.elements.map((element) => [element.id, element]));
  // Each paired layer has a check that holds the very box of its element, so no layer is paired a second way here.
  const byBox = new Map(state.page.elements.map((element) => [element.box, element]));
  const paired = new Map<string, MeasuredElement>();
  for (const { id, actualBox } of comparison.value.checks) {
    const element = actualBox === null ? undefined : byBox.get(actualBox);
    if (element !== undefined) paired.set(layerOf(id), element);
  }

  const placed: Placed[] = [];
  for (const instance of designInstances(approved, input.files, entry, state.variant)) {
    const component = instance.component ?? instance.namesake;
    if (component === null) continue;
    const paths = layerPaths(instance.node);
    const layers = frame.value.layers.filter(({ id }) => paths.has(id));
    // Nothing of it is drawn, so there is nothing the code could have copied.
    if (layers.length === 0) continue;
    const place = { instance, component, paths };
    if (instance.component === null) {
      placed.push({ ...place, use: 'not-judged', reason: `the design shows another component with the name ${instance.setName}` });
      continue;
    }
    const found = layers.flatMap(({ id }) => paired.get(id) ?? []);
    const first = found[0];
    if (first === undefined) {
      placed.push({ ...place, use: 'not-judged', reason: 'none of its layers is paired with the code' });
      continue;
    }
    const roots = new Set<string>();
    for (const { root } of component.entries) {
      const matches = state.page.matches[root];
      // Without this lookup every real use would read as a copy.
      if (matches === undefined) return { ok: false, reason: 'capture-invalid', detail: `${root} was not looked up` };
      for (const id of matches) roots.add(id);
    }
    // A wrapper around the component may carry the selector of the map, so a layer inside of it counts too.
    const isReal = found.some((element) => isInside(element, roots, elements));
    const isAccepted = !isReal && entry.accepted.some(({ part, property }) => part === instance.node.name && property === COMPONENT);
    checks.push({
      id: `${instance.node.id}:${COMPONENT}`, where: instance.node.name, property: COMPONENT,
      design: component.name, actual: isReal ? component.name : 'copy', status: isReal ? 'pass' : isAccepted ? 'accepted' : 'fail',
      designBox: layers[0]?.box ?? null, actualBox: first.box,
    });
    placed.push({ ...place, use: isReal ? 'used' : isAccepted ? 'accepted' : 'copied', reason: null });
  }
  return {
    ok: true,
    value: {
      state, entry, placed,
      isForced: entry.states.some(({ variant, force }) => variant === state.variant && force !== null),
      own: approved.find(({ entries }) => entries.some(({ name }) => name === entry.name)) ?? null,
      paths: layerPaths(node),
      frame: frame.value,
      comparison: { ...comparison.value, checks },
    },
  };
}

// ───────────────────────────────────────────────────────────────────
// 4. CAUSE
// ───────────────────────────────────────────────────────────────────

/**
 * One wrong value of a component. Another wrong value on the same property is a
 * fault of its own: it stays when the component is repaired, and it would then
 * look like something the repair broke. Fractions of a pixel make no difference.
 */
function faultOf(owner: ApprovedComponent, variant: string | null, path: string, { id, actual }: Check): NonNullable<Cause['fault']> {
  const value = actual.replace(/\d+\.\d+(?= px)/g, (length) => String(Math.round(Number(length))));
  return { id: JSON.stringify([owner.name, variant, path, keyOf(id), value]), owner };
}

/** The same check in the component's own entry, or null when it was not measured under the same conditions. */
function ownCheck(at: Judged, { component, instance }: Placed, path: string, key: string, measured: readonly Judged[]): Check | null {
  const own = measured.find((one) => one.own === component && one.state.variant === instance.variant
    // A hover that only the own entry was held in is another state than the one the page shows.
    && !one.isForced && one.entry.theme === at.entry.theme && one.state.viewport === at.state.viewport);
  const layer = own === undefined ? undefined : [...own.paths].find(([, other]) => other === path)?.[0];
  return own?.comparison.checks.find((one) => one.id === `${layer}:${key}`) ?? null;
}

/**
 * Find the cause of one failed check, from the innermost component outwards. A
 * fault that a component has on its own explains every place inside of it.
 */
function causeOf(at: Judged, check: Check, measured: readonly Judged[]): Cause | 'accepted' | null {
  const [layer, key] = [layerOf(check.id), keyOf(check.id)];
  let copied: Cause | null = null;
  let unknown: Cause | null = null;
  let restyled: Cause | null = null;
  // The entry of a component has a fault of the component itself, also where it holds a copy of another one.
  const ownFault = at.own === null ? null : faultOf(at.own, at.state.variant, at.paths.get(layer) ?? '', check);

  for (const place of at.placed.filter(({ paths }) => paths.has(layer)).reverse()) {
    const { component, instance, use } = place;
    const isOuter = layer === instance.node.id && OUTER.includes(key);
    if (use === 'copied') {
      if (!isOuter) copied ??= { cause: 'one-off', component, fault: ownFault };
      continue;
    }
    if (use === 'accepted' || use === 'not-judged') continue;
    const path = place.paths.get(layer) ?? '';
    const own = ownCheck(at, place, path, key, measured);
    if (own?.status === 'fail') return { cause: 'component-wrong', component, fault: faultOf(component, instance.variant, path, check) };
    if (own?.status === 'accepted' && own.actual === check.actual) return 'accepted';
    if (isOuter) continue;
    if (own?.status === 'pass') restyled ??= { cause: 'used-wrong', component, fault: null };
    else unknown ??= { cause: 'unknown', component, fault: null };
  }
  if (copied !== null || unknown !== null) return copied ?? unknown;
  return at.own === null ? restyled : { cause: 'component-wrong', component: at.own, fault: ownFault };
}

/**
 * Compare the checked states with their design and judge the approved components in them.
 *
 * A fault of a component is counted once: in the component's own entry when that
 * is checked, else in the first entry that shows it. Elsewhere its check is only
 * shown, and the result word of that entry stays `differs`.
 *
 * @returns A comparison or its refusal for each checked state, and the findings.
 * @throws When the design of a measured entry or of an approved component is not in `files`.
 */
export function checkComponentUse(input: ComponentUseInput): ComponentUse {
  const approved = approvedComponents(input.map, input.files);
  const checked = input.checked.map((state) => ({ state, judged: judgeState(state, input, approved) }));
  const judged = checked.flatMap((one) => (one.judged.ok ? [one.judged.value] : []));
  // A reference that cannot be measured leaves the cause unknown, and the entries can still be judged.
  const references = input.references.map((state) => judgeState(state, input, approved)).flatMap((one) => (one.ok ? [one.value] : []));
  const measured = [...judged, ...references];

  // All causes are read before a status changes, because the entries are held against each other.
  const causes = judged.flatMap((at) => at.comparison.checks.filter((one) => one.status === 'fail').flatMap((check) => {
    const cause = causeOf(at, check, measured);
    return cause === null ? [] : [{ at, check, cause }];
  }));
  const faults = new Map<string, Array<{ at: Judged; check: Check; cause: Cause }>>();
  const findings: ComponentFinding[] = [];
  for (const { at, check, cause } of causes) {
    if (cause === 'accepted') {
      check.status = 'accepted';
      continue;
    }
    for (const place of at.placed) {
      if (cause.cause === 'used-wrong' && place.component === cause.component && place.paths.has(layerOf(check.id))) place.use = 'restyled';
    }
    const fault = cause.fault?.id ?? JSON.stringify(['', at.state.entry, at.state.variant, check.id]);
    faults.set(fault, [...(faults.get(fault) ?? []), { at, check, cause }]);
  }

  const results = new Map(judged.map((at) => [at.state, {
    result: verdict(at.comparison.checks, at.comparison.gaps),
    layersMatched: countMatched(at.frame, at.comparison.checks, at.comparison.gaps),
  }]));
  for (const shown of faults.values()) {
    const counted = shown.find(({ at, cause }) => cause.fault !== null && at.own === cause.fault.owner) ?? shown[0];
    if (counted === undefined) continue;
    const { at, check, cause } = counted;
    const others = shown.filter((other) => other !== counted);
    for (const other of others) other.check.status = 'shown';
    findings.push({
      entry: at.state.entry, state: at.state.variant, checkId: check.id, cause: cause.cause, component: cause.component.name,
      code: [...new Set(cause.component.entries.map(({ code }) => code))],
      alsoOn: [...new Set(others.map((one) => one.at.state.entry))].filter((name) => name !== at.state.entry),
      shown: others.map((one) => ({ entry: one.at.state.entry, state: one.at.state.variant, checkId: one.check.id })),
    });
  }

  return {
    entries: checked.map(({ state, judged: one }) => ({
      entry: state.entry, variant: state.variant,
      result: one.ok
        ? { ok: true, value: { ...one.value.comparison, ...results.get(state), failed: one.value.comparison.checks.filter(({ status }) => status === 'fail').length } }
        : one,
    })),
    findings,
    places: judged.flatMap((at) => at.placed.map(({ component, instance, use, reason }) => ({
      component: component.name, entry: at.state.entry, state: at.state.variant, layer: instance.node.name, use, reason,
    }))),
    approved: approved.map(({ name }) => name),
    missing: [...new Set(judged.flatMap(({ entry, state }) => designInstances(approved, input.files, entry, state.variant)
      // What stands inside another component is that one's affair.
      .filter((one) => !one.isNested && one.component === null && one.namesake === null)
      .map(({ setName }) => setName)))],
  };
}

/** Keep only the checks about components of one entry, for a list of component use without the page's own faults. */
export function componentChecksOnly(use: ComponentUse, entry: string, variant: string | null, comparison: Comparison): Comparison {
  const isHere = (one: { entry: string; state: string | null }): boolean => one.entry === entry && one.state === variant;
  const own = new Set(use.findings.filter(isHere).map((one) => one.checkId));
  // A fault that is counted on another entry is wrong here too, so this one is not aligned.
  const shown = new Set(use.findings.flatMap((one) => one.shown.filter(isHere)).map((one) => one.checkId));
  const checks = comparison.checks.filter((one) => own.has(one.id) || shown.has(one.id) || one.property === COMPONENT);
  return { ...comparison, result: shown.size > 0 ? 'differs' : verdict(checks, comparison.gaps), checks, guesses: [], failed: checks.filter(({ status }) => status === 'fail').length };
}

// ───────────────────────────────────────────────────────────────────
// 5. SOURCE FILES
// ───────────────────────────────────────────────────────────────────

/**
 * List the files outside a component that write its `root` attribute, because a
 * copy that carries it passes as the component. The list is for a person.
 *
 * @param sources - The text files of the checked commit.
 */
export function rootWriters(map: DesignMap, sources: ReadonlyArray<{ path: string; text: string }>): RootWriter[] {
  const writers: RootWriter[] = [];
  const escape = (text: string): string => text.replace(/[^\w-]/g, '\\$&');
  const approved = map.entries.filter(({ code }) => code !== null);
  for (const { name, root } of approved) {
    // Entries of one component, such as one per theme, share its root and give one line.
    if (root === null || approved.find((other) => other.root === root)?.name !== name) continue;
    // The last attribute of a longer selector is the one on the component itself.
    const attribute = [...root.matchAll(/\[([^[\]]*)\]/g)].at(-1)?.[1]?.trim();
    const [, key, given] = /^([\w-]+)\s*(?:[~|^$*]?=([^]*))?$/.exec(attribute ?? '') ?? [];
    if (key === undefined) continue;
    const value = given?.trim().replace(/^["']|["']$/g, '').trim();
    // No two runs of spaces stand side by side, because a branch can hold a very long one and each split of it would be tried.
    const written = value === undefined ? '(?![\\w-])' : `["'\`]?\\s*[=:]\\s*(?:\\{\\s*)?["'\`]?${escape(value)}(?![\\w-])`;
    // Behind a `[` the name only selects by the attribute.
    const use = new RegExp(`(?<![\\w[-])${escape(key)}${written}`);
    for (const { path, text } of sources) {
      const isOwn = approved.some((other) => other.code !== null && other.root === root && isUnder(path, other.code));
      if (!isOwn && use.test(text)) writers.push({ component: name, path });
    }
  }
  return writers;
}
