// ───────────────────────────────────────────────────────────────────
// MODULE: Heavy Run Required Rule
// ───────────────────────────────────────────────────────────────────
// Check that a shell command starts test suites and builds through the machine-wide lock.
//
// Several sessions share one machine. Each full suite or build uses most cores by itself, so two
// at once slow every session down and make time-limited tests fail on good code. The lock in
// `bin/heavy-run` admits one at a time, but only for commands that go through it.
//
// The rule reads command text and runs nothing. A script file that starts a suite stays out of its
// reach. The switch lives with the caller, because a project without the lock's habit should not
// be refused its own test command.
// ───────────────────────────────────────────────────────────────────

import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MAX_SHELL_NESTING,
  parseCommands,
  programName,
  readCommand,
  SCRIPT_SHELLS,
  withoutHeredocBodies,
} from './process-kill-pattern.mjs';

// ─────────────────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

/** Stands in for a skill name in a verdict, since this rule belongs to no skill. */
export const HEAVY_RUN_GUARD = 'heavy-run-guard';
export const HEAVY_RUN_RULE_ID = 'heavy-run-required';

const HEAVY_RUN_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../bin/heavy-run');

const PACKAGE_MANAGERS = new Set(['npm', 'pnpm', 'yarn', 'bun']);
const PACKAGE_RUNNERS = new Set(['npx', 'pnpx', 'bunx']);
const EXEC_WORDS = new Set(['exec', 'x', 'dlx']);
const RUN_WORDS = new Set(['run', 'run-script']);
// Options of the package managers and runners that take the following word as their value.
const PACKAGE_VALUE_OPTIONS = new Set([
  '--prefix', '-C', '--dir', '--cwd', '-w', '--workspace', '--filter', '-F', '-p', '--package', '--loglevel',
]);
const CARGO_HEAVY = new Set(['build', 'b', 'test', 't', 'clippy', 'bench', 'nextest']);
const SWIFT_HEAVY = new Set(['build', 'test']);
// These print information and start no suite or build.
const INFO_OPTIONS = new Set(['--help', '-h', '--version', '-V']);
const VITEST_INFO_COMMANDS = new Set(['list', 'init']);
const XCODE_INFO_OPTIONS = new Set([
  '-version', '-list', '-showsdks', '-showBuildSettings', '-showdestinations', '-showTestPlans', '-help', '-usage',
]);
const TEST_FILE = /\.(?:test|spec|vitest)\.[cm]?[jt]sx?(?::\d+)?$/;
const GLOB = /[*?{[]/;
const MAX_NAMED_TEST_FILES = 5;

// ─────────────────────────────────────────────────────────────────────────────
// 2. PROGRAM CHECKS
// ─────────────────────────────────────────────────────────────────────────────

/** True when the arguments name a few test files, which is a targeted check and no suite. */
function namesFewTestFiles(args) {
  const files = args.filter((word) => !word.startsWith('-') && TEST_FILE.test(word));
  return files.length > 0 && files.length <= MAX_NAMED_TEST_FILES && !files.some((word) => GLOB.test(word));
}

/** The arguments from the first operand on, past options and their values. */
function fromFirstOperand(args) {
  let index = 0;
  while (index < args.length && args[index].startsWith('-')) {
    index += PACKAGE_VALUE_OPTIONS.has(args[index]) ? 2 : 1;
  }
  return args.slice(index);
}

function packageManagerTarget(program, args) {
  const [action, ...rest] = fromFirstOperand(args);
  if (!action) return null;
  if (EXEC_WORDS.has(action)) return runnerTarget(rest);
  const [script, ...scriptArgs] = RUN_WORDS.has(action) ? fromFirstOperand(rest) : [action, ...rest];
  if (!script) return null;
  if (program === 'npm' && action === 't') return namesFewTestFiles(rest) ? null : 'npm t';
  if (/^test(?:$|[:.-])/.test(script)) return namesFewTestFiles(scriptArgs) ? null : `${program} ${script}`;
  if (/^build(?:$|[:.-])/.test(script) && (RUN_WORDS.has(action) || program !== 'npm')) return `${program} ${script}`;
  // `yarn vitest` and `pnpm vitest` run the installed program without an exec word.
  return RUN_WORDS.has(action) || program === 'npm' ? null : programTarget(script, scriptArgs);
}

function runnerTarget(args) {
  const [program, ...rest] = fromFirstOperand(args);
  return program ? programTarget(program.replace(/@[^/@]*$/, ''), rest) : null;
}

function vitestTarget(args) {
  if (args.some((word) => INFO_OPTIONS.has(word) || word === '-v') || VITEST_INFO_COMMANDS.has(args[0])) return null;
  return namesFewTestFiles(args) ? null : 'vitest without a few named test files';
}

/** What a program would run without the lock, or null. */
function programTarget(word, args) {
  const program = programName(word);
  if (PACKAGE_MANAGERS.has(program)) return packageManagerTarget(program, args);
  if (PACKAGE_RUNNERS.has(program)) return runnerTarget(args);
  if (program === 'vitest' || program === 'vitest.mjs') return vitestTarget(args);
  if (program === 'node') {
    const script = args.findIndex((arg) => !arg.startsWith('-'));
    return script >= 0 && programName(args[script]) === 'vitest.mjs' ? vitestTarget(args.slice(script + 1)) : null;
  }
  if (program === 'xcrun') return runnerTarget(args);
  if (args.some((arg) => INFO_OPTIONS.has(arg))) return null;
  if (program === 'cargo') {
    const action = args.find((arg) => !/^[-+]/.test(arg));
    return CARGO_HEAVY.has(action) ? `cargo ${action}` : null;
  }
  if (program === 'swift') return SWIFT_HEAVY.has(args[0]) ? `swift ${args[0]}` : null;
  if (program === 'xcodebuild') return args.some((arg) => XCODE_INFO_OPTIONS.has(arg)) ? null : 'xcodebuild';
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. EVALUATION
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The suite or build a shell command would start without the lock, or null. The arguments of
 * `heavy-run` are never judged, since the lock runs them.
 * @param {string} command
 * @param {number} [depth] - Nesting level of a substitution or `-c` script. Callers pass 0.
 * @returns {string|null}
 */
export function heavyRunTarget(command, depth = 0) {
  if (typeof command !== 'string' || !command || depth > MAX_SHELL_NESTING) return null;
  for (const parsed of parseCommands(withoutHeredocBodies(command))) {
    for (const body of parsed.words.flatMap((word) => word.bodies)) {
      const hit = heavyRunTarget(body, depth + 1);
      if (hit) return hit;
    }
    const { program, args } = readCommand(parsed);
    let hit = null;
    if (program === 'eval') {
      hit = heavyRunTarget(args.join(' '), depth + 1);
    } else if (SCRIPT_SHELLS.has(program)) {
      const flag = args.findIndex((word) => /^-[A-Za-z]*c$/.test(word));
      if (flag >= 0) hit = heavyRunTarget(args[flag + 1], depth + 1);
    } else {
      hit = programTarget(program, args);
    }
    if (hit) return hit;
  }
  return null;
}

/**
 * The refusal text for one target `heavyRunTarget` gave.
 * @param {string} target
 * @returns {string}
 */
export function heavyRunMessage(target) {
  return `${target} starts a full suite or build outside the machine-wide lock. `
    + `Finish the implementation first, then run it once as: ${HEAVY_RUN_PATH} run -- <command>. `
    + 'It waits for its turn, so use a background call when your shell tool has a short time limit. '
    + `Vitest on 1 to ${MAX_NAMED_TEST_FILES} named test files needs no lock.`;
}
