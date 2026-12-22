// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Design Snapshot
// ───────────────────────────────────────────────────────────────────
//
// The frozen design of one check. Figma allows few calls, so a check costs one
// nodes call and one images call per file, and each step is stored before the
// next one starts. A later round and a check that goes on after a limit read
// the folder and ask only for what is still missing. The images are asked for
// the version the nodes came from, so a designer who saves in between cannot
// put values and pictures of two designs beside each other.

import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { STATE_DIR_MODE, STATE_FILE_MODE, writeStateFile } from '../lib/state-root.js';
import { readFactoryJson } from './factory-state.js';

import type { FigmaNode } from './design-map.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

const FIGMA_API_BASE = 'https://api.figma.com';

/** Figma draws the pictures while the images call waits, so this is longer than for other calls. */
const CALL_TIMEOUT_MS = 60_000;

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** What to freeze. A map entry fits, and so does a link without one under a single null variant. */
export interface DesignTarget {
  name: string;
  design: FigmaNode;
  states: ReadonlyArray<{ variant: string | null }>;
}

/** A layer as Figma describes it. The fields beside these are read by the comparison. */
export interface FigmaLayer {
  id: string;
  name: string;
  type: string;
  children?: FigmaLayer[];
  [property: string]: unknown;
}

/** One asked node, with the source components and sets its instances point at, by their node id. */
export interface FigmaAnswer {
  document: FigmaLayer;
  components: Record<string, unknown>;
  componentSets: Record<string, unknown>;
}

/** What was frozen of one Figma file. */
export interface DesignFile {
  fileKey: string;
  version: string;
  lastModified: string;
  nodes: Record<string, FigmaAnswer>;
}

/** The design of one entry state. */
export interface DesignPicture {
  entry: string;
  variant: string | null;
  fileKey: string;
  nodeId: string;
  node: FigmaLayer;
  /** The PNG on disk, drawn at scale 1. */
  path: string;
}

/** The frozen design of one check. */
export interface DesignSnapshot {
  files: DesignFile[];
  /** One picture per entry state, in the order of the targets. */
  pictures: DesignPicture[];
}

/**
 * Why there is no snapshot. `design-missing` waits for a person, and
 * `design-unavailable` passes by itself.
 */
export interface DesignFailure {
  ok: false;
  reason: 'design-missing' | 'design-unavailable';
  /** Never holds the token. */
  detail: string;
  /** The earliest time to try again as an ISO time, or null when Figma named none. */
  notBefore: string | null;
}

/** What a snapshot is made from. */
export interface FreezeInput {
  /** The folder of this check's design. It is made when absent, and holds the snapshot after it. */
  folder: string;
  targets: readonly DesignTarget[];
  /** The files the profile allows. */
  fileKeys: readonly string[];
  token: string;
  apiBase?: string;
  now?: () => Date;
}

type Frozen<T> = { ok: true; value: T } | DesignFailure;

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

function missing(detail: string): DesignFailure {
  return { ok: false, reason: 'design-missing', detail, notBefore: null };
}

function unavailable(detail: string, notBefore: string | null = null): DesignFailure {
  return { ok: false, reason: 'design-unavailable', detail, notBefore };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The cause of a failed request. The message is left out, because it can quote the token it could not send. */
function networkCause(error: unknown): string {
  const code = (error as { cause?: { code?: unknown } } | null)?.cause?.code;
  return `network: ${typeof code === 'string' ? code : error instanceof Error ? error.name : 'failed'}`;
}

/** The time a `Retry-After` in seconds names. More digits than nine would leave the range of a date. */
function retryTime(header: string | null, now: Date): string | null {
  return header !== null && /^\d{1,9}$/.test(header) ? new Date(now.getTime() + Number(header) * 1000).toISOString() : null;
}

/** The names of the variants of a component set. A component that has none is its own only variant. */
export function variantNames(layer: FigmaLayer): string[] {
  return variantsOf(layer).map((variant) => variant.name);
}

function variantsOf(layer: FigmaLayer): FigmaLayer[] {
  return layer.type === 'COMPONENT_SET' ? layer.children ?? [] : [layer];
}

// ───────────────────────────────────────────────────────────────────
// 3. CALLS
// ───────────────────────────────────────────────────────────────────

/** Ask the API for one file and give its JSON, or say whether waiting can help. */
async function callFigma(input: FreezeInput, fileKey: string, path: string): Promise<Frozen<Record<string, unknown>>> {
  let response: Response;
  let text: string;
  try {
    response = await fetch(`${input.apiBase ?? FIGMA_API_BASE}${path}`, {
      headers: { 'X-Figma-Token': input.token },
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      // Neither call redirects, so a redirect is refused rather than followed with the token.
      redirect: 'error',
    });
    text = await response.text();
  } catch (error: unknown) {
    return unavailable(`file ${fileKey}: ${networkCause(error)}`);
  }
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    // A proxy answers with a page. The status and the check below say what that means.
  }
  const said = isObject(body) ? body.err ?? body.message : null;
  const message = typeof said === 'string' ? `: ${said.replaceAll(input.token, '[token]').slice(0, 200)}` : '';
  const detail = `file ${fileKey}: HTTP ${response.status}${message}`;
  if (response.status === 429) return unavailable(detail, retryTime(response.headers.get('retry-after'), (input.now ?? (() => new Date()))()));
  // A refused token or a file it cannot open stays so until a person acts. A timeout passes.
  if (response.status >= 400 && response.status < 500 && response.status !== 408) return missing(detail);
  // The API can report an error in the body of a good status.
  if (response.status !== 200 || !isObject(body) || typeof said === 'string') return unavailable(detail);
  return { ok: true, value: body };
}

function isLayer(value: unknown): value is FigmaLayer {
  return isObject(value) && typeof value.id === 'string' && typeof value.name === 'string' && typeof value.type === 'string';
}

/** A null node is a design that is gone, and an id the answer leaves out is a broken answer. */
async function fetchNodes(input: FreezeInput, fileKey: string, targets: readonly DesignTarget[]): Promise<Frozen<DesignFile>> {
  const ids = [...new Set(targets.map((target) => target.design.nodeId))];
  const answer = await callFigma(input, fileKey, `/v1/files/${fileKey}/nodes?ids=${encodeURIComponent(ids.join(','))}`);
  if (!answer.ok) return answer;
  const { version, lastModified, nodes: given } = answer.value;
  if (typeof version !== 'string' || typeof lastModified !== 'string' || !isObject(given)) return unavailable(`file ${fileKey}: the nodes answer is unreadable`);
  const nodes: Record<string, FigmaAnswer> = {};
  for (const id of ids) {
    const node = given[id];
    if (node === null) continue;
    if (!isObject(node) || !isLayer(node.document)) return unavailable(`file ${fileKey}: the answer for node ${id} is unreadable`);
    nodes[id] = {
      document: node.document,
      components: isObject(node.components) ? node.components : {},
      componentSets: isObject(node.componentSets) ? node.componentSets : {},
    };
  }
  const gaps = targets.flatMap(({ name, design, states }) => {
    const node = nodes[design.nodeId];
    if (node === undefined) return [`${name}: node ${design.nodeId}`];
    const drawn = variantNames(node.document);
    return states.filter(({ variant }) => variant !== null && !drawn.includes(variant)).map(({ variant }) => `${name}: variant ${variant}`);
  });
  return gaps.length > 0 ? missing(gaps.join(', ')) : { ok: true, value: { fileKey, version, lastModified, nodes } };
}

/** Ask Figma to draw the nodes at the frozen version, and give the link of each picture. */
async function fetchLinks(input: FreezeInput, file: DesignFile, pictures: readonly DesignPicture[]): Promise<Frozen<Record<string, string>>> {
  // Without the absolute bounds a shadow makes the picture wider than the frame it stands beside.
  const query = new URLSearchParams({
    ids: [...new Set(pictures.map((picture) => picture.nodeId))].join(','),
    version: file.version,
    format: 'png',
    scale: '1',
    use_absolute_bounds: 'true',
  });
  const answer = await callFigma(input, file.fileKey, `/v1/images/${file.fileKey}?${query}`);
  if (!answer.ok) return answer;
  const images = isObject(answer.value.images) ? answer.value.images : {};
  const undrawn = pictures.filter((picture) => images[picture.nodeId] === null);
  if (undrawn.length > 0) return missing(undrawn.map((picture) => `${picture.entry}: no picture of node ${picture.nodeId}`).join(', '));
  if (pictures.some((picture) => typeof images[picture.nodeId] !== 'string')) return unavailable(`file ${file.fileKey}: the images answer is unreadable`);
  return { ok: true, value: images as Record<string, string> };
}

/** Download one picture. The link carries its own right to read, so the token stays out of it. */
async function download(link: string, path: string): Promise<{ problem: string; hasLapsed: boolean } | null> {
  try {
    const response = await fetch(link, { signal: AbortSignal.timeout(CALL_TIMEOUT_MS) });
    const bytes = Buffer.from(await response.arrayBuffer());
    if (response.status !== 200) return { problem: `HTTP ${response.status}`, hasLapsed: response.status >= 400 && response.status < 500 };
    if (!bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) return { problem: 'not a PNG', hasLapsed: false };
    // Renamed into place, so a picture that exists is a whole one.
    writeFileSync(`${path}.tmp`, bytes, { mode: STATE_FILE_MODE });
    renameSync(`${path}.tmp`, path);
    return null;
  } catch (error: unknown) {
    return { problem: networkCause(error), hasLapsed: false };
  }
}

// ───────────────────────────────────────────────────────────────────
// 4. SNAPSHOT
// ───────────────────────────────────────────────────────────────────

/** Name the picture of each entry state. Throws when the frozen nodes do not hold it. */
function picturesOf(file: DesignFile, folder: string, targets: readonly DesignTarget[]): DesignPicture[] {
  return targets.flatMap(({ name, design, states }) => states.map(({ variant }) => {
    const document = file.nodes[design.nodeId]?.document;
    const node = variant === null || document === undefined ? document : variantsOf(document).find((layer) => layer.name === variant);
    // A second nodes call would mix two versions in one check, so all targets have to be named at the first call.
    if (node === undefined) throw new Error(`design-not-frozen: ${design.nodeId}`);
    // The id of a layer in an instance holds `;`, and a colon is no part of a portable file name.
    const path = join(folder, `${node.id.replaceAll(':', '-').replaceAll(';', '_')}.png`);
    return { entry: name, variant, fileKey: file.fileKey, nodeId: node.id, node, path };
  }));
}

async function freezeFile(input: FreezeInput, fileKey: string, targets: readonly DesignTarget[]): Promise<Frozen<DesignSnapshot>> {
  const folder = join(input.folder, fileKey);
  const nodesFile = join(folder, 'nodes.json');
  const linksFile = join(folder, 'links.json');

  // Only this module writes the file, and it is replaced whole, so one that reads is a complete answer.
  const kept = readFactoryJson(nodesFile);
  let file: DesignFile;
  if (kept.ok) {
    file = kept.value as DesignFile;
  } else {
    const fetched = await fetchNodes(input, fileKey, targets);
    if (!fetched.ok) return fetched;
    file = fetched.value;
    // Pictures beside nodes that cannot be read may be of another version.
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true, mode: STATE_DIR_MODE });
    writeStateFile(nodesFile, file);
  }

  const pictures = picturesOf(file, folder, targets);
  if (pictures.some((picture) => !existsSync(picture.path))) {
    const keptLinks = readFactoryJson(linksFile);
    let links: Record<string, string>;
    if (keptLinks.ok) {
      links = keptLinks.value as Record<string, string>;
    } else {
      const fetched = await fetchLinks(input, file, pictures);
      if (!fetched.ok) {
        // A person has to change the design now, and the next check has to see that change.
        if (fetched.reason === 'design-missing') rmSync(folder, { recursive: true, force: true });
        return fetched;
      }
      links = fetched.value;
      writeStateFile(linksFile, links);
    }
    for (const { nodeId, path } of pictures) {
      if (existsSync(path)) continue;
      const failed = await download(links[nodeId], path);
      if (failed === null) continue;
      if (failed.hasLapsed) rmSync(linksFile, { force: true });
      return unavailable(`file ${fileKey}: picture of ${nodeId}: ${failed.problem}`);
    }
  }
  // Anyone with a link can open the picture for as long as the link lasts.
  rmSync(linksFile, { force: true });
  return { ok: true, value: { files: [file], pictures } };
}

/**
 * Freeze the design of one check, or read it back when the folder holds it.
 *
 * Call it with the same targets for every round. It asks Figma for nothing the
 * folder already has.
 *
 * @returns The snapshot, or `design-missing` or `design-unavailable` without
 *   one. Never throws for an API or network failure.
 */
export async function freezeDesign(input: FreezeInput): Promise<Frozen<DesignSnapshot>> {
  // Settled for all files first, so a check that cannot succeed spends no call.
  const foreign = input.targets.filter(({ design }) => !input.fileKeys.includes(design.fileKey));
  if (foreign.length > 0) return missing(foreign.map(({ name, design }) => `${name}: file ${design.fileKey} is not in design.fileKeys`).join(', '));

  const files: DesignFile[] = [];
  const pictures: DesignPicture[] = [];
  for (const fileKey of new Set(input.targets.map(({ design }) => design.fileKey))) {
    const frozen = await freezeFile(input, fileKey, input.targets.filter(({ design }) => design.fileKey === fileKey));
    if (!frozen.ok) return frozen;
    files.push(...frozen.value.files);
    pictures.push(...frozen.value.pictures);
  }
  // Read file by file, and shown in the order the targets came in.
  const order = input.targets.map(({ name }) => name);
  pictures.sort((one, other) => order.indexOf(one.entry) - order.indexOf(other.entry));
  return { ok: true, value: { files, pictures } };
}
