// ───────────────────────────────────────────────────────────────────
// MODULE: Deterministic Artifact Serialization
// ───────────────────────────────────────────────────────────────────
// JSON.stringify orders integer-like object keys ahead of everything else, and
// several trigram windows are integer-like ("123"). A hand-rolled writer keeps
// one invariant instead — every object's keys are in code-unit order — which is
// what makes `stableStringify(JSON.parse(text)) === text` a usable validation
// of a freshly written artifact.
// ───────────────────────────────────────────────────────────────────

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { compareCodeUnits } from './normalize.mjs';

const INDENT = '  ';

// ───────────────────────────────────────────────────────────────────
// 1. SERIALIZATION
// ───────────────────────────────────────────────────────────────────

/**
 * Serializes a value the way `JSON.stringify(value, null, 2)` formats it, but
 * with every object's keys sorted by code unit.
 *
 * @param {unknown} value Plain JSON-compatible value.
 * @returns {string} Deterministic JSON text without a trailing newline.
 */
export function stableStringify(value) {
  /** @type {string[]} */
  const chunks = [];
  writeValue(value, 0, chunks);
  return chunks.join('');
}

/**
 * @param {unknown} value Value to emit.
 * @param {number} depth Current indent depth.
 * @param {string[]} chunks Output accumulator.
 * @returns {void}
 */
function writeValue(value, depth, chunks) {
  if (value === null || typeof value !== 'object') {
    chunks.push(JSON.stringify(value === undefined ? null : value));
    return;
  }

  const pad = INDENT.repeat(depth);
  const padInner = INDENT.repeat(depth + 1);

  if (Array.isArray(value)) {
    if (value.length === 0) {
      chunks.push('[]');
      return;
    }
    chunks.push('[\n');
    for (let i = 0; i < value.length; i += 1) {
      chunks.push(padInner);
      writeValue(value[i], depth + 1, chunks);
      chunks.push(i === value.length - 1 ? '\n' : ',\n');
    }
    chunks.push(`${pad}]`);
    return;
  }

  const keys = Object.keys(value).sort(compareCodeUnits);
  if (keys.length === 0) {
    chunks.push('{}');
    return;
  }
  chunks.push('{\n');
  for (let i = 0; i < keys.length; i += 1) {
    chunks.push(padInner, JSON.stringify(keys[i]), ': ');
    writeValue(value[keys[i]], depth + 1, chunks);
    chunks.push(i === keys.length - 1 ? '\n' : ',\n');
  }
  chunks.push(`${pad}}`);
}

// ───────────────────────────────────────────────────────────────────
// 2. HASHING
// ───────────────────────────────────────────────────────────────────

/**
 * @param {string | Buffer} data Content to digest.
 * @returns {string} Lowercase hex SHA-256.
 */
export function sha256(data) {
  return createHash('sha256').update(data).digest('hex');
}

/**
 * Stable identifier for one document path: the first 10 hex characters of the
 * path's SHA-256. Deriving the id from the path alone keeps every document's id
 * unchanged when another path enters or leaves the corpus.
 *
 * @param {string} documentPath Repo-relative document path.
 * @returns {string} Lowercase 10-character hex id.
 */
export function pathId(documentPath) {
  return sha256(documentPath).slice(0, 10);
}

// ───────────────────────────────────────────────────────────────────
// 3. PUBLICATION
// ───────────────────────────────────────────────────────────────────

/**
 * Writes a JSON artifact through a same-directory temporary file, re-reads and
 * validates it, then renames over the target. A failure at any step removes the
 * temporary file and leaves the previous artifact in place, because a rename
 * within one directory is the only step that is atomic.
 *
 * @param {string} targetPath Absolute destination path.
 * @param {unknown} value Value to serialize.
 * @param {(parsed: unknown, text: string) => void} [validate] Throws to abort publication.
 * @returns {{ bytes: number, sha256: string, text: string }} Published artifact facts.
 */
export function publishJson(targetPath, value, validate) {
  const directory = path.dirname(targetPath);
  fs.mkdirSync(directory, { recursive: true });

  const text = `${stableStringify(value)}\n`;
  const temporaryPath = path.join(directory, `.${path.basename(targetPath)}.tmp-${process.pid}`);

  try {
    fs.writeFileSync(temporaryPath, text, 'utf8');

    const readBack = fs.readFileSync(temporaryPath, 'utf8');
    if (readBack !== text) {
      throw new Error(`temporary artifact did not round-trip: ${temporaryPath}`);
    }
    const parsed = JSON.parse(readBack);
    if (`${stableStringify(parsed)}\n` !== readBack) {
      throw new Error(`temporary artifact is not in canonical form: ${temporaryPath}`);
    }
    if (validate) validate(parsed, readBack);

    fs.renameSync(temporaryPath, targetPath);
    return { bytes: Buffer.byteLength(text), sha256: sha256(text), text };
  } catch (error) {
    try {
      fs.rmSync(temporaryPath, { force: true });
    } catch {
      // The temporary file is best-effort cleanup; the publication failure is
      // the error worth surfacing.
    }
    throw error;
  }
}

// ───────────────────────────────────────────────────────────────────
// TRIGGER INDEX SHAPE
// ───────────────────────────────────────────────────────────────────

/** Schema the committed trigger index is written and read at. */
export const TRIGGER_INDEX_SCHEMA_VERSION = 3;

/** Shape of a path table key: the first 10 lowercase hex characters of a path hash. */
const PATH_ID_PATTERN = /^[0-9a-f]{10}$/;

/**
 * Structural invariant of a trigger index, shared by the generator's publish
 * gate and the reader's load gate so both ends refuse the same shapes. A
 * posting holds keys into the path table, so a non-array posting, an empty
 * posting, or a key the table does not hold would resolve to the wrong document
 * or drop a result silently at lookup time; a path table entry whose id does
 * not derive from its path is corrupt in the same way. A parseable artifact
 * that violates this is a corrupt artifact, and the only safe answer is to
 * refuse it and regenerate.
 *
 * @param {unknown} parsed Artifact as parsed from JSON.
 * @param {string} [label] Name used in error messages.
 * @returns {{ paths: Record<string, string>, phrases: Record<string, string[]> }} The validated tables.
 */
export function assertTriggerIndexShape(parsed, label = 'index') {
  if (!parsed || typeof parsed !== 'object') throw new Error(`${label} did not parse as an object`);
  const candidate = /** @type {Record<string, unknown>} */ (parsed);

  if (candidate.schemaVersion !== TRIGGER_INDEX_SCHEMA_VERSION) {
    throw new Error(
      `${label} schemaVersion is ${String(candidate.schemaVersion)}, expected ${TRIGGER_INDEX_SCHEMA_VERSION}`,
    );
  }
  if (!candidate.normalization || typeof candidate.normalization !== 'object') {
    throw new Error(`${label} is missing its normalization block`);
  }
  const paths = candidate.paths;
  const phrases = candidate.phrases;
  if (!paths || typeof paths !== 'object' || Array.isArray(paths)) {
    throw new Error(`${label} is missing its path table`);
  }
  if (!phrases || typeof phrases !== 'object' || Array.isArray(phrases)) {
    throw new Error(`${label} is missing its phrases map`);
  }
  const pathTable = /** @type {Record<string, unknown>} */ (paths);
  for (const [id, documentPath] of Object.entries(pathTable)) {
    if (!PATH_ID_PATTERN.test(id)) {
      throw new Error(`${label} path table key ${id} is not a path id`);
    }
    if (typeof documentPath !== 'string' || documentPath.length === 0) {
      throw new Error(`${label} path table entry ${id} is not a path`);
    }
    if (pathId(documentPath) !== id) {
      throw new Error(`${label} path table entry ${id} is not a path id of ${documentPath}`);
    }
  }
  for (const [normalized, posting] of Object.entries(phrases)) {
    if (!Array.isArray(posting)) throw new Error(`${label} phrase posting is not an array: ${normalized}`);
    if (posting.length === 0) throw new Error(`${label} phrase entry ${normalized} has no owning path`);
    for (const id of posting) {
      if (typeof id !== 'string' || !Object.hasOwn(pathTable, id)) {
        throw new Error(`${label} phrase entry ${normalized} references path id ${String(id)} outside the table`);
      }
    }
  }
  return {
    paths: /** @type {Record<string, string>} */ (pathTable),
    phrases: /** @type {Record<string, string[]>} */ (phrases),
  };
}
