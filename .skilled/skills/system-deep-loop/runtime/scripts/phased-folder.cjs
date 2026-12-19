#!/usr/bin/env node

// ───────────────────────────────────────────────────────────────────
// MODULE: Phased Folder Resolver
// ───────────────────────────────────────────────────────────────────
//
// A deep-loop run must live in a child phase of a phase parent, so the
// research, review or loop it produces has a parent to hang its
// implementation phases on. With the spec gate in command-only mode the deep
// command is the only thing that places a run, so the rule lives here, once,
// for all three commands: setup resolves the operator's answer to a run child,
// the workflow guard re-checks the bound folder, and completion appends the
// follow-up phases the conclusion calls for.
//
// A plain packet is refused rather than converted, because a standard packet
// may not gain phase children unless it qualifies as a phase or series parent.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

'use strict';

const { existsSync, readdirSync, statSync } = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const EXIT_OK = 0;
const EXIT_APPLY_FAILED = 1;
const EXIT_REFUSED = 2;
const EXIT_USAGE = 64;

const MODES = Object.freeze(['research', 'review', 'loop']);
const MAX_FOLLOWUPS = 4;
const MAX_SLUG_WORDS = 4;
const MAX_SLUG_LENGTH = 40;
const FOLLOWUP_LEVELS = Object.freeze(['1', '2', '3']);

// Mirrors the phase-parent detection rule in phase-definitions.md §3 as the
// spec-kit runtime applies it with generator hardening on (its default): any
// leaf-segment child counts. With hardening explicitly off the strict slug
// shape applies. The parity test holds this copy to is-phase-parent.js.
const STRICT_CHILD_REGEX = /^[0-9]{3}-[a-z0-9][a-z0-9-]*$/;
const DERIVED_CHILD_REGEX = /^[0-9]{3}(?:[-_].+)?$/;
const NUMBERED_REGEX = /^([0-9]{3})[-_]/;
const HARDENING_ENV = 'SPECKIT_GENERATOR_HARDENING';
const FALSY_OPT_OUT = new Set(['0', 'false', 'off', 'no', 'disabled']);

const ARCHIVE_DIR = 'z_archive';
const CREATE_SCRIPT = path.join('.skilled', 'skills', 'system-spec-kit', 'runtime', 'cli', 'spec', 'create.sh');

// The files a run of each mode leaves in its folder. Any of them means the
// folder already owns a run, which resumes or extends in place.
const RUN_STATE = Object.freeze({
  research: { dir: 'research', config: 'deep-research-config.json' },
  review: { dir: 'review', config: 'deep-review-config.json' },
  loop: { files: ['loop.md', 'loop-state.jsonl'] },
});

const USAGE = [
  'Usage:',
  '  phased-folder.cjs resolve --mode research|review|loop --candidate <path> [--topic <text>] [--resume] [--apply] [--repo-root <dir>]',
  `  phased-folder.cjs followups --parent <phase parent> --phase "<name>::<description>" (1-${MAX_FOLLOWUPS} times) [--level 1|2|3] [--apply] [--repo-root <dir>]`,
].join('\n');

// ───────────────────────────────────────────────────────────────────
// 3. HELPERS
// ───────────────────────────────────────────────────────────────────

class UsageError extends Error {}

function isDirectory(target) {
  try {
    return statSync(target).isDirectory();
  } catch {
    return false;
  }
}

function listDirs(target) {
  try {
    return readdirSync(target, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
  } catch {
    return [];
  }
}

function hardeningEnabled(env) {
  const value = env[HARDENING_ENV]?.trim().toLowerCase();
  if (value === undefined || value === '') return true;
  return !FALSY_OPT_OUT.has(value);
}

/**
 * True when a folder has a direct numbered child that carries spec metadata.
 *
 * @param {string} absDir - Folder to classify
 * @param {NodeJS.ProcessEnv} [env] - Environment read for the hardening switch
 * @returns {boolean} Whether the folder has phase children
 */
function hasPhaseChildren(absDir, env = process.env) {
  const childRegex = hardeningEnabled(env) ? DERIVED_CHILD_REGEX : STRICT_CHILD_REGEX;
  return listDirs(absDir).some((name) => childRegex.test(name)
    && (existsSync(path.join(absDir, name, 'spec.md'))
      || existsSync(path.join(absDir, name, 'description.json'))));
}

/**
 * A phase parent is a packet, so it carries its own spec.md beside its phase
 * children. A track root has children too but no spec.md of its own.
 *
 * @param {string} absDir - Folder to classify
 * @param {NodeJS.ProcessEnv} [env] - Environment read for the hardening switch
 * @returns {boolean} Whether the folder is a phase parent packet
 */
function isPhaseParentPacket(absDir, env = process.env) {
  return existsSync(path.join(absDir, 'spec.md')) && hasPhaseChildren(absDir, env);
}

function hasRunState(absDir, mode) {
  const state = RUN_STATE[mode];
  if (state.files) return state.files.some((file) => existsSync(path.join(absDir, file)));
  const stateDir = path.join(absDir, state.dir);
  if (existsSync(path.join(stateDir, state.config))) return true;
  // A run that moved to a numbered sub-packet keeps its config one level down.
  return listDirs(stateDir).some((name) => existsSync(path.join(stateDir, name, state.config)));
}

function isRunChildName(name, mode) {
  return new RegExp(`^[0-9]{3}-${mode}(?:-|$)`).test(name);
}

/**
 * Turn free text into a kebab slug of at most four words.
 *
 * @param {string} text - Topic or phase name
 * @returns {string} Slug, or an empty string when nothing usable remains
 */
function slugify(text) {
  const words = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_SLUG_WORDS);
  return words.join('-').slice(0, MAX_SLUG_LENGTH).replace(/-+$/, '');
}

function runChildName(mode, topic) {
  let slug = slugify(topic);
  if (slug === mode || slug.startsWith(`${mode}-`)) slug = slug.slice(mode.length).replace(/^-/, '');
  return slug ? `${mode}-${slug}` : mode;
}

/**
 * The next free three-digit number in a folder, counting archived children so
 * a new phase never reuses an archived phase's number.
 *
 * @param {string} absDir - Parent folder
 * @returns {string} Zero-padded number
 */
function nextNumber(absDir) {
  const numbers = [...listDirs(absDir), ...listDirs(path.join(absDir, ARCHIVE_DIR))]
    .map((name) => NUMBERED_REGEX.exec(name))
    .filter(Boolean)
    .map((match) => Number(match[1]));
  const next = numbers.length ? Math.max(...numbers) + 1 : 1;
  if (next > 999) throw new UsageError(`no free phase number left in ${absDir}`);
  return String(next).padStart(3, '0');
}

function resolveRepoRoot(explicitRoot) {
  if (explicitRoot) return path.resolve(explicitRoot);
  const git = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' });
  if (git.status === 0 && git.stdout.trim()) return git.stdout.trim();
  return process.cwd();
}

function toRelative(repoRoot, absPath) {
  return path.relative(repoRoot, absPath).split(path.sep).join('/');
}

/**
 * Resolve a candidate to an absolute path inside the repository's specs root,
 * or explain why it is not one.
 *
 * @param {string} repoRoot - Repository root
 * @param {string} candidate - Path as the operator gave it
 * @returns {{ abs: string } | { error: string }} Absolute path or the refusal reason
 */
function locateCandidate(repoRoot, candidate) {
  const specsRoots = [path.join(repoRoot, 'specs'), path.join(repoRoot, '.opencode', 'specs')];
  const abs = path.resolve(repoRoot, candidate.replace(/\/+$/, ''));
  const inside = specsRoots.some((root) => {
    const rel = path.relative(root, abs);
    return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel);
  });
  if (!inside) {
    return { error: `${candidate} is not a folder under specs/ or .opencode/specs/; name a track, a phase parent or a phase child there` };
  }
  return { abs };
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/**
 * Decide where a deep-loop run lives. Reads only; never writes.
 *
 * @param {Object} options - Resolution inputs
 * @param {string} options.mode - research, review or loop
 * @param {string} [options.candidate] - Folder the operator named
 * @param {string} [options.topic] - Run topic, used for new folder names
 * @param {boolean} [options.resume] - The run resumes or extends recorded state
 * @param {string} options.repoRoot - Repository root
 * @param {NodeJS.ProcessEnv} [options.env] - Environment for the hardening switch
 * @returns {Object} Decision record
 */
function decide({ mode, candidate, topic, resume = false, repoRoot, env = process.env }) {
  if (!MODES.includes(mode)) throw new UsageError(`--mode must be one of ${MODES.join(', ')}`);
  const base = { mode, candidate: candidate || null, runFolder: null, parentFolder: null, legacy: false };
  const refuse = (reason) => ({ ...base, decision: 'refuse', reason });

  if (!candidate) {
    return { ...base, decision: 'needs-folder', reason: 'no spec folder named; pass --spec-folder or answer the folder question' };
  }
  const located = locateCandidate(repoRoot, candidate);
  if (located.error) return refuse(located.error);
  const abs = located.abs;
  const childName = runChildName(mode, topic);

  if (!existsSync(abs)) {
    const parent = path.dirname(abs);
    const name = path.basename(abs);
    if (!isDirectory(parent) || existsSync(path.join(parent, 'spec.md'))) {
      return refuse(`${candidate} does not exist and its parent is not a track; name an existing track, phase parent or phase child`);
    }
    if (!STRICT_CHILD_REGEX.test(name)) {
      return refuse(`${name} is not a packet name; a new phase parent needs the NNN-short-name shape`);
    }
    return {
      ...base,
      decision: 'create-parent',
      parentFolder: toRelative(repoRoot, abs),
      runFolder: toRelative(repoRoot, path.join(abs, `001-${childName}`)),
      reason: 'new phase parent at the named path, with the run as its first child',
    };
  }

  if (!isDirectory(abs)) return refuse(`${candidate} is a file, not a spec folder`);

  // A phase parent may carry a run from before runs moved into children. That
  // run resumes only on an explicit resume; any other run there gets a child.
  const isParent = isPhaseParentPacket(abs, env);
  if (hasRunState(abs, mode) && (!isParent || resume)) {
    const parentIsPhase = !isParent && isPhaseParentPacket(path.dirname(abs), env);
    return {
      ...base,
      decision: 'use',
      runFolder: toRelative(repoRoot, abs),
      parentFolder: parentIsPhase ? toRelative(repoRoot, path.dirname(abs)) : null,
      legacy: !parentIsPhase,
      reason: parentIsPhase
        ? `folder already holds a ${mode} run; it resumes or extends in place`
        : `folder already holds a ${mode} run outside a run child; it resumes or extends in place, and a new run goes in a child phase`,
    };
  }

  if (!existsSync(path.join(abs, 'spec.md'))) {
    const parentName = `${nextNumber(abs)}-${slugify(topic) || `${mode}-run`}`;
    const parentAbs = path.join(abs, parentName);
    return {
      ...base,
      decision: 'create-parent',
      parentFolder: toRelative(repoRoot, parentAbs),
      runFolder: toRelative(repoRoot, path.join(parentAbs, `001-${childName}`)),
      reason: 'track root; a new phase parent is created in it with the run as its first child',
    };
  }

  if (isParent) {
    return {
      ...base,
      decision: 'create-child',
      parentFolder: toRelative(repoRoot, abs),
      runFolder: toRelative(repoRoot, path.join(abs, `${nextNumber(abs)}-${childName}`)),
      reason: 'phase parent; the run becomes its next child',
    };
  }

  const parentAbs = path.dirname(abs);
  if (isPhaseParentPacket(parentAbs, env)) {
    if (isRunChildName(path.basename(abs), mode)) {
      return {
        ...base,
        decision: 'use',
        runFolder: toRelative(repoRoot, abs),
        parentFolder: toRelative(repoRoot, parentAbs),
        reason: `phase child named for a ${mode} run; the run writes here`,
      };
    }
    return {
      ...base,
      decision: 'create-sibling',
      parentFolder: toRelative(repoRoot, parentAbs),
      runFolder: toRelative(repoRoot, path.join(parentAbs, `${nextNumber(parentAbs)}-${childName}`)),
      reason: 'phase child of another kind; the run becomes the next child of the same parent',
    };
  }

  return refuse(`${candidate} is a plain packet, not a phase parent, and a standard packet may not gain phase children; name its track (${toRelative(repoRoot, parentAbs)}) for a new phase parent, or name an existing phase parent`);
}

function runCreate(repoRoot, args) {
  const script = path.join(repoRoot, CREATE_SCRIPT);
  const fallback = path.resolve(__dirname, '..', '..', '..', 'system-spec-kit', 'runtime', 'cli', 'spec', 'create.sh');
  const createScript = existsSync(script) ? script : fallback;
  const result = spawnSync('bash', [createScript, ...args, '--json'], { cwd: repoRoot, encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`create.sh exited ${result.status}: ${(result.stderr || '').trim().split('\n').slice(-3).join(' | ')}`);
  }
  const jsonLine = (result.stdout || '').split('\n').find((line) => line.trim().startsWith('{'));
  if (!jsonLine) throw new Error('create.sh printed no JSON result');
  return JSON.parse(jsonLine);
}

function assertCreated(created, expectedName) {
  const folder = created.CHILDREN?.[0]?.FOLDER;
  if (folder !== expectedName) {
    throw new Error(`create.sh made ${folder || 'no child'} where ${expectedName} was decided`);
  }
}

/**
 * Create the folder a decision names. Only create-* decisions write.
 *
 * @param {Object} decision - Result of decide()
 * @param {string} repoRoot - Repository root
 * @param {string} [topic] - Description passed to create.sh
 * @returns {string[]} Repo-relative folders created
 */
function applyDecision(decision, repoRoot, topic) {
  if (!decision.decision.startsWith('create-')) return [];
  const childName = path.basename(decision.runFolder);
  const phaseName = childName.replace(NUMBERED_REGEX, '');
  const description = topic || `Deep ${decision.mode} run`;
  if (decision.decision === 'create-parent') {
    const created = runCreate(repoRoot, ['--phase', '--path', decision.parentFolder, '--phases', '1',
      '--phase-names', phaseName, '--level', '1', description]);
    assertCreated(created, childName);
    return [decision.parentFolder, decision.runFolder];
  }
  const created = runCreate(repoRoot, ['--phase', '--parent', decision.parentFolder, '--phases', '1',
    '--phase-names', phaseName, '--level', '1', description]);
  assertCreated(created, childName);
  return [decision.runFolder];
}

/**
 * Plan, and under apply create, the follow-up phases a run's conclusion calls for.
 *
 * @param {Object} options - Follow-up inputs
 * @param {string} options.parent - Phase parent the run belongs to
 * @param {string[]} options.phases - "name::description" entries, one per phase
 * @param {string} [options.level] - Documentation level for each new phase
 * @param {boolean} [options.apply] - Create the folders when true
 * @param {string} options.repoRoot - Repository root
 * @param {NodeJS.ProcessEnv} [options.env] - Environment for the hardening switch
 * @returns {Object} Planned or created phases
 */
function followups({ parent, phases, level = '1', apply = false, repoRoot, env = process.env }) {
  if (!parent) throw new UsageError('--parent is required');
  if (!phases.length) throw new UsageError('name at least one --phase; record "no follow-up phase" instead when the conclusion needs none');
  if (phases.length > MAX_FOLLOWUPS) throw new UsageError(`at most ${MAX_FOLLOWUPS} follow-up phases per call`);
  if (!FOLLOWUP_LEVELS.includes(String(level))) throw new UsageError(`--level must be one of ${FOLLOWUP_LEVELS.join(', ')}`);

  const located = locateCandidate(repoRoot, parent);
  if (located.error) throw new UsageError(located.error);
  if (!isPhaseParentPacket(located.abs, env)) throw new UsageError(`${parent} is not a phase parent`);

  const parsed = phases.map((entry) => {
    const [rawName, ...rest] = String(entry).split('::');
    const name = slugify(rawName);
    const description = rest.join('::').trim();
    if (!name || !description) throw new UsageError(`--phase "${entry}" needs "<name>::<description>"`);
    return { name, description };
  });

  const start = Number(nextNumber(located.abs));
  const planned = parsed.map((phase, index) => ({
    ...phase,
    folder: toRelative(repoRoot, path.join(located.abs, `${String(start + index).padStart(3, '0')}-${phase.name}`)),
  }));

  if (apply) {
    for (const phase of planned) {
      const created = runCreate(repoRoot, ['--phase', '--parent', toRelative(repoRoot, located.abs), '--phases', '1',
        '--phase-names', phase.name, '--level', String(level), phase.description]);
      assertCreated(created, path.basename(phase.folder));
    }
  }

  const hasGoal = existsSync(path.join(located.abs, 'goal.md'));
  return {
    parentFolder: toRelative(repoRoot, located.abs),
    applied: apply,
    phases: planned,
    goalPhaseAdd: hasGoal ? `/create:goal ${toRelative(repoRoot, located.abs)} phase-add` : null,
  };
}

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const options = { command, phases: [], apply: false };
  for (let index = 0; index < rest.length; index += 1) {
    const flag = rest[index];
    if (flag === '--apply' || flag === '--resume') {
      options[flag.slice(2)] = true;
      continue;
    }
    const keys = {
      '--mode': 'mode', '--candidate': 'candidate', '--topic': 'topic', '--repo-root': 'repoRoot',
      '--parent': 'parent', '--level': 'level', '--phase': 'phase',
    };
    const key = keys[flag];
    if (!key) throw new UsageError(`unknown flag ${flag}`);
    const value = rest[index + 1];
    if (value === undefined || (value.startsWith('--') && value !== '')) throw new UsageError(`${flag} requires a value`);
    index += 1;
    if (key === 'phase') options.phases.push(value);
    else options[key] = value;
  }
  return options;
}

function main(argv) {
  let options;
  try {
    options = parseArgs(argv);
    const repoRoot = resolveRepoRoot(options.repoRoot);
    if (options.command === 'resolve') {
      const decision = decide({ mode: options.mode, candidate: options.candidate, topic: options.topic,
        resume: options.resume === true, repoRoot });
      const refused = decision.decision === 'refuse' || decision.decision === 'needs-folder';
      const created = options.apply && !refused ? applyDecision(decision, repoRoot, options.topic) : [];
      process.stdout.write(`${JSON.stringify({ ...decision, applied: created.length > 0, created })}\n`);
      return refused ? EXIT_REFUSED : EXIT_OK;
    }
    if (options.command === 'followups') {
      const result = followups({ parent: options.parent, phases: options.phases, level: options.level,
        apply: options.apply, repoRoot });
      process.stdout.write(`${JSON.stringify(result)}\n`);
      return EXIT_OK;
    }
    throw new UsageError(`unknown command ${options.command || '(none)'}`);
  } catch (error) {
    if (error instanceof UsageError) {
      process.stderr.write(`phased-folder: ${error.message}\n${USAGE}\n`);
      return EXIT_USAGE;
    }
    process.stderr.write(`phased-folder: ${error.message}\n`);
    return EXIT_APPLY_FAILED;
  }
}

// ───────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ───────────────────────────────────────────────────────────────────

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = {
  decide,
  applyDecision,
  followups,
  hasPhaseChildren,
  isPhaseParentPacket,
  runChildName,
  slugify,
  nextNumber,
  main,
};
