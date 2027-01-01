#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Documentation Drift Checker
// ───────────────────────────────────────────────────────────────────
'use strict';

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const SKILL_ROOT = path.resolve(__dirname, '..', '..');
const REPO_ROOT = path.resolve(SKILL_ROOT, '..', '..', '..');
const REGISTRY_PATH = path.join(SKILL_ROOT, 'mode-registry.json');
const HUB_README = path.join(SKILL_ROOT, 'README.md');
const REPORT_ROOT = path.join(SKILL_ROOT, 'manual-testing-playbook', 'z_benchmark', 'reports');
const REPORT_INDEX = path.join(REPORT_ROOT, 'README.md');
const LINK_DOCS = [
  HUB_README,
  path.join(SKILL_ROOT, 'deep-research', 'README.md'),
  path.join(SKILL_ROOT, 'runtime', 'README.md'),
  path.join(SKILL_ROOT, 'runtime', 'scripts', 'README.md'),
  path.join(SKILL_ROOT, 'deep-review', 'SKILL.md'),
  REPORT_INDEX,
];
const FACTS_EXECUTOR_CONFIG = '.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts';
const FACTS_MODE_REGISTRY = '.skilled/skills/system-deep-loop/mode-registry.json';
const FACTS_SKILL_ROOT = '.skilled/skills/system-deep-loop';
const FACTS_COMMAND_ROOT = '.skilled/commands/deep';
const FACTS_SKILLS_ROOT = '.skilled/skills';
// Sample paths in JSON and command examples describe a reviewed project, not this repository.
const FACTS_EXAMPLE_PREFIXES = ['src/', 'path/to/', '__tests__/'];
const FACTS_ASSETS_ROOT = '.skilled/commands/deep/assets';
const FACTS_GATE_STATUS_MAP = '.skilled/skills/system-deep-loop/runtime/scripts/doc-gate-status.json';
const FACTS_CONVERGENCE_SCRIPT = '.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs';
const FACTS_SKIP_SEGMENTS = new Set(['changelog', 'z_benchmark', 'behavior-benchmark', 'tests', 'node_modules']);
const FACTS_FIXED_DOCS = [
  '.skilled/commands/deep/research.md',
  '.skilled/commands/deep/review.md',
  '.skilled/commands/deep/assets/deep-research-presentation.txt',
  '.skilled/commands/deep/assets/deep-review-presentation.txt',
];
const FACTS_WALKED_DOC_ROOTS = ['deep-research', 'deep-review', 'runtime'];
const FACTS_HUB_DOCS = ['SKILL.md', 'README.md', 'ARCHITECTURE.md'];
const FACTS_BASENAME_ROOTS = [
  // The marker above a generated scenario table names the tool that writes it.
  `${FACTS_SKILLS_ROOT}/sk-doc/sk-create-manual-testing-playbook/scripts`,
  '.skilled/skills/system-deep-loop',
  '.skilled/commands',
  '.skilled/skills/system-spec-kit',
];
const FACTS_WIRING_LIB_ROOT = '.skilled/skills/system-deep-loop/runtime/lib';
const FACTS_WIRING_ENTRY_ROOTS = [
  '.skilled/skills/system-deep-loop/runtime/scripts',
  '.skilled/skills/system-deep-loop/deep-loop/scripts',
  '.skilled/skills/system-deep-loop/deep-research',
  '.skilled/skills/system-deep-loop/deep-review',
];
const FACTS_WIRING_SOURCE_EXTENSIONS = ['.ts', '.js', '.cjs', '.mjs'];
const FACTS_WIRING_TEST_SEGMENTS = new Set(['tests', '__tests__']);
// A count may be written as digits or spelled out, so both forms are read from one
// vocabulary and a doc may say `thirty-seven` where the source holds a digit.
const FACTS_NUMBER_UNITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const FACTS_NUMBER_TEENS = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const FACTS_NUMBER_TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const FACTS_NUMBER_WORDS = new Map([
  ...FACTS_NUMBER_UNITS.map((word, value) => [word, value]),
  ...FACTS_NUMBER_TEENS.map((word, value) => [word, value + 10]),
  ...FACTS_NUMBER_TENS.map((word, value) => [word, (value + 2) * 10]),
]);
const MARKER_KINDS = new Set(['verified-by', 'include', 'n']);
// An include anchor is an exported TypeScript symbol or a 1-based line span, which
// is the form a JSON or YAML source needs because it has no named declaration.
const FACTS_INCLUDE_SPAN = /^L(\d+)-L(\d+)$/u;
const FACTS_BENCHMARK_README = `${FACTS_SKILL_ROOT}/manual-testing-playbook/z_benchmark/README.md`;
const FACTS_SCENARIO_ROOT = 'behavior-benchmark/scenarios';
const OUTCOME_KEYS_ROOT = `${FACTS_SKILL_ROOT}/shared/behavior-benchmark/outcome-keys`;
const OUTCOME_KEY_PATH_RULE = 'OUTCOME_KEY_PATH_LITERAL';
const OUTCOME_KEY_SCAN_SKIP_DIRS = new Set(['node_modules', '.git']);
// Code and test files can carry a literal key path just as a doc can, so the
// scan reads both alongside Markdown.
const OUTCOME_KEY_SCAN_EXTENSIONS = new Set([
  '.md',
  '.ts',
  '.tsx',
  '.mts',
  '.cts',
  '.js',
  '.jsx',
  '.cjs',
  '.mjs',
  '.sh',
  '.py',
]);
// The benchmark runner and scorer build `outcome-keys/<key_id>` at run time, so
// their source is the only code allowed to mention the tree with a key segment.
const OUTCOME_KEY_RUNNER_FILES = new Set([
  `${FACTS_SKILL_ROOT}/shared/behavior-benchmark/behavior-bench-run.cjs`,
  `${FACTS_SKILL_ROOT}/shared/behavior-benchmark/outcome-score.cjs`,
]);
// Evidence folders hold captured run transcripts that may quote a key path, so
// the scan skips machine run artifacts there while still reading authored Markdown.
const OUTCOME_KEY_EVIDENCE_ROOT = 'specs/';
const OUTCOME_KEY_EVIDENCE_SEGMENT = 'evidence';
const OUTCOME_KEY_EVIDENCE_ARTIFACT_EXTENSIONS = new Set(['.json', '.jsonl', '.txt', '.log']);
// The runner copies a scored run's raw outputs into a sibling folder ending this way.
const OUTCOME_KEY_EVIDENCE_ARTIFACT_SUFFIX = '-artifacts';
const OUTCOME_KEY_EVIDENCE_ARTIFACT_FOLDER = 'artifacts';
// A doc names a repository path, except in the benchmark README, which names its own
// archive folders from the hub root.
const FACTS_NAMED_PATH_PREFIXES = ['.skilled/', '.opencode/', '.github/', 'specs/'];
const FACTS_NAMED_PATH_HUB_PREFIX = 'manual-testing-playbook/z_benchmark/';
// A placeholder or a template segment stands for a name the doc cannot pin down, so a
// token is cut there and the tree before it is what must exist.
const FACTS_NAMED_PATH_PLACEHOLDERS = ['<', '{', '[', '*', '$', '...'];
const FACTS_NAMED_PATH_TEMPLATE_SEGMENT = /^N{2,}/u;
const FACTS_NAMED_PATH_LINE_RANGE = /:\d+(?:-\d+)?$/u;
// A path named mid-sentence carries the sentence's punctuation, so that punctuation is
// dropped before the path is resolved against the tree.
const FACTS_NAMED_PATH_TRAILING_PUNCTUATION = /[.,;:)]+$/u;
// The run-time state and database roots and an alias root with nothing under it exist
// on an operator's machine, never in the checkout the facts run reads.
const FACTS_NAMED_PATH_STATE_ROOT = `${FACTS_SKILLS_ROOT}/.state/`;
const FACTS_NAMED_PATH_DATABASE_ROOT = 'runtime/database/';
const FACTS_NAMED_PATH_ALIAS_ROOT = /^\.opencode\/specs\/?$/u;
// Each key counts one thing the docs state as a number, so a marked sentence fails the
// moment the source it describes changes.
const FACT_CLAIMS = new Map([
  ['executor-kinds', (root) => executorKindCount(path.resolve(root, FACTS_EXECUTOR_CONFIG))],
  ['mode-packets', (root) => modePacketCount(root)],
  ['lib-domains', (root) => wiringDomains(path.resolve(root, FACTS_WIRING_LIB_ROOT)).length],
]);

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

function parseArgs(argv) {
  // A mistyped flag must fail rather than silently changing which checks run.
  const known = ['--links', '--reports', '--mismatch', '--report-mismatch', '--facts', '--wiring', '--claims', '--fix'];
  const rootPrefix = '--facts-root=';
  const unknown = argv.find(
    (token) => token.startsWith('-') && !known.includes(token) && !token.startsWith(rootPrefix),
  );
  if (unknown) {
    process.stderr.write(`check-documentation-drift.cjs: unknown option: ${unknown}\n`);
    process.exit(2);
  }
  return {
    linksOnly: argv.includes('--links'),
    reportsOnly: argv.includes('--reports'),
    mismatch: argv.includes('--mismatch'),
    reportMismatch: argv.includes('--report-mismatch'),
    facts: argv.includes('--facts'),
    wiring: argv.includes('--wiring'),
    claims: argv.includes('--claims'),
    fix: argv.includes('--fix'),
    // Tests point the facts rules at a fixture tree. A flag keeps the checker free of process-wide state.
    factsRoot: argv.find((token) => token.startsWith(rootPrefix))?.slice(rootPrefix.length) || null,
  };
}

function unique(values) {
  return [...new Set(values)];
}

/** Returns the unique packet names in a mode registry and their count. */
function registryCounts(registry) {
  const packets = unique(registry.modes.map((mode) => mode.packet));
  return {
    families: packets.length,
    packets,
  };
}

/** Counts the immediate subfolders of the skill root that carry a `SKILL.md`. */
function packetFolderCount() {
  return fs.readdirSync(SKILL_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(SKILL_ROOT, entry.name, 'SKILL.md')))
    .length;
}

/** Lists, sorted and relative to the report root, every folder up to two levels deep that holds a `source.md`. */
function reportFolders() {
  const folders = [];
  function walk(folder, depth) {
    if (depth > 2) return;
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const child = path.join(folder, entry.name);
      if (fs.existsSync(path.join(child, 'source.md'))) folders.push(path.relative(REPORT_ROOT, child));
      walk(child, depth + 1);
    }
  }
  walk(REPORT_ROOT, 0);
  return folders.sort();
}

/** Lists, sorted, the report folders the report index links to. */
function indexedReportFolders() {
  return unique([...read(REPORT_INDEX).matchAll(/\]\((\.\/[^)]+\/)\)/gu)]
    .map((match) => match[1].replace(/\/$/u, '').slice(2))).sort();
}

/** Lists every relative Markdown link in the checked docs whose target does not exist on disk, skipping anchors and URLs. */
function localLinkFailures() {
  const failures = [];
  for (const filePath of LINK_DOCS) {
    const content = read(filePath);
    for (const match of content.matchAll(/\[[^\]]+\]\(([^)\s]+)(?:\s+"[^"]*")?\)/gu)) {
      const target = match[1].replace(/^<|>$/gu, '').split('#', 1)[0];
      if (!target || target.startsWith('#') || /^[a-z][a-z0-9+.-]*:/iu.test(target)) continue;
      const resolved = path.resolve(path.dirname(filePath), decodeURIComponent(target));
      if (!fs.existsSync(resolved)) failures.push(`${path.relative(REPO_ROOT, filePath)} -> ${target}`);
    }
  }
  return failures;
}

function factsRelative(root, absolutePath) {
  return path.relative(root, absolutePath).split(path.sep).join('/');
}

function isFactsSkipped(relativePath) {
  return relativePath.split('/').some((segment) => FACTS_SKIP_SEGMENTS.has(segment));
}

function walkFactsMarkdown(folder, files) {
  if (!fs.existsSync(folder)) return;
  const entries = fs.readdirSync(folder, { withFileTypes: true })
    .sort((left, right) => left.name.localeCompare(right.name));
  for (const entry of entries) {
    if (FACTS_SKIP_SEGMENTS.has(entry.name)) continue;
    const child = path.join(folder, entry.name);
    if (entry.isDirectory()) walkFactsMarkdown(child, files);
    else if (entry.name.endsWith('.md')) files.push(child);
  }
}

function collectFactsFiles(root) {
  const files = [];
  const seen = new Set();
  function add(absolutePath) {
    if (!fs.existsSync(absolutePath)) return;
    const resolved = path.resolve(absolutePath);
    if (seen.has(resolved)) return;
    seen.add(resolved);
    files.push(resolved);
  }
  for (const relativePath of FACTS_FIXED_DOCS) {
    if (!isFactsSkipped(relativePath)) add(path.resolve(root, relativePath));
  }
  for (const folder of FACTS_WALKED_DOC_ROOTS) {
    const walked = [];
    walkFactsMarkdown(path.resolve(root, FACTS_SKILL_ROOT, folder), walked);
    for (const filePath of walked) add(filePath);
  }
  for (const name of FACTS_HUB_DOCS) add(path.resolve(root, FACTS_SKILL_ROOT, name));
  return files;
}

function walkFactsBaseNames(folder, names) {
  if (!fs.existsSync(folder)) return;
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    const child = path.join(folder, entry.name);
    if (entry.isDirectory()) walkFactsBaseNames(child, names);
    else names.add(entry.name);
  }
}

function buildFactsBaseNameSet(root) {
  const names = new Set();
  for (const relativePath of FACTS_BASENAME_ROOTS) {
    walkFactsBaseNames(path.resolve(root, relativePath), names);
  }
  return names;
}

function executorKindCount(filePath) {
  let source;
  try {
    source = read(filePath);
  } catch {
    return null;
  }
  const declaration = /EXECUTOR_KINDS\s*=\s*\[([\s\S]*?)\]\s*as\s+const/u.exec(source);
  if (!declaration) return null;
  const entries = [...declaration[1].matchAll(/'([^']*)'|"([^"]*)"/gu)]
    .map((match) => match[1] ?? match[2]);
  return entries.length === 0 ? null : entries.length;
}

/** Returns the number of distinct mode packets the registry under a root names, or null when that registry is missing or unreadable. */
function modePacketCount(root) {
  const registryPath = path.resolve(root, FACTS_MODE_REGISTRY);
  if (!fs.existsSync(registryPath)) return null;
  try {
    return registryCounts(JSON.parse(read(registryPath))).packets.length;
  } catch {
    return null;
  }
}

function factsExecutorCountErrors(lines, relativeFile, realCount) {
  const errors = [];
  const claim = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+executor\s+kinds\b/giu;
  lines.forEach((line, index) => {
    for (const match of line.matchAll(claim)) {
      const stated = /^\d+$/u.test(match[1])
        ? Number(match[1])
        : FACTS_NUMBER_WORDS.get(match[1].toLowerCase());
      if (stated !== undefined && stated !== realCount) {
        errors.push(`facts: ${relativeFile}:${index + 1}: states ${match[1]} executor kinds, EXECUTOR_KINDS lists ${realCount}`);
      }
    }
  });
  return errors;
}

function expandFactsBraceList(token) {
  const braceList = /\{([^{}]*,[^{}]*)\}/u.exec(token);
  if (!braceList) return [token];
  return braceList[1].split(',').map((member) =>
    token.slice(0, braceList.index) + member + token.slice(braceList.index + braceList[0].length));
}

function factsPacketRoot(relativeFile) {
  const segments = relativeFile.split('/');
  if (segments.length >= 4 && segments[0] === '.skilled' && segments[1] === 'commands' && segments[2] === 'deep') {
    return FACTS_COMMAND_ROOT;
  }
  if (
    segments.length > 4
    && segments[0] === '.skilled'
    && segments[1] === 'skills'
    && segments[2] === 'system-deep-loop'
  ) {
    return `${FACTS_SKILL_ROOT}/${segments[3]}`;
  }
  return null;
}

function factsTokenExists(token, bases, baseNames) {
  if (token.includes('/')) {
    return bases.some((base) => fs.existsSync(path.join(base, token)));
  }
  return baseNames.has(token);
}

function factsFileErrors(lines, filePath, root, baseNames) {
  const relativeFile = factsRelative(root, filePath);
  const packetRoot = factsPacketRoot(relativeFile);
  const bases = unique([
    root,
    path.dirname(filePath),
    packetRoot ? path.resolve(root, packetRoot) : null,
    path.resolve(root, FACTS_SKILL_ROOT),
    path.resolve(root, FACTS_ASSETS_ROOT),
    // Docs name another skill's file from the skills folder and a runtime library
    // from the lib folder, so both are legitimate starting points.
    path.resolve(root, FACTS_SKILLS_ROOT),
    path.resolve(root, FACTS_SKILL_ROOT, 'runtime', 'lib'),
  ].filter(Boolean));
  const errors = [];
  lines.forEach((line, index) => {
    for (const match of line.matchAll(/[A-Za-z0-9._/{},-]+\.(?:yaml|cjs|sh|ts)\b/gu)) {
      // A token that follows a glob star or a placeholder is the tail of a pattern,
      // not a file name.
      const before = match.index > 0 ? line[match.index - 1] : '';
      if (['*', '<', '>', '$', '[', '}'].includes(before)) continue;
      const candidates = expandFactsBraceList(match[0]).flatMap((member) => member.split(','));
      for (const candidate of candidates) {
        if (candidate === '' || candidate.includes('{')) continue;
        if (FACTS_EXAMPLE_PREFIXES.some((prefix) => candidate.startsWith(prefix))) continue;
        if (['*', '<', '>', '$', '['].some((character) => candidate.includes(character))) continue;
        if (candidate.startsWith('http')) continue;
        if (factsTokenExists(candidate, bases, baseNames)) continue;
        errors.push(`facts: ${relativeFile}:${index + 1}: names ${candidate}, which does not exist`);
      }
    }
  });
  return errors;
}

function findFactsHeadingSection(lines, pattern) {
  for (let index = 0; index < lines.length; index += 1) {
    const heading = /^(#{1,6})\s+(.*)$/u.exec(lines[index]);
    if (!heading || !pattern.test(heading[2])) continue;
    const level = heading[1].length;
    let end = lines.length;
    for (let next = index + 1; next < lines.length; next += 1) {
      const nextHeading = /^(#{1,6})\s+/u.exec(lines[next]);
      if (nextHeading && nextHeading[1].length <= level) {
        end = next;
        break;
      }
    }
    return { start: index, end };
  }
  return null;
}

function factsRoutingErrors(lines, relativeFile) {
  const routing = findFactsHeadingSection(lines, /MODE ROUTING/iu);
  if (!routing) return [];
  const routingFlags = new Set();
  for (let index = routing.start + 1; index < routing.end; index += 1) {
    if (!/^\s*\d+[.)]\s+/u.test(lines[index])) continue;
    for (const match of lines[index].matchAll(/--[A-Za-z0-9][A-Za-z0-9-]*/gu)) routingFlags.add(match[0]);
  }
  if (routingFlags.size === 0) return [];
  const table = findFactsHeadingSection(lines, /Workflow Flag Surface/iu);
  const tableFlags = new Set();
  if (table) {
    for (let index = table.start + 1; index < table.end; index += 1) {
      const line = lines[index].trim();
      if (!line.startsWith('|')) continue;
      const firstCell = line.split('|')[1] ?? '';
      for (const match of firstCell.matchAll(/--[A-Za-z0-9][A-Za-z0-9-]*/gu)) tableFlags.add(match[0]);
    }
  }
  const onlyInRouting = [...routingFlags].filter((flag) => !tableFlags.has(flag)).sort();
  const onlyInTable = [...tableFlags].filter((flag) => !routingFlags.has(flag)).sort();
  if (onlyInRouting.length === 0 && onlyInTable.length === 0) return [];
  return [
    `facts: ${relativeFile}:${routing.start + 1}: routing step flags differ from the Workflow Flag Surface table: `
      + `only in routing ${JSON.stringify(onlyInRouting)}, only in table ${JSON.stringify(onlyInTable)}`,
  ];
}

/** Returns the source text of the `gates` object a review stop evaluation builds, or an empty string when the script has none. */
function factsGateObjectText(source) {
  const declaration = /\b(?:const|let|var)\s+gates\s*=\s*\{/u.exec(source);
  if (!declaration) return '';
  const start = declaration.index + declaration[0].length - 1;
  let depth = 0;
  for (let index = start; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, index + 1);
    }
  }
  return source.slice(start);
}

/** Reports a mapped doc that is missing, calls a present gate spec-only or calls a missing gate live, naming the doc and line. */
function factsGateStatusErrors(root) {
  const mapPath = path.resolve(root, FACTS_GATE_STATUS_MAP);
  const convergencePath = path.resolve(root, FACTS_CONVERGENCE_SCRIPT);
  if (!fs.existsSync(mapPath) || !fs.existsSync(convergencePath)) return [];
  const gates = JSON.parse(read(mapPath)).gates ?? {};
  const gateObject = factsGateObjectText(read(convergencePath));
  const errors = [];
  for (const [gateId, entry] of Object.entries(gates)) {
    const present = new RegExp(`(?:^|\\n)\\s*${gateId}\\s*:`, 'u').test(gateObject);
    const expectedLive = entry.status === 'live';
    const docPath = path.resolve(root, entry.doc);
    // A moved or renamed doc would otherwise retire its own check, so a stale
    // entry fails until it names a doc that exists.
    if (!fs.existsSync(docPath)) {
      errors.push(`facts: ${FACTS_GATE_STATUS_MAP}: ${gateId} names ${entry.doc}, which does not exist`);
      continue;
    }
    const marker = new RegExp(`${entry.marker}\\s*:\\s*(SPEC ONLY|LIVE)\\b`, 'iu');
    read(docPath).split(/\r?\n/u).forEach((line, index) => {
      if (!line.includes(gateId)) return;
      const claim = marker.exec(line);
      if (!claim) return;
      const saysLive = /^live$/iu.test(claim[1]);
      // The map is the operator's claim and the gate object is the code's; a line
      // that agrees with neither would hide a gate that shipped or was removed.
      if (saysLive !== expectedLive) {
        errors.push(`facts: ${entry.doc}:${index + 1}: calls ${gateId} ${saysLive ? 'live' : 'spec-only'}, but doc-gate-status.json expects ${entry.status}`);
      } else if (present !== saysLive) {
        errors.push(present
          ? `facts: ${entry.doc}:${index + 1}: calls ${gateId} spec-only, but convergence.cjs defines the gate`
          : `facts: ${entry.doc}:${index + 1}: calls ${gateId} live, but convergence.cjs does not define the gate`);
      }
    });
  }
  return errors;
}

/** Returns the ``` fence starting on the next non-blank line after `index`, with a null `close` when the fence never ends, or null when no fence starts there. */
function fenceAfterLine(lines, index) {
  let open = index + 1;
  while (open < lines.length && lines[open].trim() === '') open += 1;
  if (open >= lines.length) return null;
  const opening = /^\s*(`{3,})(.*)$/u.exec(lines[open]);
  if (!opening) return null;
  const length = opening[1].length;
  let close = -1;
  for (let next = open + 1; next < lines.length; next += 1) {
    const closing = /^\s*(`{3,})\s*$/u.exec(lines[next]);
    if (closing && closing[1].length >= length) {
      close = next;
      break;
    }
  }
  return {
    open: open + 1,
    close: close === -1 ? null : close + 1,
    lang: opening[2].trim().split(/\s+/u)[0],
    bodyStart: open + 2,
    bodyEnd: close === -1 ? lines.length : close,
  };
}

/** Returns each `<!-- kind: value -->` marker with its 1-based line and the fence after it, reporting a marker that does not close or carries no value as `malformed` so a broken marker cannot silently drop its check. */
function scanMarkers(lines) {
  const markers = [];
  lines.forEach((line, index) => {
    if (!line.includes('<!--')) return;
    let from = 0;
    for (;;) {
      const open = line.indexOf('<!--', from);
      if (open === -1) break;
      const close = line.indexOf('-->', open + 4);
      // A comment that never closes owns the rest of its line.
      const body = line.slice(open + 4, close === -1 ? line.length : close);
      from = close === -1 ? line.length : close + 3;
      const colon = body.indexOf(':');
      const kind = colon === -1 ? '' : body.slice(0, colon).trim();
      // A word before the colon is what makes a comment a marker; a closing tag
      // such as `<!-- /n -->` and a prose comment carry none.
      if (!/^[A-Za-z][A-Za-z0-9-]*$/u.test(kind)) continue;
      const value = colon === -1 ? '' : body.slice(colon + 1).trim();
      const fence = fenceAfterLine(lines, index);
      // Every well-formed marker is returned so a rule filters on its kind,
      // while a broken one is returned whatever the kind, because the check it
      // was meant to carry would otherwise vanish without a trace.
      if (close === -1 || value === '') markers.push({ kind: 'malformed', value, line: index + 1, fence });
      else if (MARKER_KINDS.has(kind)) markers.push({ kind, value, line: index + 1, fence });
    }
  });
  return markers;
}

/** Lists, sorted, the code files under a folder, skipping installed dependencies. */
function walkWiringSources(folder, files) {
  if (!fs.existsSync(folder)) return;
  const entries = fs.readdirSync(folder, { withFileTypes: true })
    .sort((left, right) => left.name.localeCompare(right.name));
  for (const entry of entries) {
    if (entry.name === 'node_modules') continue;
    const child = path.join(folder, entry.name);
    if (entry.isDirectory()) walkWiringSources(child, files);
    else if (FACTS_WIRING_SOURCE_EXTENSIONS.includes(path.extname(entry.name))) files.push(child);
  }
}

/** Reports whether a path is a test tree or a test file, which never counts as a runtime caller. */
function isWiringTest(relativePath) {
  return relativePath.split('/').some((segment) => FACTS_WIRING_TEST_SEGMENTS.has(segment))
    || /\.(?:test|spec)\.[^/]+$/u.test(relativePath);
}

/** Returns the relative specifiers a source loads, leaving out `import type`, `export type` and `typeof import(...)` because no runtime reaches what they describe. */
function wiringSpecifiers(source) {
  const specifiers = [];
  for (const match of source.matchAll(/\brequire\s*\(\s*(['"])([^'"\n]+)\1\s*\)/gu)) specifiers.push(match[2]);
  for (const match of source.matchAll(/\bimport\s*\(\s*(['"])([^'"\n]+)\1\s*\)/gu)) {
    // `typeof import('./x.js')` states a type of the module, not a load of it.
    if (/\btypeof\s*$/u.test(source.slice(Math.max(0, match.index - 16), match.index))) continue;
    specifiers.push(match[2]);
  }
  for (const match of source.matchAll(/\bimport\s+([^;'"`()]*?)\bfrom\s*(['"])([^'"\n]+)\2/gu)) {
    if (!/^\s*type\b/u.test(match[1])) specifiers.push(match[3]);
  }
  for (const match of source.matchAll(/\bexport\s+([^;'"`()]*?)\bfrom\s*(['"])([^'"\n]+)\2/gu)) {
    if (!/^\s*type\b/u.test(match[1])) specifiers.push(match[3]);
  }
  return specifiers;
}

/** Reports whether a candidate path is an existing file, so resolution falls through a folder or a missing name instead of stopping on it. */
function isExistingFile(candidate) {
  try {
    return fs.statSync(candidate).isFile();
  } catch {
    return false;
  }
}

/** Resolves a relative specifier to the source file it names, preferring the `.ts` a `.js` path stands for and trying each source extension and `/index.*` when the path carries none. */
function resolveWiringSpecifier(fromFile, specifier) {
  if (!specifier.startsWith('.')) return null;
  const base = path.resolve(path.dirname(fromFile), specifier);
  const extension = path.extname(base);
  const candidates = [];
  // A TypeScript importer names the emitted `.js` while the source it loads sits in `.ts`.
  if (extension === '.js') candidates.push(`${base.slice(0, -extension.length)}.ts`);
  candidates.push(base);
  for (const each of FACTS_WIRING_SOURCE_EXTENSIONS) candidates.push(`${base}${each}`);
  for (const each of FACTS_WIRING_SOURCE_EXTENSIONS) candidates.push(path.join(base, `index${each}`));
  return candidates.find(isExistingFile) ?? null;
}

/** Lists, sorted, the domain folders under the runtime library, so a folder the trace never reaches still appears in the inventory. */
function wiringDomains(libRoot) {
  if (!fs.existsSync(libRoot)) return [];
  return fs.readdirSync(libRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

/** Returns the library files the deep command assets name, paired with the asset naming them, because a command step that calls a library does load it. */
function yamlWiringEntries(root) {
  const folder = path.resolve(root, FACTS_ASSETS_ROOT);
  if (!fs.existsSync(folder)) return [];
  const entries = [];
  for (const name of fs.readdirSync(folder).sort()) {
    if (!name.endsWith('.yaml')) continue;
    const caller = `${FACTS_ASSETS_ROOT}/${name}`;
    for (const match of read(path.join(folder, name)).matchAll(/\.skilled\/[\w./-]+/gu)) {
      if (!match[0].startsWith(`${FACTS_WIRING_LIB_ROOT}/`)) continue;
      const file = path.resolve(root, match[0]);
      if (isExistingFile(file)) entries.push({ file, caller });
    }
  }
  return entries;
}

/** Lists the files a trace starts from with the caller each library chain belongs to: every non-test source under the entry folders, and every library file a command asset names. */
function wiringEntryPoints(root) {
  const entries = [];
  for (const relativeRoot of FACTS_WIRING_ENTRY_ROOTS) {
    const files = [];
    walkWiringSources(path.resolve(root, relativeRoot), files);
    for (const file of files) {
      const relativeFile = factsRelative(root, file);
      if (!isWiringTest(relativeFile)) entries.push({ file, caller: relativeFile });
    }
  }
  for (const entry of yamlWiringEntries(root)) entries.push(entry);
  return entries;
}

/**
 * Traces the static relative loads of every runtime entry point and reports, per domain folder under
 * the runtime library, whether a non-test file outside the library reaches it and which one does first.
 */
function libraryWiring(root = REPO_ROOT) {
  const libRoot = path.resolve(root, FACTS_WIRING_LIB_ROOT);
  const libPrefix = `${FACTS_WIRING_LIB_ROOT}/`;
  const domains = wiringDomains(libRoot);
  if (domains.length === 0) return [];
  const callers = new Map();
  const visited = new Set();
  const queue = wiringEntryPoints(root);
  for (let index = 0; index < queue.length; index += 1) {
    const { file, caller } = queue[index];
    if (visited.has(file)) continue;
    visited.add(file);
    const relativeFile = factsRelative(root, file);
    const [domain] = relativeFile.startsWith(libPrefix) ? relativeFile.slice(libPrefix.length).split('/') : [];
    if (domain && domains.includes(domain) && caller && !callers.has(domain)) callers.set(domain, caller);
    for (const specifier of wiringSpecifiers(read(file))) {
      const target = resolveWiringSpecifier(file, specifier);
      if (!target || !factsRelative(root, target).startsWith(libPrefix)) continue;
      // Only a library file is followed; a script is an entry point of its own, so
      // the loads it names are already traced under a caller of their own.
      queue.push({ file: target, caller });
    }
  }
  return domains.map((domain) => ({ domain, wired: callers.has(domain), caller: callers.get(domain) ?? null }));
}

/** Returns a table line's cell at a 1-based column with the spacing and the code ticks removed. */
function factsTableCell(line, column) {
  return (line.split('|')[column] ?? '').trim().replace(/^`|`$/gu, '');
}

/**
 * Compares each `Wired` cell of the runtime library table with the trace, so a domain that gains
 * or loses a caller without the doc following fails by file and line.
 */
function factsWiringErrors(root) {
  const relativeFile = `${FACTS_WIRING_LIB_ROOT}/README.md`;
  const readmePath = path.resolve(root, relativeFile);
  if (!fs.existsSync(readmePath)) return [];
  const wiring = libraryWiring(root);
  if (wiring.length === 0) return [];
  const lines = read(readmePath).split(/\r?\n/u);
  let header = -1;
  let column = 0;
  for (let index = 0; index < lines.length && header === -1; index += 1) {
    if (!lines[index].trim().startsWith('|')) continue;
    const found = lines[index].split('|').findIndex((cell) => /^`?Wired`?$/iu.test(cell.trim()));
    if (found === -1) continue;
    header = index;
    column = found;
  }
  // A table with no `Wired` column states no wiring, so the missing column fails
  // once rather than letting an unchecked table pass.
  if (header === -1) return [`facts: ${relativeFile} has no Wired column`];
  const wired = new Map(wiring.map((entry) => [entry.domain, entry.wired]));
  const rows = new Set();
  const errors = [];
  for (let index = header + 1; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line.startsWith('|')) break;
    const domain = factsTableCell(line, 1).replace(/\/$/u, '');
    if (!wired.has(domain)) continue;
    rows.add(domain);
    const cell = factsTableCell(line, column);
    const saysWired = cell === 'yes';
    if (saysWired !== wired.get(domain)) {
      const traced = saysWired ? 'no' : 'yes';
      errors.push(`facts: ${relativeFile}:${index + 1} Wired says ${cell} but trace says ${traced} for ${domain}`);
    }
  }
  for (const entry of wiring) {
    if (rows.has(entry.domain)) continue;
    errors.push(`facts: ${relativeFile} has no row for lib domain ${entry.domain}`);
  }
  return errors;
}

/** Returns the distinct basenames of the script paths a fence body runs, because a marker's file has to mention one of them. */
function fenceScriptBasenames(lines, fence) {
  const basenames = [];
  for (let index = fence.bodyStart - 1; index < fence.bodyEnd; index += 1) {
    for (const match of lines[index].matchAll(/[A-Za-z0-9._/-]+\.(?:cjs|js|mjs|ts|sh|py)\b/gu)) {
      basenames.push(path.basename(match[0]));
    }
  }
  return unique(basenames);
}

/**
 * Checks every `<!-- verified-by: <repo-relative path> -->` marker against the fence it sits before: a
 * broken marker, a marker no fence follows, a path that is not a file and a file that names none of the
 * fence's scripts each fail by file and line, so a marker cannot vouch for a file that proves nothing.
 */
function factsVerifiedByErrors(root) {
  const errors = [];
  for (const filePath of collectFactsFiles(root)) {
    errors.push(...verifiedByFileErrors(root, filePath, factsRelative(root, filePath)));
  }
  return errors;
}

/**
 * Runs the verified-by rule over named files, so another skill's guides are held to the same marker
 * rule rather than to a copy of it. Marker paths resolve against the repository root, and a named
 * path that is missing or a directory fails as an error rather than escaping as a read fault.
 */
function verifiedByErrors(paths, root = REPO_ROOT) {
  const errors = [];
  for (const filePath of paths) {
    const absolute = path.resolve(root, filePath);
    const relativeFile = path.relative(root, absolute) || filePath;
    if (!isExistingFile(absolute)) {
      errors.push(`facts: ${relativeFile}: not a file`);
      continue;
    }
    errors.push(...verifiedByFileErrors(root, absolute, relativeFile));
  }
  return errors;
}

/** The verified-by rule for one file, reported by the file's relative name and the marker's line. */
function verifiedByFileErrors(root, filePath, relativeFile) {
  const errors = [];
  const lines = read(filePath).split(/\r?\n/u);
  for (const marker of scanMarkers(lines)) {
    const at = `facts: ${relativeFile}:${marker.line}`;
    // A broken marker loses its kind, so the line itself decides whether this
    // rule owns it rather than a marker passing unclaimed.
    if (marker.kind === 'malformed') {
      if (/<!--\s*verified-by\s*:/u.test(lines[marker.line - 1])) {
        errors.push(`${at}: malformed verified-by marker, which must read <!-- verified-by: <repo-relative path> -->`);
      }
      continue;
    }
    if (marker.kind !== 'verified-by') continue;
    if (!marker.fence) {
      errors.push(`${at}: verified-by marker is not followed by a fence`);
      continue;
    }
    const namedPath = path.resolve(root, marker.value);
    if (!isExistingFile(namedPath)) {
      errors.push(`${at}: verified-by names ${marker.value}, which is not a file`);
      continue;
    }
    const scripts = fenceScriptBasenames(lines, marker.fence);
    // A fence that runs no script gives the marker nothing to vouch for, so it
    // fails instead of passing as an unchecked decoration.
    if (scripts.length === 0) {
      errors.push(`${at}: verified-by names ${marker.value}, but its fence runs no script to verify`);
      continue;
    }
    const source = read(namedPath);
    if (scripts.some((script) => source.includes(script))) continue;
    errors.push(`${at}: verified-by names ${marker.value}, which mentions none of the scripts its fence runs: ${scripts.join(', ')}`);
  }
  return errors;
}

/** Reports whether a resolved path stays under a root, comparing path segments so a sibling whose name merely shares the prefix does not pass. */
function factsInsideRoot(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative !== ''
    && relative !== '..'
    && !relative.startsWith(`..${path.sep}`)
    && !path.isAbsolute(relative);
}

/** Returns the brace depth a line adds, ignoring braces inside quotes, because a type body ends at its closing brace and not at a member line. */
function factsBraceDelta(line) {
  let delta = 0;
  let quote = '';
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (quote) {
      if (character === '\\') index += 1;
      else if (character === quote) quote = '';
      continue;
    }
    if (character === '\'' || character === '"' || character === '`') quote = character;
    else if (character === '{') delta += 1;
    else if (character === '}') delta -= 1;
  }
  return delta;
}

/** Reports whether a line starts the exported declaration of a symbol, so a member line that repeats the name is not read as the declaration. */
function namesTypeScriptExport(line, symbol) {
  const declaration = /^export\s+(?:default\s+)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?:interface|type|function|const|class)\s+([A-Za-z_$][\w$]*)/u.exec(line);
  return declaration !== null && declaration[1] === symbol;
}

/** Returns the 0-based first and last line of an exported TypeScript declaration, running to its semicolon or the brace that closes it, so an include body is the whole declaration. */
function typescriptDeclarationRange(lines, symbol) {
  for (let start = 0; start < lines.length; start += 1) {
    if (!namesTypeScriptExport(lines[start], symbol)) continue;
    let depth = 0;
    for (let end = start; end < lines.length; end += 1) {
      depth += factsBraceDelta(lines[end]);
      if (depth <= 0 && /[;}]$/u.test(lines[end].trimEnd())) return { start, end };
    }
    return null;
  }
  return null;
}

/**
 * Resolves the lines an include marker quotes, or the reason it cannot be quoted: a malformed value, a
 * path that leaves the checkout, a missing file, an anchor past the end of the source and an anchor that
 * names no exported declaration. The check and the fix read the source through this one resolver.
 */
function factsIncludeSource(repositoryRoot, value) {
  const hash = value.lastIndexOf('#');
  const sourcePath = hash === -1 ? '' : value.slice(0, hash);
  const anchor = hash === -1 ? '' : value.slice(hash + 1);
  if (sourcePath === '' || anchor === '') {
    return { error: 'malformed include marker, which must read <!-- include: <repo-relative path>#<anchor> -->' };
  }
  const sourceFile = path.resolve(repositoryRoot, sourcePath);
  // A marker that leaves the checkout would quote a file no clone holds, so it
  // is refused before anything reads the source.
  if (!factsInsideRoot(repositoryRoot, sourceFile)) {
    return { error: `include names ${value}, which resolves outside the repository root` };
  }
  if (!isExistingFile(sourceFile)) {
    return { error: `include names ${sourcePath}, which is not a file` };
  }
  const sourceLines = read(sourceFile).split(/\r?\n/u);
  const span = FACTS_INCLUDE_SPAN.exec(anchor);
  if (span) {
    const start = Number(span[1]);
    const end = Number(span[2]);
    if (start < 1 || end < start || end > sourceLines.length) {
      return { error: `include names ${anchor}, which is out of range in ${sourcePath}, which holds ${sourceLines.length} lines` };
    }
    return { lines: sourceLines.slice(start - 1, end) };
  }
  const range = typescriptDeclarationRange(sourceLines, anchor);
  if (!range) return { error: `include names ${anchor}, which is not an exported declaration in ${sourcePath}` };
  return { lines: sourceLines.slice(range.start, range.end + 1) };
}

/** Returns the 0-based first line where a fence body differs from the lines it quotes, or null when they match, because the check and the fix share one comparison. */
function factsIncludeFirstDiff(body, expected) {
  const shared = Math.min(body.length, expected.length);
  let offset = 0;
  while (offset < shared && body[offset] === expected[offset]) offset += 1;
  return offset === shared && body.length === expected.length ? null : offset;
}

/**
 * Checks every `<!-- include: <repo-relative path>#<anchor> -->` marker against the source it names: a
 * broken marker, a marker no fence follows, a path that leaves the repository, a path that is not a file,
 * an anchor past the end of the file, an anchor that names no exported declaration and a fence body that
 * differs from source each fail by file and line, naming the first line that disagrees.
 */
function factsIncludeErrors(root) {
  const repositoryRoot = path.resolve(root);
  const errors = [];
  for (const filePath of collectFactsFiles(repositoryRoot)) {
    const relativeFile = factsRelative(repositoryRoot, filePath);
    const lines = read(filePath).split(/\r?\n/u);
    for (const marker of scanMarkers(lines)) {
      const at = `facts: ${relativeFile}:${marker.line}`;
      // A broken marker loses its kind, so its own line decides whether this rule
      // owns it rather than the marker passing unclaimed.
      if (marker.kind === 'malformed') {
        if (/<!--\s*include\s*:/u.test(lines[marker.line - 1])) {
          errors.push(`${at}: malformed include marker, which must read <!-- include: <repo-relative path>#<anchor> -->`);
        }
        continue;
      }
      if (marker.kind !== 'include') continue;
      if (!marker.fence) {
        errors.push(`${at}: include marker is not followed by a fence`);
        continue;
      }
      const source = factsIncludeSource(repositoryRoot, marker.value);
      if (source.error) {
        errors.push(`${at}: ${source.error}`);
        continue;
      }
      const body = lines.slice(marker.fence.bodyStart - 1, marker.fence.bodyEnd);
      const offset = factsIncludeFirstDiff(body, source.lines);
      if (offset === null) continue;
      errors.push(`${at}: include body differs from ${marker.value} at line ${marker.fence.bodyStart + offset}`);
    }
  }
  return errors;
}

/**
 * Rewrites every include-marked fence body from the source its marker names and leaves a fence with no
 * marker untouched, so a quoted excerpt follows its source without a hand edit. The run writes nothing at
 * all when any marker cannot be resolved, because a write beside a marker it cannot read would leave the
 * docs half corrected.
 */
function applyIncludeFixes(root = REPO_ROOT) {
  const repositoryRoot = path.resolve(root);
  const errors = [];
  const edits = new Map();
  for (const filePath of collectFactsFiles(repositoryRoot)) {
    const relativeFile = factsRelative(repositoryRoot, filePath);
    const lines = read(filePath).split(/\r?\n/u);
    for (const marker of scanMarkers(lines)) {
      const at = `fix: ${relativeFile}:${marker.line}`;
      if (marker.kind === 'malformed') {
        if (/<!--\s*include\s*:/u.test(lines[marker.line - 1])) {
          errors.push(`${at}: malformed include marker, which must read <!-- include: <repo-relative path>#<anchor> -->`);
        }
        continue;
      }
      if (marker.kind !== 'include') continue;
      if (!marker.fence) {
        errors.push(`${at}: include marker is not followed by a fence`);
        continue;
      }
      const source = factsIncludeSource(repositoryRoot, marker.value);
      if (source.error) {
        errors.push(`${at}: ${source.error}`);
        continue;
      }
      const body = lines.slice(marker.fence.bodyStart - 1, marker.fence.bodyEnd);
      if (factsIncludeFirstDiff(body, source.lines) === null) continue;
      const fileEdits = edits.get(filePath) ?? [];
      fileEdits.push({ bodyStart: marker.fence.bodyStart, bodyEnd: marker.fence.bodyEnd, lines: source.lines });
      edits.set(filePath, fileEdits);
    }
  }
  if (errors.length > 0) return { written: [], errors };
  const written = [];
  for (const [filePath, fileEdits] of edits) {
    const content = read(filePath);
    const newline = content.includes('\r\n') ? '\r\n' : '\n';
    const lines = content.split(/\r?\n/u);
    // A rewrite moves the lines under it, so the fence nearest the end of the doc is spliced first.
    for (const edit of [...fileEdits].sort((left, right) => right.bodyStart - left.bodyStart)) {
      lines.splice(edit.bodyStart - 1, edit.bodyEnd - edit.bodyStart + 1, ...edit.lines);
    }
    fs.writeFileSync(filePath, lines.join(newline));
    written.push(factsRelative(repositoryRoot, filePath));
  }
  return { written, errors };
}

/** Returns the number a claim states, as digits of any length or as a word from zero to ninety-nine, or null when the text states neither. */
function factsClaimNumber(text) {
  const stated = text.trim().toLowerCase();
  if (/^\d+$/u.test(stated)) return Number(stated);
  if (FACTS_NUMBER_WORDS.has(stated)) return FACTS_NUMBER_WORDS.get(stated);
  const [tens, unit] = stated.split('-');
  if (unit === undefined) return null;
  const tensValue = FACTS_NUMBER_WORDS.get(tens);
  const unitValue = FACTS_NUMBER_WORDS.get(unit);
  // A hyphen joins a tens word to a unit, so `thirty-seven` is 37 while `twelve-two` is nothing.
  if (tensValue === undefined || tensValue < 20 || tensValue % 10 !== 0) return null;
  if (unitValue === undefined || unitValue > 9) return null;
  return tensValue + unitValue;
}

/** Returns each `<!-- n: <key> -->value<!-- /n -->` span on a line with its key, its stated value and whether the closing marker follows, because a span is a pair and `scanMarkers` reports only the opening half. */
function factsClaimSpans(line) {
  const spans = [];
  const opener = /<!--\s*n\s*:\s*([^>]*?)\s*-->/gu;
  let open = opener.exec(line);
  while (open) {
    const close = /<!--\s*\/n\s*-->/gu;
    close.lastIndex = open.index + open[0].length;
    const closing = close.exec(line);
    const valueEnd = closing ? closing.index : line.length;
    spans.push({
      key: open[1],
      text: line.slice(open.index + open[0].length, valueEnd).trim(),
      closed: closing !== null,
    });
    // The next span starts after this one's closing marker, so a value that holds a
    // marker-shaped word cannot split its own span.
    opener.lastIndex = closing ? closing.index + closing[0].length : line.length;
    open = opener.exec(line);
  }
  return spans;
}

/** Maps each claim key to the count its source holds under a root, or to null when that source cannot be counted. */
function factClaimCounts(root) {
  const repositoryRoot = path.resolve(root);
  return new Map([...FACT_CLAIMS].map(([key, count]) => [key, count(repositoryRoot)]));
}

/**
 * Compares every `<!-- n: <key> -->value<!-- /n -->` span with the count its key names, so a
 * sentence stating a number the source no longer holds fails by file and line. A value that is no
 * number cannot equal a count, and an unknown key, a span with no closing marker and a source that
 * cannot be counted each fail as well, because a span that cannot be read would otherwise retire
 * its own check.
 */
function factsClaimErrors(root) {
  const repositoryRoot = path.resolve(root);
  const counts = factClaimCounts(repositoryRoot);
  const errors = [];
  for (const filePath of collectFactsFiles(repositoryRoot)) {
    const relativeFile = factsRelative(repositoryRoot, filePath);
    read(filePath).split(/\r?\n/u).forEach((line, index) => {
      const at = `facts: ${relativeFile}:${index + 1}`;
      for (const span of factsClaimSpans(line)) {
        if (!span.closed) {
          errors.push(`${at}: claim span for ${span.key} has no <!-- /n --> closing marker`);
          continue;
        }
        if (!FACT_CLAIMS.has(span.key)) {
          errors.push(`${at}: ${span.key} is not a known claim key`);
          continue;
        }
        const count = counts.get(span.key);
        if (count === null) {
          errors.push(`${at}: ${span.key} cannot be counted, because its source cannot be read`);
          continue;
        }
        if (factsClaimNumber(span.text) !== count) {
          errors.push(`${at} ${span.key} says ${span.text} but source has ${count}`);
        }
      }
    });
  }
  return errors;
}

/** Lists the body line range of each ```json fence, so a scenario's fixture and prompt values are read as the JSON data they are rather than as prose. */
function factsJsonFences(lines) {
  const fences = [];
  for (let index = 0; index < lines.length; index += 1) {
    const opening = /^\s*(`{3,})\s*json\s*$/iu.exec(lines[index]);
    if (!opening) continue;
    const length = opening[1].length;
    let last = lines.length;
    for (let next = index + 1; next < lines.length; next += 1) {
      const closing = /^\s*(`{3,})\s*$/u.exec(lines[next]);
      if (closing && closing[1].length >= length) {
        last = next;
        break;
      }
    }
    fences.push({ first: index + 1, last });
    index = last;
  }
  return fences;
}

/** Cuts a named path at its first placeholder or template segment, because the pattern names the tree it stands for rather than a path that exists. */
function factsNamedPathCut(token) {
  let end = token.length;
  for (const placeholder of FACTS_NAMED_PATH_PLACEHOLDERS) {
    const found = token.indexOf(placeholder);
    if (found !== -1 && found < end) end = found;
  }
  let offset = 0;
  for (const segment of token.split('/')) {
    if (FACTS_NAMED_PATH_TEMPLATE_SEGMENT.test(segment) && offset < end) end = offset;
    offset += segment.length + 1;
  }
  return token.slice(0, end);
}

/** Reports whether a doc may name a path the checkout never holds: a run-time root, or an alias root with no segment under it. */
function factsNamedPathExempt(token) {
  return token.startsWith(FACTS_NAMED_PATH_STATE_ROOT)
    || token.includes(FACTS_NAMED_PATH_DATABASE_ROOT)
    || FACTS_NAMED_PATH_ALIAS_ROOT.test(token);
}

/** Returns each path candidate a doc states with the line it sits on: every backticked word, every JSON `fixture` value and every word of a JSON `prompt` value split on whitespace and on `=`. */
function factsNamedPathTokens(lines) {
  const tokens = [];
  lines.forEach((line, index) => {
    for (const span of line.matchAll(/`([^`\n]+)`/gu)) {
      for (const word of span[1].split(/\s+/u)) tokens.push({ token: word, line: index + 1 });
    }
  });
  for (const fence of factsJsonFences(lines)) {
    for (let index = fence.first; index < fence.last; index += 1) {
      for (const value of lines[index].matchAll(/"fixture"\s*:\s*"((?:[^"\\]|\\.)*)"/gu)) {
        tokens.push({ token: value[1], line: index + 1 });
      }
      for (const value of lines[index].matchAll(/"prompt"\s*:\s*"((?:[^"\\]|\\.)*)"/gu)) {
        for (const word of value[1].split(/[\s=]+/u)) tokens.push({ token: word, line: index + 1 });
      }
    }
  }
  return tokens;
}

/** Lists the docs the named-path rule reads: the facts docs, the benchmark README and every behavior-benchmark scenario, which the facts walk skips. */
function collectFactsNamedPathFiles(root) {
  const files = collectFactsFiles(root);
  const seen = new Set(files.map((filePath) => path.resolve(filePath)));
  function add(absolutePath) {
    if (!fs.existsSync(absolutePath)) return;
    const resolved = path.resolve(absolutePath);
    if (seen.has(resolved)) return;
    seen.add(resolved);
    files.push(resolved);
  }
  add(path.resolve(root, FACTS_BENCHMARK_README));
  const hubRoot = path.resolve(root, FACTS_SKILL_ROOT);
  if (!fs.existsSync(hubRoot)) return files;
  // A benchmark package is found by its folder shape, so the package a later build
  // adds is read without editing this list.
  for (const entry of fs.readdirSync(hubRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const folder = path.resolve(hubRoot, entry.name, FACTS_SCENARIO_ROOT);
    if (!fs.existsSync(folder)) continue;
    for (const name of fs.readdirSync(folder).sort()) {
      if (name.endsWith('.md')) add(path.join(folder, name));
    }
  }
  return files;
}

/** Lists the committed key directory names under the benchmark key tree, so the rule rejects real key ids rather than every segment after `outcome-keys/`. */
function committedOutcomeKeyNames(root) {
  const keyRoot = path.resolve(root, OUTCOME_KEYS_ROOT);
  if (!fs.existsSync(keyRoot)) return [];
  return fs.readdirSync(keyRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

/** Reports whether a relative path is the benchmark key tree, a benchmark runner file or a machine run artifact under a specs evidence folder, which the outcome-key path rule skips. */
function isOutcomeKeyPathExcluded(relativePath) {
  if (relativePath === OUTCOME_KEYS_ROOT || relativePath.startsWith(`${OUTCOME_KEYS_ROOT}/`)) return true;
  if (OUTCOME_KEY_RUNNER_FILES.has(relativePath)) return true;
  if (!relativePath.startsWith(OUTCOME_KEY_EVIDENCE_ROOT)) return false;
  const segments = relativePath.split('/');
  const evidenceIndex = segments.indexOf(OUTCOME_KEY_EVIDENCE_SEGMENT);
  if (evidenceIndex === -1) return false;
  const artifactSegment = segments.slice(evidenceIndex + 1).find(
    (segment) => segment === OUTCOME_KEY_EVIDENCE_ARTIFACT_FOLDER
      || segment.endsWith(OUTCOME_KEY_EVIDENCE_ARTIFACT_SUFFIX),
  );
  if (artifactSegment !== undefined) return true;
  return OUTCOME_KEY_EVIDENCE_ARTIFACT_EXTENSIONS.has(path.extname(relativePath).toLowerCase());
}

/** Lists the Markdown, code and test files the outcome-key path rule reads, skipping installed dependencies, VCS state, the key tree itself, machine run artifacts under specs evidence folders and the benchmark runner files that compose the path at run time. */
function collectOutcomeKeyPathFiles(root) {
  const files = [];
  function walk(folder) {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      if (OUTCOME_KEY_SCAN_SKIP_DIRS.has(entry.name)) continue;
      const child = path.join(folder, entry.name);
      const relativePath = factsRelative(root, child);
      if (isOutcomeKeyPathExcluded(relativePath)) continue;
      if (entry.isDirectory()) {
        walk(child);
        continue;
      }
      if (!entry.isFile() || !OUTCOME_KEY_SCAN_EXTENSIONS.has(path.extname(entry.name))) continue;
      files.push(child);
    }
  }
  if (fs.existsSync(root)) walk(root);
  return files;
}

/** Reports each line that spells a literal committed outcome key path, because a subject that reads the file can echo the path and void its own run. */
function factsOutcomeKeyPathErrors(root) {
  const names = committedOutcomeKeyNames(root);
  if (names.length === 0) return [];
  const escaped = names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'));
  const literal = new RegExp(`outcome-keys/(?:${escaped.join('|')})(?![A-Za-z0-9_-])`, 'gu');
  const errors = [];
  for (const filePath of collectOutcomeKeyPathFiles(root)) {
    const relativeFile = factsRelative(root, filePath);
    const content = read(filePath);
    if (!content.includes('outcome-keys/')) continue;
    content.split(/\r?\n/u).forEach((line, index) => {
      for (const match of line.matchAll(literal)) {
        errors.push(
          `facts: ${relativeFile}:${index + 1}: ${OUTCOME_KEY_PATH_RULE} names literal key path `
            + `${match[0]}; write outcome-keys/<key_id>`,
        );
      }
    });
  }
  return errors;
}

/**
 * Reports whether a relative path absent from disk is present in the repository's git state: either
 * git tracks it (a file or a folder with tracked files under it) or git ignores it. A trailing
 * slash is kept so a folder ignore rule can match a path that is not on disk. A git failure counts
 * as absent.
 */
function factsNamedPathInGit(root, relativePath) {
  const tracked = spawnSync('git', ['ls-files', '--', relativePath], {
    cwd: root,
    encoding: 'utf8',
  });
  if (tracked.status === 0 && tracked.stdout.trim() !== '') return true;
  const ignored = spawnSync('git', ['check-ignore', '-q', '--', relativePath], {
    cwd: root,
    encoding: 'utf8',
  });
  return ignored.status === 0;
}

/**
 * Checks every path the facts docs, the benchmark README and the behavior-benchmark scenarios name,
 * so a doc that points at a moved or retired tree fails instead of sending an operator to a folder
 * that is gone.
 */
function factsNamedPathErrors(root) {
  const repositoryRoot = path.resolve(root);
  const hubRoot = path.resolve(root, FACTS_SKILL_ROOT);
  const errors = [];
  for (const filePath of collectFactsNamedPathFiles(root)) {
    const relativeFile = factsRelative(root, filePath);
    const hubRelative = relativeFile === FACTS_BENCHMARK_README;
    for (const { token: rawToken, line } of factsNamedPathTokens(read(filePath).split(/\r?\n/u))) {
      const token = rawToken.replace(FACTS_NAMED_PATH_TRAILING_PUNCTUATION, '');
      if (token === '') continue;
      const repositoryToken = FACTS_NAMED_PATH_PREFIXES.some((prefix) => token.startsWith(prefix));
      const hubToken = !repositoryToken && hubRelative && token.startsWith(FACTS_NAMED_PATH_HUB_PREFIX);
      if (!repositoryToken && !hubToken) continue;
      const named = factsNamedPathCut(token);
      if (named === '' || factsNamedPathExempt(named)) continue;
      const target = named.replace(FACTS_NAMED_PATH_LINE_RANGE, '');
      const baseRoot = hubToken ? hubRoot : repositoryRoot;
      if (fs.existsSync(path.resolve(baseRoot, target))) continue;
      if (factsNamedPathInGit(baseRoot, target)) continue;
      errors.push(`facts: ${relativeFile}:${line} names missing path ${token}`);
    }
  }
  return errors;
}

/** Checks the facts docs under a root for executor-count, file-reference, routing, gate-status, library-wiring, verified-by marker, include marker, claim-span, named-path and outcome-key path literal drift; returns `{ errors }`, or `{ fatal }` when the executor kinds cannot be parsed. */
function runFacts(root = REPO_ROOT) {
  const executorConfigPath = path.resolve(root, FACTS_EXECUTOR_CONFIG);
  const kindCount = executorKindCount(executorConfigPath);
  if (kindCount === null) {
    return {
      fatal: `check-documentation-drift.cjs: cannot parse EXECUTOR_KINDS in ${factsRelative(root, executorConfigPath)}`,
      errors: [],
    };
  }
  const baseNames = buildFactsBaseNameSet(root);
  const errors = factsGateStatusErrors(root);
  errors.push(...factsWiringErrors(root));
  errors.push(...factsVerifiedByErrors(root));
  errors.push(...factsIncludeErrors(root));
  errors.push(...factsClaimErrors(root));
  errors.push(...factsNamedPathErrors(root));
  errors.push(...factsOutcomeKeyPathErrors(root));
  for (const filePath of collectFactsFiles(root)) {
    const relativeFile = factsRelative(root, filePath);
    const lines = read(filePath).split(/\r?\n/u);
    errors.push(...factsExecutorCountErrors(lines, relativeFile, kindCount));
    errors.push(...factsFileErrors(lines, filePath, root, baseNames));
    const basename = path.basename(filePath);
    if (basename === 'research.md' || basename === 'review.md') {
      errors.push(...factsRoutingErrors(lines, relativeFile));
    }
  }
  return { errors };
}

/** Checks registry packets against disk and the hub index, the report index against its folders and local links, honoring the mismatch and scope flags; returns the counts and the errors found. */
function runChecks(args) {
  const errors = [];
  const registry = JSON.parse(read(REGISTRY_PATH));
  if (args.mismatch) registry.modes.push({ packet: '__deliberately_missing_packet__' });
  const counts = registryCounts(registry);
  for (const packet of counts.packets) {
    if (!fs.existsSync(path.join(SKILL_ROOT, packet))) errors.push(`registry packet missing: ${packet}`);
    if (!read(HUB_README).includes(`${packet}/`)) errors.push(`registry packet absent from hub index: ${packet}`);
  }
  const packetsOnDisk = packetFolderCount();
  if (counts.families !== packetsOnDisk) {
    errors.push(`family count mismatch: registry ${counts.families}, packets on disk ${packetsOnDisk}`);
  }
  if (!args.linksOnly) {
    const folders = reportFolders();
    let indexed = indexedReportFolders();
    if (args.reportMismatch) indexed = indexed.slice(1);
    if (JSON.stringify(folders) !== JSON.stringify(indexed)) errors.push(`report index mismatch: folders=${JSON.stringify(folders)} index=${JSON.stringify(indexed)}`);
  }
  if (!args.reportsOnly) {
    const links = localLinkFailures();
    if (links.length) errors.push(...links);
  }
  return { counts, errors };
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const root = args.factsRoot ? path.resolve(args.factsRoot) : REPO_ROOT;
  // The inventory is a read of the source tree alone, so it reports even when a
  // facts rule would refuse the run over a doc or a config it cannot parse.
  if (args.wiring) {
    process.stdout.write(`${JSON.stringify({ domains: libraryWiring(root) }, null, 2)}\n`);
    return 0;
  }
  // The claim table is that same source read, so it prints even when a doc stating one
  // of these numbers has drifted.
  if (args.claims) {
    const claims = Object.fromEntries(factClaimCounts(root));
    process.stdout.write(`${JSON.stringify({ claims }, null, 2)}\n`);
    return 0;
  }
  // A fix run is the write half of the include rule, so the facts run itself
  // stays read-only and reports the drift this one repairs.
  if (args.fix) {
    const fixes = applyIncludeFixes(root);
    process.stdout.write(`${JSON.stringify({ written: fixes.written, errors: fixes.errors }, null, 2)}\n`);
    return fixes.errors.length === 0 ? 0 : 1;
  }
  const facts = runFacts(root);
  if (facts.fatal) {
    process.stderr.write(`${facts.fatal}\n`);
    return 2;
  }
  if (args.facts) {
    const factsResult = { errors: facts.errors };
    process.stdout.write(`${JSON.stringify(factsResult, null, 2)}\n`);
    return factsResult.errors.length === 0 ? 0 : 1;
  }
  const result = runChecks(args);
  result.errors.push(...facts.errors);
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  return result.errors.length === 0 ? 0 : 1;
}

if (require.main === module) process.exitCode = main();

module.exports = {
  indexedReportFolders,
  libraryWiring,
  localLinkFailures,
  registryCounts,
  reportFolders,
  runChecks,
  runFacts,
  scanMarkers,
  verifiedByErrors,
};
