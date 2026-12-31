// ───────────────────────────────────────────────────────────────────
// MODULE: Compiled-Route Resources Tests
// ───────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');

const { resolverPathFor } = require('../lib/compiled-route-layout.cjs');
const { resourcesForRoute } = require('../lib/compiled-route-resources.cjs');

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const SKILLS_ROOT = path.join(REPO_ROOT, '.skilled', 'skills');
const { loadSurfaceRouter } = require(path.join(SKILLS_ROOT, 'sk-code', 'sk-code-skilled', 'assets', 'scripts', 'router-replay-lib.cjs'));
const {
  parseScenario,
  walkScenarioFiles,
} = require(path.join(SKILLS_ROOT, 'sk-doc', 'sk-create-skill', 'scripts', 'validate-compiled-routing-scenarios.cjs'));

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const FRONT_DOOR = path.join(REPO_ROOT, '.skilled', 'bin', 'compiled-route.cjs');
const HUBS = [
  'mcp-browser-use',
  'mcp-tooling',
  'sk-code',
  'sk-design',
  'sk-doc',
  'system-cli-orchestration',
  'system-deep-loop',
  'system-skilled-bots',
];
const README_PROMPT = 'write a readme for the new scripts folder';
const README_RESOURCES = [
  '.skilled/skills/sk-doc/sk-create-readme/references/README.md',
  '.skilled/skills/sk-doc/sk-create-readme/assets/readme-template.md',
];
const SK_CODE_ALWAYS = [
  '.skilled/skills/sk-code/shared/references/stack-detection.md',
  '.skilled/skills/sk-code/shared/references/phase-detection.md',
  '.skilled/skills/sk-code/shared/references/universal/code-quality-standards.md',
];

// Prompts that hold two tasks of one packet, where the weaker task scores more than
// one point below the stronger one. Every hub whose map gives one packet several rows
// has at least one prompt here, and the files are the ones the weaker task needs.
const TWO_TASKS_IN_ONE_PACKET = [
  {
    hub: 'mcp-browser-use',
    prompt: 'run a lighthouse audit on localhost:3000 and check the console errors and network requests in devtools',
    mode: 'mcp-chrome-devtools',
    weaker: [
      'mcp-chrome-devtools/references/feature-catalog-mcp-parallel-instances-lighthouse-and-performance-trace.md',
      'mcp-chrome-devtools/assets/utcp-chrome-devtools-manuals.md',
    ],
  },
  {
    hub: 'sk-code',
    prompt: 'implement a new module that creates the feature flags in src/lib/flags.ts',
    mode: 'sk-code-skilled',
    weaker: [
      'sk-code-skilled/references/typescript/style-guide/overview-strict-and-naming.md',
      'sk-code-skilled/references/typescript/style-guide/formatting-imports-and-coexistence.md',
      'sk-code-skilled/references/typescript/quality-standards/overview-and-type-system.md',
      'sk-code-skilled/references/typescript/quality-standards/tsdoc-errors-and-async.md',
      'sk-code-skilled/references/typescript/quality-standards/tsconfig-and-modules.md',
      'sk-code-skilled/references/typescript/quick-reference/template-naming-and-types.md',
      'sk-code-skilled/references/typescript/quick-reference/imports-errors-and-tsconfig.md',
    ],
  },
  {
    // The weaker row holds shared files only, so no packet name ties it to the route.
    hub: 'sk-code',
    prompt: 'implement and create a new feature module in src/lib/queue.ts, then debug the failing test',
    mode: 'sk-code-skilled',
    weaker: ['shared/references/workflow-debug.md', 'shared/references/universal/root-cause-and-debugging.md'],
  },
  {
    hub: 'sk-doc',
    prompt: 'add README.md, CONTRIBUTING.md and SECURITY.md to the repo root',
    mode: 'sk-create-readme',
    weaker: [
      'sk-create-readme/assets/contributing-template.md',
      'sk-create-readme/assets/security-policy-template.md',
    ],
  },
  {
    // Two modes share this packet, and the words of the plain skill mode score higher.
    hub: 'sk-doc',
    prompt: 'package a new capability module for db backups as a parent hub',
    mode: 'sk-create-skill-parent',
    weaker: [
      'sk-create-skill/references/parent-skill/parent-skills-nested-packets.md',
      'sk-create-skill/references/parent-skill/parent-hub-router-schema.md',
      'sk-create-skill/assets/parent-skill/parent-skill-hub-template.md',
      'sk-create-skill/assets/parent-skill/parent-skill-registry-template.json',
      'sk-create-skill/assets/parent-skill/parent-skill-hub-router-template.json',
      'sk-create-skill/assets/parent-skill/parent-skill-root-router-template.md',
    ],
  },
];

// Prompts in which a keyword of another language occurs only inside a longer word. The
// folder holds the files that word would add. A prompt without any other pick for the
// chosen mode gets no list at all.
const KEYWORD_INSIDE_A_LONGER_WORD = [
  {
    prompt: 'implement and create a robust feature module, i trust the frustrating tests',
    folder: 'sk-code-skilled/references/rust/',
    hasList: true,
  },
  {
    prompt: 'in python add a docstring to load.py that explains config.json',
    folder: 'sk-code-skilled/references/javascript/',
    hasList: true,
  },
  {
    prompt: 'debug the broken failing stack trace of the export, file is out.tsv',
    folder: 'sk-code-skilled/references/typescript/',
    hasList: false,
  },
  // Here the scores are close, so the language intent would be taken without a check.
  {
    prompt: 'implement the trust store check',
    folder: 'sk-code-skilled/references/rust/',
    hasList: true,
  },
  {
    prompt: 'fix the frustrating flaky test in lib/a.py',
    folder: 'sk-code-skilled/references/rust/',
    hasList: true,
  },
  {
    prompt: 'implement a config.json loader in python',
    folder: 'sk-code-skilled/references/javascript/',
    hasList: true,
  },
  // Here the longer word starts with the language name.
  {
    prompt: 'implement and create the feature module, the old one is rusty',
    folder: 'sk-code-skilled/references/rust/',
    hasList: true,
  },
  {
    prompt: 'implement a vanilla json parser',
    folder: 'sk-code-skilled/references/javascript/',
    hasList: true,
  },
];

// Prompts in which a longer word does name the task or the language, with a file its
// row adds.
const KEYWORD_THAT_NAMES_THE_TASK = [
  { prompt: 'fix the eslint errors in lib/a.ts', file: 'shared/references/universal/rule-overrides.md' },
  { prompt: 'implement the trust store check in rust', file: 'sk-code-skilled/references/rust/style-guide/overview-and-file-header.md' },
  // No file of a language belongs to the frontend surface, so its name raises no doubt.
  { prompt: 'fix the responsive layout in src/Hero.jsx', file: 'sk-code-frontend/references/web-layout-and-sizing.md' },
  { prompt: 'implement a parser in python3', file: 'sk-code-skilled/references/python/quality-standards.md' },
];

// A language keyword inside a joined or unknown word. Some of these name the language
// and some do not, so a list could miss files or hold a whole set too many.
const LANGUAGE_IN_DOUBT = [
  'implement the TypeScriptParser module',
  'debug the failing PythonRunner module',
  'debug the broken JavaScriptEngine module',
  'implement the RustBackend module',
  'implement the RobustPythonRunner module',
  'implement the parseBashOutput module',
  'fix the broken PYTHONPATH in the test module',
  'implement the module that rustfmt rejects',
  'debug the broken a.pyx module',
  'implement and create a feature module, the test was bashed out quickly',
  'implement the module that Wasim asked for',
  'implement a rustyline prompt in the runtime',
];

// Rows whose prompt gets a mode while the ROUTER.md map picks nothing for it: the
// map has no review intent. Any other routed row without a list means a map lost a
// pick.
const ROUTED_WITHOUT_LIST = ['CB-CR-001', 'CB-CR-004'];

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

// Compiled routing is default-on; an operator's shell with the flag off would
// turn every answer into the same legacy sentinel.
delete process.env.SPECKIT_COMPILED_ROUTING;

function run(args, { input, preload } = {}) {
  const env = { ...process.env };
  delete env.SPECKIT_COMPILED_ROUTING_DEBUG;
  const nodeArgs = preload ? ['--require', preload] : [];
  return spawnSync(process.execPath, [...nodeArgs, FRONT_DOOR, ...args], { encoding: 'utf8', env, input });
}

function routeOf(result) {
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function withTempDir(body) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'compiled-route-resources-'));
  try {
    return body(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. TESTS
// ─────────────────────────────────────────────────────────────────────────────

test('names exactly the files the map picks for a readme request', () => {
  const route = routeOf(run(['--hub', 'sk-doc', '--prompt', README_PROMPT]));
  assert.deepEqual(route.resources, README_RESOURCES);
  for (const resource of route.resources) assert.ok(fs.existsSync(path.join(REPO_ROOT, resource)), resource);
});

test('puts the always-loaded files first and leaves out a surface that was not chosen', () => {
  const route = routeOf(run(['--hub', 'sk-code', '--prompt', 'implement retry logic in runtime/lib/fanout.ts']));
  assert.deepEqual(route.targets.map((target) => target.packetId), ['sk-code-skilled']);
  assert.deepEqual(route.resources.slice(0, SK_CODE_ALWAYS.length), SK_CODE_ALWAYS);
  assert.ok(route.resources.some((resource) => resource.includes('/sk-code-skilled/references/typescript/')));
  assert.deepEqual(route.resources.filter((resource) => resource.includes('/sk-code-frontend/')), []);
});

test('keeps the files of a weaker task that belongs to a chosen packet', () => {
  for (const { hub, prompt, mode, weaker } of TWO_TASKS_IN_ONE_PACKET) {
    const route = routeOf(run(['--hub', hub, '--prompt', prompt]));
    assert.deepEqual(route.targets.map((target) => target.workflowMode), [mode], prompt);
    const missed = weaker.filter((file) => !(route.resources || []).includes(`.skilled/skills/${hub}/${file}`));
    assert.deepEqual(missed, [], prompt);
  }
});

test('has a two-task prompt for every hub whose map gives one packet several rows', () => {
  const hubsWithSharedPacket = HUBS.filter((hub) => {
    const { resourceMap } = loadSurfaceRouter(path.join(SKILLS_ROOT, hub));
    const packets = Object.values(resourceMap).map((row) => row[0].split('/')[0]);
    return new Set(packets).size < packets.length;
  });
  assert.deepEqual([...new Set(TWO_TASKS_IN_ONE_PACKET.map((row) => row.hub))], hubsWithSharedPacket);
});

test('leaves out a weaker row that also serves a packet that was not chosen', () => {
  // The words "all templates" also fire the row that lists the whole hub.
  const prompt = 'create a readme, readme.md front-page overview using all templates';
  assert.deepEqual(routeOf(run(['--hub', 'sk-doc', '--prompt', prompt])).resources, README_RESOURCES);
});

test('leaves out a language that occurs only inside a longer word', () => {
  for (const { prompt, folder, hasList } of KEYWORD_INSIDE_A_LONGER_WORD) {
    const route = routeOf(run(['--hub', 'sk-code', '--prompt', prompt]));
    assert.deepEqual(route.targets.map((target) => target.workflowMode), ['sk-code-skilled'], prompt);
    const added = (route.resources || []).filter((file) => file.startsWith(`.skilled/skills/sk-code/${folder}`));
    assert.deepEqual(added, [], prompt);
    assert.equal('resources' in route, hasList, prompt);
  }
});

test('gives no list when only an unknown word holds the language', () => {
  for (const prompt of LANGUAGE_IN_DOUBT) {
    const route = routeOf(run(['--hub', 'sk-code', '--prompt', prompt]));
    assert.equal(route.action, 'route', prompt);
    assert.equal('resources' in route, false, prompt);
  }
});

test('keeps the files of a keyword that names the task or the language', () => {
  for (const { prompt, file } of KEYWORD_THAT_NAMES_THE_TASK) {
    const { resources = [] } = routeOf(run(['--hub', 'sk-code', '--prompt', prompt]));
    assert.ok(resources.includes(`.skilled/skills/sk-code/${file}`), prompt);
  }
});

test('gives no list when it holds files of the packet but none of the chosen mode', () => {
  const target = { packetId: 'sk-create-skill', skillId: 'sk-doc' };
  const routeTo = (workflowMode) => ({ action: 'route', targets: [{ ...target, workflowMode }] });
  const prompt = 'create a new skill for database backups';
  assert.ok(resourcesForRoute('sk-doc', prompt, routeTo('sk-create-skill')).length > 0);
  assert.equal(resourcesForRoute('sk-doc', prompt, routeTo('sk-create-skill-parent')), null);
});

test('leaves the key out when the map has no pick for a chosen mode and when the prompt defers', () => {
  const review = routeOf(run(['--hub', 'sk-code', '--prompt', 'review the last commit for bugs']));
  assert.equal(review.action, 'route');
  assert.equal('resources' in review, false);

  const crash = 'fix the crash in .skilled/bin/compiled-route.cjs when the prompt file is empty';
  const deferred = routeOf(run(['--hub', 'sk-code', '--prompt', crash]));
  assert.equal(deferred.action, 'defer');
  assert.equal('resources' in deferred, false);
});

test('keeps the plain decision when the map names no usable file or a library cannot load', () => {
  const args = ['--hub', 'sk-doc', '--prompt', README_PROMPT];
  const { resources, ...plain } = routeOf(run(args));
  assert.deepEqual(resources, README_RESOURCES);
  const plainStdout = `${JSON.stringify(plain)}\n`;

  // The fault is injected into the child alone, so the shipped ROUTER.md and
  // libraries stay untouched while other suites read them.
  const mapNames = (entry) => `
      const fs = require('fs');
      const read = fs.readFileSync;
      fs.readFileSync = (file, ...rest) => {
        const out = read(file, ...rest);
        if (!String(file).endsWith('sk-doc/ROUTER.md')) return out;
        process.stderr.write('fault injected');
        return String(out).replaceAll('"sk-create-readme/assets/readme-template.md"', '"${entry}"');
      };`;
  const faults = {
    'missing-file.cjs': mapNames('sk-create-readme/assets/removed-template.md'),
    'folder.cjs': mapNames('sk-create-readme/assets'),
    'outside-the-skill.cjs': mapNames('../../../AGENTS.md'),
    'outside-through-a-packet.cjs': mapNames('sk-create-readme/../../../../AGENTS.md'),
    'absolute-path.cjs': mapNames('/sk-create-readme/assets/readme-template.md'),
    'broken-library.cjs': `
      const Module = require('module');
      const load = Module._load;
      Module._load = (request, ...rest) => {
        if (!String(request).endsWith('leaf-route-replay.cjs')) return load(request, ...rest);
        process.stderr.write('fault injected');
        throw new Error('library is gone');
      };`,
  };
  withTempDir((dir) => {
    for (const [name, source] of Object.entries(faults)) {
      const preload = path.join(dir, name);
      fs.writeFileSync(preload, source);
      const result = run(args, { preload });
      assert.equal(result.status, 0, name);
      assert.match(result.stderr, /fault injected/, `${name} must reach the command`);
      assert.equal(result.stdout, plainStdout, name);
    }
  });
});

test('never misses a file a playbook row expects, and is silent only on the known rows', () => {
  const { resolveRoute } = require(resolverPathFor(path.join(REPO_ROOT, '.skilled', 'bin', 'lib', 'compiled-routing')));
  const silent = [];
  for (const hub of HUBS) {
    let listed = 0;
    for (const file of walkScenarioFiles(path.join(SKILLS_ROOT, hub, 'manual-testing-playbook'))) {
      const row = parseScenario(file);
      if (!row.ok || !row.prompt || !row.expectedResources || row.expectedResources.length === 0) continue;
      const route = resolveRoute(hub, row.prompt, {});
      const resources = resourcesForRoute(hub, row.prompt, route);
      if (!resources) {
        if (route.action === 'route') silent.push(row.id);
        continue;
      }
      listed += 1;
      const missed = row.expectedResources.filter((expected) => !resources.includes(`.skilled/skills/${hub}/${expected}`));
      assert.deepEqual(missed, [], `${hub} ${row.id} misses an expected file`);
    }
    assert.ok(listed > 0, `${hub} must hold at least one row that gets a list`);
  }
  assert.deepEqual(silent.sort(), ROUTED_WITHOUT_LIST, 'routed rows whose map picks no file for a chosen mode');
});

test('gives the same bytes for a prompt from argv, stdin and a file', () => {
  withTempDir((dir) => {
    const file = path.join(dir, 'task.txt');
    fs.writeFileSync(file, README_PROMPT);
    const fromArgv = run(['--hub', 'sk-doc', '--prompt', README_PROMPT]);
    const fromStdin = run(['--hub', 'sk-doc', '--prompt-stdin'], { input: README_PROMPT });
    const fromFile = run(['--hub', 'sk-doc', '--prompt-file', file]);
    assert.deepEqual(routeOf(fromArgv).resources, README_RESOURCES);
    assert.equal(fromStdin.stdout, fromArgv.stdout);
    assert.equal(fromFile.stdout, fromArgv.stdout);
  });
});
