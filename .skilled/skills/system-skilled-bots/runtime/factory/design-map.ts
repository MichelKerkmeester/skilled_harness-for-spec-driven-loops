// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Design Map
// ───────────────────────────────────────────────────────────────────
//
// The committed file that says which Figma frame belongs to which running
// address. The program measures by it, so nothing in it is guessed: the keys
// are closed and a bad entry is refused by the dotted name of its field. An
// address names a preview of the profile and never a host, because the page is
// served on a port that is chosen for each capture.

import type { Result } from '../lib/repo-config.js';
import type { DesignFile, FigmaAnswer, FigmaLayer } from './design-figma.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** Where the map lies in the repository. */
export const DESIGN_MAP_FILE = 'bots/design-map.json';

const PREVIEWS = ['app', 'stories'] as const;
const THEMES = ['light', 'dark'] as const;
const FORCED_STATES = ['hover', 'focus'] as const;

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const STORY_ID = /^[\p{L}\p{N}_-]+$/u;
const FILE_KEY = /^[A-Za-z0-9]+$/;
const NODE_ID = /^I?\d+:\d+(?:;\d+:\d+)*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Files that hold a component in every framework that writes them. */
const COMPONENT_EXTENSIONS = ['.tsx', '.jsx', '.vue', '.svelte'];
const TEST_OR_STORY = /\.(?:test|spec|stories|story)\.[^./]+$/;

/** One node of one Figma file. The id is in the form the API uses, `12:340`. */
export interface FigmaNode {
  fileKey: string;
  nodeId: string;
}

/** A place the running code shows something at. */
export interface PreviewAddress {
  preview: (typeof PREVIEWS)[number];
  /** A path with its query for `app`, a story id for `stories`. */
  address: string;
}

/** One state to picture. */
export interface DesignState {
  /** The variant's name in the component set. Null for a page or a screen, which has one state. */
  variant: string | null;
  at: PreviewAddress;
  force: (typeof FORCED_STATES)[number] | null;
}

/** A difference a person accepted. */
export interface AcceptedDeviation {
  part: string;
  property: string;
  why: string;
  by: string;
  on: string;
}

/** One entry of the map. */
export interface DesignEntry {
  name: string;
  /** `frame` for a page or a screen, `component` for a component set. */
  kind: 'frame' | 'component';
  design: FigmaNode;
  theme: (typeof THEMES)[number];
  root: string | null;
  /** The source file or folder of an approved component. */
  code: string | null;
  states: DesignState[];
  parts: Array<{ layer: string; selector: string }>;
  /** The names a build tool gives a font family. */
  fonts: Array<{ family: string; names: string[] }>;
  accepted: AcceptedDeviation[];
}

/** The parsed map, with its entries in the order of the file. */
export interface DesignMap {
  version: 1;
  entries: DesignEntry[];
}

/** One field that differs between two versions of an entry. Null where a version has no such field. */
export interface FieldChange {
  field: string;
  before: string | null;
  after: string | null;
}

/** One entry that differs between two versions of the map. */
export interface EntryChange {
  entry: string;
  change: 'added' | 'removed' | 'changed';
  /** The changed fields, empty for an entry that is new or gone. */
  fields: FieldChange[];
}

/** A component that other places have to use, because its entries name its source. */
export interface ApprovedComponent {
  /** The name of its first entry. */
  name: string;
  /** Every entry of the same component set, such as one per theme. */
  entries: Array<DesignEntry & { root: string; code: string }>;
  /** The name of the component set in the design. */
  setName: string;
  /** What Figma knows the component set by in every file, or null when its answer names none. */
  key: string | null;
}

/** One visible instance of a component in a design. */
export interface DesignInstance {
  node: FigmaLayer;
  setName: string;
  variant: string;
  /** Null when no approved component has the key of this one. */
  component: ApprovedComponent | null;
  /** An approved component with another key and the same name. It is a hint for a person and proves nothing. */
  namesake: ApprovedComponent | null;
  /** It stands inside another instance. */
  isNested: boolean;
}

/** One file a branch touches, with the status letter git gives it when renames are off. */
export interface BranchFile {
  path: string;
  status: string;
}

/** An approved component whose source a branch changes. Its entries and the ones that show it have to be checked. */
export interface ComponentChange {
  component: string;
  entries: string[];
  files: string[];
  shownOn: string[];
}

type Fields = Record<string, unknown>;
type Check<T> = (value: unknown) => value is T;

// Unwinds the nested parse to `parseDesignMap`, which turns it into a refusal.
class FieldRefusal extends Error {
  constructor(readonly reason: string, readonly field: string) {
    super(`${reason}: ${field}`);
    this.name = 'FieldRefusal';
  }
}

// ───────────────────────────────────────────────────────────────────
// 2. VALUE CHECKS
// ───────────────────────────────────────────────────────────────────

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '' && !CONTROL_CHARACTERS.test(value);
const isNames = (value: unknown): value is string[] => Array.isArray(value) && value.length > 0 && value.every(isText);

function isOneOf<T extends string>(values: readonly T[]): Check<T> {
  return (value): value is T => values.some((known) => known === value);
}

/** A path from the root of the repository, without wildcards. A folder may end in `/`. */
const isTreePath = (value: unknown): value is string => {
  if (!isText(value) || /[*?\\]/.test(value)) return false;
  return value.replace(/\/$/, '').split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..');
};

/** The date parser rolls a day like 30 February over, so the day has to come back as it was written. */
const isDay = (value: unknown): value is string => {
  if (typeof value !== 'string' || !DAY.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(value);
};

// ───────────────────────────────────────────────────────────────────
// 3. LINKS AND ADDRESSES
// ───────────────────────────────────────────────────────────────────

/**
 * Read a link to one node of a Figma design file.
 *
 * @returns The file key and the node id in the API's form, or null when the
 *   text is no such link. A branch gives its own key, because the API answers
 *   for a branch as for a file.
 */
export function parseFigmaLink(link: string): FigmaNode | null {
  if (!URL.canParse(link)) return null;
  const url = new URL(link);
  if (url.protocol !== 'https:' || !['www.figma.com', 'figma.com'].includes(url.host)) return null;
  const [, kind, key, next, branch] = url.pathname.split('/');
  if (kind !== 'design' && kind !== 'file') return null;
  const fileKey = next === 'branch' ? branch : key;
  const nodeId = url.searchParams.get('node-id')?.replaceAll('-', ':');
  if (fileKey === undefined || nodeId === undefined || !FILE_KEY.test(fileKey) || !NODE_ID.test(nodeId)) return null;
  return { fileKey, nodeId };
}

function parseAddress(value: unknown): PreviewAddress | null {
  if (!isText(value)) return null;
  const split = value.indexOf(':');
  // Without a colon the cuts below would take `storiess` for a story of that name.
  if (split === -1) return null;
  const preview = PREVIEWS.find((known) => known === value.slice(0, split));
  const address = value.slice(split + 1);
  if (preview === undefined) return null;
  if (preview === 'stories') return STORY_ID.test(address) ? { preview, address } : null;
  // The browser reads `//host` and `/\host` as another host, and the preview answers on this machine only.
  return /^\/(?![/\\])/.test(address) ? { preview, address } : null;
}

// ───────────────────────────────────────────────────────────────────
// 4. PARSER
// ───────────────────────────────────────────────────────────────────

/** Read an object, whose keys are all known when a list of them is given. */
function fieldsOf(value: unknown, at: string, keys?: readonly string[]): Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new FieldRefusal('field-invalid', at);
  const unknown = keys === undefined ? undefined : Object.keys(value).find((key) => !keys.includes(key));
  if (unknown !== undefined) throw new FieldRefusal('unknown-key', at === '' ? unknown : `${at}.${unknown}`);
  return value as Fields;
}

/** Read one field. Without a fallback the field is required. */
function read<T, TFallback = T>(fields: Fields, at: string, key: string, check: Check<T>, fallback?: TFallback): T | TFallback {
  const name = at === '' ? key : `${at}.${key}`;
  if (!Object.hasOwn(fields, key)) {
    if (fallback === undefined) throw new FieldRefusal('field-missing', name);
    return fallback;
  }
  const value = fields[key];
  if (!check(value)) throw new FieldRefusal('field-invalid', name);
  return value;
}

/** Read an optional object whose keys are names the author chose, in the order of the file. */
function readNamed<T>(fields: Fields, at: string, key: string, check: Check<T>): Array<[string, T]> {
  if (!Object.hasOwn(fields, key)) return [];
  const named = fieldsOf(fields[key], `${at}.${key}`);
  return Object.keys(named).map((name) => [name, read(named, `${at}.${key}`, name, check)]);
}

function readAddress(fields: Fields, at: string): PreviewAddress {
  const address = parseAddress(read(fields, at, 'at', isText));
  if (address === null) throw new FieldRefusal('field-invalid', `${at}.at`);
  return address;
}

function parseStates(fields: Fields, at: string): DesignState[] {
  if (!Object.hasOwn(fields, 'states')) return [{ variant: null, at: readAddress(fields, at), force: null }];
  // With both, one of the two addresses would be ignored without a word.
  if (Object.hasOwn(fields, 'at')) throw new FieldRefusal('field-invalid', `${at}.at`);
  const states = fieldsOf(fields.states, `${at}.states`);
  if (Object.keys(states).length === 0) throw new FieldRefusal('field-invalid', `${at}.states`);
  return Object.keys(states).map((variant) => {
    const stateAt = `${at}.states.${variant}`;
    const state = fieldsOf(states[variant], stateAt, ['at', 'force']);
    return { variant, at: readAddress(state, stateAt), force: read(state, stateAt, 'force', isOneOf(FORCED_STATES), null) };
  });
}

function parseAccepted(fields: Fields, at: string): AcceptedDeviation[] {
  const accepted: AcceptedDeviation[] = [];
  const given = read(fields, at, 'accepted', (value): value is unknown[] => Array.isArray(value), []);
  for (const [index, value] of given.entries()) {
    const lineAt = `${at}.accepted[${index}]`;
    const line = fieldsOf(value, lineAt, ['part', 'property', 'why', 'by', 'on']);
    const part = read(line, lineAt, 'part', isText);
    const property = read(line, lineAt, 'property', isText);
    // Two reasons for one deviation leave open which one a person agreed to.
    if (accepted.some((other) => other.part === part && other.property === property)) throw new FieldRefusal('field-invalid', lineAt);
    accepted.push({ part, property, why: read(line, lineAt, 'why', isText), by: read(line, lineAt, 'by', isText), on: read(line, lineAt, 'on', isDay) });
  }
  return accepted;
}

function parseEntry(name: string, value: unknown): DesignEntry {
  const at = `entries.${name}`;
  if (!isText(name)) throw new FieldRefusal('field-invalid', at);
  const fields = fieldsOf(value, at, ['design', 'at', 'theme', 'root', 'code', 'states', 'parts', 'fonts', 'accepted']);
  const design = parseFigmaLink(read(fields, at, 'design', isText));
  if (design === null) throw new FieldRefusal('field-invalid', `${at}.design`);
  const states = parseStates(fields, at);
  const kind = states[0].variant === null ? 'frame' : 'component';
  const code = read(fields, at, 'code', isTreePath, null);
  // Only a component can be the approved one that other places have to use.
  if (code !== null && kind === 'frame') throw new FieldRefusal('field-invalid', `${at}.code`);
  return {
    name,
    kind,
    design,
    theme: read(fields, at, 'theme', isOneOf(THEMES), 'light'),
    // An approved component is found on a page by its root, so without one each use would look like a copy.
    root: code === null ? read(fields, at, 'root', isText, null) : read(fields, at, 'root', isText),
    code,
    states,
    parts: readNamed(fields, at, 'parts', isText).map(([layer, selector]) => ({ layer, selector })),
    fonts: readNamed(fields, at, 'fonts', isNames).map(([family, names]) => ({ family, names })),
    accepted: parseAccepted(fields, at),
  };
}

/**
 * Read the text of the design map.
 *
 * @returns The map, `design-map-unreadable` when the text is no JSON, or
 *   `unknown-key`, `field-missing` or `field-invalid` with the dotted name of
 *   the first field that is wrong.
 */
export function parseDesignMap(text: string): Result<DesignMap> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'design-map-unreadable', detail: 'not JSON' };
  }
  try {
    const fields = fieldsOf(raw, '', ['version', 'entries']);
    const version = read(fields, '', 'version', (given): given is 1 => given === 1);
    if (!Object.hasOwn(fields, 'entries')) throw new FieldRefusal('field-missing', 'entries');
    const entries = fieldsOf(fields.entries, 'entries');
    return { ok: true, value: { version, entries: Object.keys(entries).map((name) => parseEntry(name, entries[name])) } };
  } catch (error: unknown) {
    if (error instanceof FieldRefusal) return { ok: false, reason: error.reason, detail: error.field };
    throw error;
  }
}

// ───────────────────────────────────────────────────────────────────
// 5. VARIANTS AND CHANGES
// ───────────────────────────────────────────────────────────────────

/** The variants of the design that the entry has no line for, so the page can list them as not checked. */
export function uncheckedVariants(entry: DesignEntry, drawn: readonly string[]): string[] {
  // A page's frame would come back as a variant that nobody checked.
  if (entry.kind === 'frame') return [];
  return drawn.filter((variant) => entry.states.every((state) => state.variant !== variant));
}

/** Each field of an entry by its dotted name, in the words a person wrote. */
function entryFields(entry: DesignEntry): Map<string, string> {
  const fields = new Map([['design', `${entry.design.fileKey} ${entry.design.nodeId}`], ['theme', entry.theme]]);
  if (entry.root !== null) fields.set('root', entry.root);
  if (entry.code !== null) fields.set('code', entry.code);
  for (const { variant, at, force } of entry.states) {
    fields.set(variant === null ? 'at' : `states.${variant}`, `${at.preview}:${at.address}${force === null ? '' : `, ${force}`}`);
  }
  for (const { layer, selector } of entry.parts) fields.set(`parts.${layer}`, selector);
  for (const { family, names } of entry.fonts) fields.set(`fonts.${family}`, names.join(', '));
  for (const { part, property, why, by, on } of entry.accepted) fields.set(`accepted.${part}.${property}`, `${why} (${by}, ${on})`);
  return fields;
}

function fieldChanges(before: DesignEntry, after: DesignEntry): FieldChange[] {
  const [old, now] = [entryFields(before), entryFields(after)];
  return [...new Set([...old.keys(), ...now.keys()])]
    .map((field) => ({ field, before: old.get(field) ?? null, after: now.get(field) ?? null }))
    .filter((change) => change.before !== change.after);
}

/**
 * List what differs between two versions of the map. The order of the entries
 * and fields does not count, and neither does the title in a Figma link.
 *
 * @param before - The older map, or null when there was none.
 * @param after - The newer map, or null when the file is gone.
 */
export function designMapChanges(before: DesignMap | null, after: DesignMap | null): EntryChange[] {
  const old = before?.entries ?? [];
  const now = after?.entries ?? [];
  const changes: EntryChange[] = [];
  for (const entry of old) {
    const next = now.find(({ name }) => name === entry.name);
    if (next === undefined) {
      changes.push({ entry: entry.name, change: 'removed', fields: [] });
      continue;
    }
    const fields = fieldChanges(entry, next);
    if (fields.length > 0) changes.push({ entry: entry.name, change: 'changed', fields });
  }
  for (const { name } of now) {
    if (old.every((entry) => entry.name !== name)) changes.push({ entry: name, change: 'added', fields: [] });
  }
  return changes;
}

// ───────────────────────────────────────────────────────────────────
// 6. APPROVED COMPONENTS
// ───────────────────────────────────────────────────────────────────

/** Throws when the design is absent, because an entry that was not read would seem to show no component. */
function frozenAnswer(files: readonly DesignFile[], { fileKey, nodeId }: FigmaNode): FigmaAnswer {
  const answer = files.find((file) => file.fileKey === fileKey)?.nodes[nodeId];
  if (answer === undefined) throw new Error(`design-not-frozen: ${nodeId}`);
  return answer;
}

/** Read one text field of what Figma tells about a component or a set. */
function metadata(list: Record<string, unknown>, id: string | null, field: string): string | null {
  const about = id === null ? undefined : list[id];
  const value = typeof about === 'object' && about !== null ? (about as Fields)[field] : undefined;
  return typeof value === 'string' ? value : null;
}

/** What names a component in its design: the set of a variant, or the component itself when it has no set. */
function componentIdentity(answer: FigmaAnswer, id: string): { key: string | null; setName: string | null; variant: string | null } {
  const setId = metadata(answer.components, id, 'componentSetId');
  const variant = metadata(answer.components, id, 'name');
  return setId === null
    ? { key: metadata(answer.components, id, 'key'), setName: variant, variant }
    : { key: metadata(answer.componentSets, setId, 'key'), setName: metadata(answer.componentSets, setId, 'name'), variant };
}

/**
 * List the approved components, which are the entries with a `code` line.
 *
 * @param files - The frozen design, with the node of every entry that has `code`.
 * @throws When one of these nodes is absent.
 */
export function approvedComponents(map: DesignMap, files: readonly DesignFile[]): ApprovedComponent[] {
  const approved: ApprovedComponent[] = [];
  for (const entry of map.entries) {
    const { root, code } = entry;
    if (root === null || code === null) continue;
    const answer = frozenAnswer(files, entry.design);
    const { id, name, type } = answer.document;
    const { key, setName } = type === 'COMPONENT_SET'
      ? { key: metadata(answer.componentSets, id, 'key'), setName: name }
      : componentIdentity(answer, id);
    const known = key === null ? undefined : approved.find((one) => one.key === key);
    if (known === undefined) approved.push({ name: entry.name, entries: [{ ...entry, root, code }], setName: setName ?? name, key });
    else known.entries.push({ ...entry, root, code });
  }
  return approved;
}

/** The frozen layer of one state of an entry. Throws when the design does not hold it. */
export function designNode(files: readonly DesignFile[], entry: DesignEntry, variant: string | null): FigmaLayer {
  const { document } = frozenAnswer(files, entry.design);
  if (variant === null || document.type !== 'COMPONENT_SET') return document;
  const node = document.children?.find((child) => child.name === variant);
  if (node === undefined) throw new Error(`design-not-frozen: ${entry.name}, ${variant}`);
  return node;
}

/** List the visible instances in one state of an entry, each one before the instances inside of it. */
export function designInstances(
  approved: readonly ApprovedComponent[], files: readonly DesignFile[], entry: DesignEntry, variant: string | null,
): DesignInstance[] {
  const answer = frozenAnswer(files, entry.design);
  const instances: DesignInstance[] = [];
  const visit = (node: FigmaLayer, isNested: boolean): void => {
    if (node.visible === false || node.opacity === 0) return;
    const isInstance = node.type === 'INSTANCE' && typeof node.componentId === 'string';
    if (isInstance) {
      const identity = componentIdentity(answer, node.componentId as string);
      const setName = identity.setName ?? node.name;
      const component = approved.find(({ key }) => key !== null && key === identity.key) ?? null;
      const namesake = component === null ? approved.find((one) => one.setName === setName) ?? null : null;
      instances.push({ node, setName, variant: identity.variant ?? '', component, namesake, isNested });
    }
    for (const child of node.children ?? []) visit(child, isNested || isInstance);
  };
  visit(designNode(files, entry, variant), false);
  return instances;
}

/**
 * List the other entries whose design shows an approved component, also inside another one.
 *
 * @throws When the design of an entry is absent from `files`.
 */
export function entriesShowing(map: DesignMap, files: readonly DesignFile[], component: ApprovedComponent): string[] {
  const own = component.entries.map(({ name }) => name);
  return map.entries
    .filter((entry) => !own.includes(entry.name) && entry.states.some(({ variant }) =>
      // By a name alone too, because a check too many costs less than a page that was passed over.
      designInstances([component], files, entry, variant).some((one) => one.component !== null || one.namesake !== null)))
    .map(({ name }) => name);
}

/**
 * Find what a branch does to the approved components, and the component files it adds beside them.
 *
 * @param files - The frozen design of every entry of the map.
 */
export function componentChanges(
  map: DesignMap, files: readonly DesignFile[], branch: readonly BranchFile[],
): { changed: ComponentChange[]; added: string[] } {
  const approved = approvedComponents(map, files);
  const sources = approved.flatMap(({ entries }) => entries.map(({ code }) => code));
  const changed = approved.flatMap((component) => {
    const touched = branch.filter(({ path }) => component.entries.some(({ code }) => isUnder(path, code))).map(({ path }) => path);
    if (touched.length === 0) return [];
    return [{ component: component.name, entries: component.entries.map(({ name }) => name), files: touched, shownOn: entriesShowing(map, files, component) }];
  });
  // A project may keep its components in files of another kind, and its own sources tell which.
  const extensions = new Set([...COMPONENT_EXTENSIONS, ...sources.flatMap((code) => /\.[^./]+$/.exec(code)?.[0] ?? [])]);
  const added = branch
    .filter(({ path, status }) => status === 'A' && !TEST_OR_STORY.test(path) && !sources.some((code) => isUnder(path, code)))
    .filter(({ path }) => [...extensions].some((extension) => path.endsWith(extension)))
    .map(({ path }) => path);
  return { changed, added };
}

/** Whether a path is the source of a component or lies in its folder. */
export function isUnder(path: string, code: string): boolean {
  const base = code.replace(/\/$/, '');
  return path === base || path.startsWith(`${base}/`);
}
