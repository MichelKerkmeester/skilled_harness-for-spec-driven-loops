// ───────────────────────────────────────────────────────────────────
// MODULE: Engine File Closure
// ───────────────────────────────────────────────────────────────────
//
// The bots backend loads engine files through the doors in the engine
// folder and through the entry scripts that start it. This script walks
// those entry points and prints every engine file the walk reaches, so
// a packaging step can copy exactly that set. The walk follows static
// imports and re-exports, type-only imports, dynamic imports with a
// literal path, require calls with a literal path and paths an engine
// file builds at run time from its own folder. A relative path the
// walk cannot resolve stops the script with the file and the path
// named, because a silent miss would copy an incomplete engine.

import { globSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = resolve(SCRIPT_DIR, '..', '..', '..', '..', '..');
const BOTS_BACKEND = '.skilled/skills/system-skilled-bots/backend';
const ENGINE_ROOT = '.skilled/skills/system-deep-loop';
const CODE_EXTENSIONS = ['ts', 'mts', 'cts', 'js', 'mjs', 'cjs'];
const TRY_EXTENSIONS = ['.ts', '.mts', '.cts', '.js', '.mjs', '.cjs', '.json'];

/** The repository relative posix path of one absolute path. */
function toPosix(root, file) {
  return relative(root, file).split('\\').join('/');
}

/** True when the path is an existing file. */
function isFile(file) {
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

/** True when the path is an existing folder. */
function isDirectory(file) {
  try {
    return statSync(file).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Remove comments while keeping the code around them. A comment never
 * loads a module, so a path named only in a comment must not enter the
 * closure. String literals stay intact because the paths live in them.
 */
function stripComments(code) {
  const withoutBlocks = code.replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ' '));
  return withoutBlocks.replace(/(^|[\s;])\/\/[^\n]*/gm, '$1');
}

/** Every quoted literal of the segment list in one match group. */
function quotedSegments(text) {
  return [...text.matchAll(/(['"])([^'"]+)\1/g)].map((match) => match[2]);
}

/**
 * The paths one file names. Each entry is a specifier to resolve from
 * the file folder, an absolute built path from the file folder, or a
 * URL path built from the file URL.
 */
function pathsIn(code) {
  const found = [];
  const addSpecifiers = (pattern) => {
    for (const match of code.matchAll(pattern)) found.push({ kind: 'specifier', path: match[2] });
  };
  addSpecifiers(/\bfrom\s*(['"])([^'"]+)\1/g);
  addSpecifiers(/\bimport\s*(['"])([^'"]+)\1/g);
  addSpecifiers(/\bimport\s*\(\s*(['"])([^'"]+)\1\s*[,)]/g);
  addSpecifiers(/\b[\w$]*require[\w$]*\s*(?:\.\s*resolve\s*)?\(\s*(['"])([^'"]+)\1\s*[,)]/gi);
  addSpecifiers(/\bcreateRequire\s*\([^)]*\)\s*\(\s*(['"])([^'"]+)\1\s*[,)]/g);
  for (const match of code.matchAll(/\bnew\s+URL\s*\(\s*(['"])([^'"]+)\1\s*,\s*import\.meta\.url\s*\)/g)) {
    found.push({ kind: 'url', path: match[2] });
  }
  const segmentList = String.raw`((?:\s*,\s*(?:'[^']*'|"[^"]*"))+)`;
  const joinPattern = new RegExp(String.raw`(?:join|resolve)\s*\(\s*(?:__dirname|import\.meta\.dirname)${segmentList}\s*\)`, 'g');
  for (const match of code.matchAll(joinPattern)) {
    found.push({ kind: 'built', path: join(...quotedSegments(match[1])) });
  }
  const dirnamePattern = new RegExp(
    String.raw`(?:join|resolve)\s*\(\s*dirname\s*\(\s*fileURLToPath\s*\(\s*import\.meta\.url\s*\)\s*\)${segmentList}\s*\)`,
    'g',
  );
  for (const match of code.matchAll(dirnamePattern)) {
    found.push({ kind: 'built', path: join(...quotedSegments(match[1])) });
  }
  return found;
}

/** The file one candidate path names, with the js to ts spelling and index files tried. */
function resolveCandidate(candidate) {
  if (isFile(candidate)) return candidate;
  for (const extension of TRY_EXTENSIONS) {
    if (isFile(candidate + extension)) return candidate + extension;
  }
  const stem = candidate.replace(/\.(js|mjs|cjs)$/, '');
  if (stem !== candidate) {
    for (const extension of ['.ts', '.mts', '.d.ts']) {
      if (isFile(stem + extension)) return stem + extension;
    }
  }
  if (isDirectory(candidate)) {
    for (const extension of TRY_EXTENSIONS) {
      const index = join(candidate, `index${extension}`);
      if (isFile(index)) return index;
    }
    const indexStem = join(candidate, 'index');
    for (const extension of ['.ts', '.mts', '.d.ts']) {
      if (isFile(indexStem + extension)) return indexStem + extension;
    }
  }
  return null;
}

/** Resolve one named path from one file, or throw with both names in the message. */
function resolveNamed(root, fromFile, named) {
  const fromRel = toPosix(root, fromFile);
  if (named.kind === 'built') {
    const candidate = resolve(dirname(fromFile), named.path);
    const resolved = resolveCandidate(candidate);
    if (resolved !== null) return resolved;
    // A built path may name a folder or an optional file that a host
    // creates at run time. Only a file that exists enters the closure.
    return null;
  }
  if (named.kind === 'url') {
    let candidate;
    try {
      candidate = fileURLToPath(new URL(named.path, pathToFileURL(fromFile).href));
    } catch {
      throw new Error(`cannot resolve URL path '${named.path}' from ${fromRel}. Fix the path in that file.`);
    }
    const resolved = resolveCandidate(candidate);
    if (resolved !== null) return resolved;
    if (isDirectory(candidate)) return null;
    throw new Error(`cannot resolve URL path '${named.path}' from ${fromRel}. Add the file or fix the path in that file.`);
  }
  const specifier = named.path;
  if (!specifier.startsWith('.') && !specifier.startsWith('/')) return 'skip';
  const candidate = specifier.startsWith('/') ? specifier : resolve(dirname(fromFile), specifier);
  const resolved = resolveCandidate(candidate);
  if (resolved === null) {
    throw new Error(`cannot resolve '${specifier}' imported from ${fromRel}. Add the file or fix the specifier in that file.`);
  }
  return resolved;
}

/** The entry files of the walk, as repository relative paths. */
function entryPaths(root, withFactory) {
  const patterns = [
    '.skilled/skills/system-skilled-bots/scripts/*.cjs',
    '.skilled/bin/bots.cjs',
  ];
  const folders = ['lib', 'state-service', 'scripts', 'engine'];
  if (withFactory) folders.push('factory');
  for (const folder of folders) {
    for (const extension of CODE_EXTENSIONS) {
      patterns.push(`${BOTS_BACKEND}/${folder}/**/*.${extension}`);
    }
  }
  const entries = new Set();
  for (const pattern of patterns) {
    for (const found of globSync(pattern, { cwd: root })) {
      if (!found.endsWith('.d.ts')) entries.add(found.split('\\').join('/'));
    }
  }
  return [...entries].sort();
}

/**
 * Every engine file the bots load, as sorted repository relative paths.
 * The walk starts at the bots entry points and follows each named path
 * into the files it reaches. Only files inside the engine skill are
 * listed. The package files and the type settings of the engine are
 * listed as well, because the install and the type check read them.
 *
 * @param {{ withFactory?: boolean, root?: string }} [options] root is the unpacked repository to walk.
 * @returns {string[]}
 */
export function collectEngineFiles(options = {}) {
  const root = resolve(options.root ?? DEFAULT_ROOT);
  const withFactory = options.withFactory === true;
  const visited = new Set();
  const queue = [];
  for (const entry of entryPaths(root, withFactory)) {
    const absolute = resolve(root, entry);
    if (!isFile(absolute)) {
      throw new Error(`entry point is missing: ${entry}. Run this script from a complete checkout.`);
    }
    if (!visited.has(absolute)) {
      visited.add(absolute);
      queue.push(absolute);
    }
  }
  for (let index = 0; index < queue.length; index += 1) {
    const file = queue[index];
    if (file.endsWith('.json')) continue;
    const code = stripComments(readFileSync(file, 'utf8'));
    for (const named of pathsIn(code)) {
      const resolved = resolveNamed(root, file, named);
      if (resolved === null || resolved === 'skip') continue;
      if (!visited.has(resolved)) {
        visited.add(resolved);
        queue.push(resolved);
      }
    }
  }
  const listed = new Set();
  for (const file of visited) {
    const rel = toPosix(root, file);
    if (rel.startsWith(`${ENGINE_ROOT}/`)) listed.add(rel);
  }
  // A declaration file describes a package without types of its own. Nothing imports it by name, and
  // the type check of the files beside it fails without it.
  for (const folder of new Set([...listed].map((file) => dirname(file)))) {
    for (const found of globSync(`${folder}/*.d.ts`, { cwd: root })) listed.add(found.split('\\').join('/'));
  }
  listed.add(`${ENGINE_ROOT}/runtime/package.json`);
  listed.add(`${ENGINE_ROOT}/runtime/package-lock.json`);
  listed.add(`${ENGINE_ROOT}/runtime/tsconfig.json`);
  return [...listed].sort();
}

const invoked = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  const args = process.argv.slice(2);
  const unknown = args.find((arg) => arg !== '--with-factory');
  if (unknown !== undefined) {
    console.error(`engine-files: unknown argument ${unknown}. Use --with-factory or no argument.`);
    process.exitCode = 1;
  } else {
    try {
      for (const file of collectEngineFiles({ withFactory: args.includes('--with-factory') })) {
        console.log(file);
      }
    } catch (error) {
      console.error(`engine-files: ${error instanceof Error ? error.message : String(error)}`);
      process.exitCode = 1;
    }
  }
}
