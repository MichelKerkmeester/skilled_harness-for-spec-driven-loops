// ───────────────────────────────────────────────────────────────────
// MODULE: Documentation Facts Drift
// ───────────────────────────────────────────────────────────────────
//
// Proves the facts check compares the scanned docs against the repository
// facts they describe: the executor-kind count, named files that must exist,
// the routing flags against the workflow flag surface table, the `Wired`
// column of the library table against the wiring trace, each
// `verified-by` marker against the script its fence runs, each `include`
// marker against the declaration or line span it quotes, every countable-fact
// span against the count its key names, every path a facts doc, the
// benchmark README or a behavior-benchmark scenario names, and every literal
// committed outcome key path in Markdown, code and test files outside the key
// tree, machine run artifacts under specs evidence folders and benchmark runner files.
// Facts cases build a fixture root and spawn the real script with --facts, so
// the tested surface is the CLI the operator runs. The packet-count case spawns the
// same CLI with --mismatch, and the live-tree case records the state the later
// documentation fixes must reach. The marker case calls the exported
// `scanMarkers` directly, because no flag reaches that shared helper. The wiring
// cases build a library tree under a fixture root and read the --wiring
// inventory, one of them naming the computed require path the trace cannot follow.
// The --fix cases run the write half of the include rule and read the doc back,
// because a repair is only proven by the bytes it leaves behind. The --claims case
// reads the counter table a marked span has to match.

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));
// tests/unit -> runtime -> skill root -> repository root.
const SKILL = resolve(here, '..', '..', '..');
const REPO = resolve(here, '..', '..', '..', '..', '..', '..');
const SCRIPT = join(SKILL, 'runtime', 'scripts', 'check-documentation-drift.cjs');
const requireScript = createRequire(import.meta.url);
const { scanMarkers } = requireScript(SCRIPT) as {
  scanMarkers: (lines: string[]) => Marker[];
};

const EXECUTOR_CONFIG_REL = '.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts';
const GATE_MAP_REL = '.skilled/skills/system-deep-loop/runtime/scripts/doc-gate-status.json';
const CONVERGENCE_SCRIPT_REL = '.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs';
const CONVERGENCE_DOC_REL = '.skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md';
const WIRING_SCRIPT_REL = '.skilled/skills/system-deep-loop/runtime/scripts/wiring-entry.cjs';
const WIRING_LIB_REL = '.skilled/skills/system-deep-loop/runtime/lib';
const LIB_README_REL = `${WIRING_LIB_REL}/README.md`;
const VERIFIED_SCRIPT_REL = '.skilled/skills/system-deep-loop/deep-research/scripts/verified-run.cjs';
const VERIFIED_DOC_REL = '.skilled/skills/system-deep-loop/deep-research/verified-by.md';
const VERIFIED_FENCE_COMMAND = `node ${VERIFIED_SCRIPT_REL}`;
const NAMED_PATH_DOC_REL = '.skilled/skills/system-deep-loop/deep-research/named-paths.md';
const NAMED_PATH_SCENARIO_REL =
  '.skilled/skills/system-deep-loop/deep-research/behavior-benchmark/scenarios/RSB-900-missing-scenario.md';
const INCLUDE_SOURCE_REL = '.skilled/skills/system-deep-loop/runtime/lib/deep-loop/include-source.ts';
const INCLUDE_DOC_REL = '.skilled/skills/system-deep-loop/runtime/references/state-format.md';
const CLAIM_DOC_REL = '.skilled/skills/system-deep-loop/deep-research/count-claims.md';
const MODE_REGISTRY_REL = '.skilled/skills/system-deep-loop/mode-registry.json';
const OUTCOME_KEYS_REL =
  '.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-keys';
const OUTCOME_KEY_SAMPLE_ID = 'ofx-sample-999';
const OUTCOME_KEY_DOC_REL = 'specs/example/outcome-key-paths.md';
const OUTCOME_KEY_BENCHMARK_RUNNER_REL =
  '.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs';
const OUTCOME_KEY_BENCHMARK_SCORER_REL =
  '.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-score.cjs';
const OUTCOME_KEY_BENCHMARK_TEST_DOC_REL =
  '.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/fixtures/leak-note.md';
const INCLUDE_SOURCE = [
  'export interface IncludeSample {',
  '  name: string;',
  '  count: number;',
  '}',
  '',
].join('\n');
// The declaration without its trailing blank line is the body a marker quotes.
const INCLUDE_BODY = INCLUDE_SOURCE.trimEnd().split('\n');
// The library table reports no wiring until it grows the column, which the live
// case allows for and every fixture case writes out in full.
const WIRING_COLUMN_GAP = `facts: ${LIB_README_REL} has no Wired column`;
// The stale trees the documentation cleanup rewrites are still named on the live
// tree, so the live case names each recording it allows and fails on anything else.
const NAMED_PATH_DRIFT_PREFIXES = [
  'benchmark/compiled-routing/',
  '.opencode/specs/deep-loops/033-deep-loop-behavior-benchmarks/',
  '.opencode/specs/system-deep-loop/z_archive/006-deep-skill-evolution/',
  '.skilled/skills/system-spec-kit/runtime/lib/deep-loop/README.md',
  '.skilled/skills/system-deep-loop/deep-research/scripts/tests/fixtures/interrupted-session/',
];

const SPAWN_TIMEOUT_MS = 120_000;

const THREE_KIND_CONFIG = [
  'export const EXECUTOR_KINDS = [',
  "  'native',",
  "  'cli-codex',",
  "  'cli-pi',",
  '] as const;',
  '',
].join('\n');

type SpawnResult = {
  status: number | null;
  stdout: string;
  stderr: string;
};

type FactsPayload = {
  errors: string[];
};

type ChecksPayload = {
  counts: { families: number };
  errors: string[];
};

type WiringEntry = {
  domain: string;
  wired: boolean;
  caller: string | null;
};

type WiringPayload = {
  domains: WiringEntry[];
};

type FixPayload = {
  written: string[];
  errors: string[];
};

type ClaimsPayload = {
  claims: Record<string, number | null>;
};

type MarkerFence = {
  open: number;
  close: number | null;
  lang: string;
  bodyStart: number;
  bodyEnd: number;
};

type Marker = {
  kind: string;
  value: string;
  line: number;
  fence: MarkerFence | null;
};

// Spawn with an argv array, so a flag reaches the process as data rather than
// shell syntax.
function spawnScript(args: string[], env: NodeJS.ProcessEnv = process.env): SpawnResult {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: REPO,
    encoding: 'utf8',
    timeout: SPAWN_TIMEOUT_MS,
    env,
  });
  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
}

function runFacts(root: string): SpawnResult {
  return spawnScript(['--facts', `--facts-root=${root}`], { ...process.env });
}

function runFactsOnLiveTree(): SpawnResult {
  return spawnScript(['--facts'], { ...process.env });
}

function runWiring(root: string): SpawnResult {
  return spawnScript(['--wiring', `--facts-root=${root}`], { ...process.env });
}

function runFix(root: string): SpawnResult {
  return spawnScript(['--fix', `--facts-root=${root}`], { ...process.env });
}

function runClaims(root: string): SpawnResult {
  return spawnScript(['--claims', `--facts-root=${root}`], { ...process.env });
}

function factsErrors(result: SpawnResult): string[] {
  const payload = JSON.parse(result.stdout.trim()) as FactsPayload;
  return payload.errors;
}

function checksPayload(result: SpawnResult): ChecksPayload {
  // An uncaught throw in the script also exits 1, with its stack on stderr and nothing
  // on stdout. Naming that case keeps the failure from reading as a bare JSON error.
  if (result.stdout.trim() === '') {
    throw new Error(`check-documentation-drift.cjs printed no JSON (status ${result.status}): ${result.stderr}`);
  }
  return JSON.parse(result.stdout.trim()) as ChecksPayload;
}

function wiringPayload(result: SpawnResult): WiringPayload {
  return JSON.parse(result.stdout.trim()) as WiringPayload;
}

function fixPayload(result: SpawnResult): FixPayload {
  return JSON.parse(result.stdout.trim()) as FixPayload;
}

function claimsPayload(result: SpawnResult): ClaimsPayload {
  return JSON.parse(result.stdout.trim()) as ClaimsPayload;
}

function writeFixture(root: string, files: Record<string, string>): void {
  for (const [relative, content] of Object.entries(files)) {
    const absolute = join(root, ...relative.split('/'));
    mkdirSync(dirname(absolute), { recursive: true });
    writeFileSync(absolute, content, 'utf8');
  }
}

function readFixture(root: string, relative: string): string {
  return readFileSync(join(root, ...relative.split('/')), 'utf8');
}

function withFixture(files: Record<string, string>, run: (root: string) => void): void {
  const root = mkdtempSync(join(tmpdir(), 'doc-facts-'));
  try {
    writeFixture(root, { [EXECUTOR_CONFIG_REL]: THREE_KIND_CONFIG, ...files });
    run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function gitFixture(root: string, args: string[]): void {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed: ${result.stderr}`);
  }
}

function gateStatusMap(status: 'live' | 'spec-only', doc = CONVERGENCE_DOC_REL): string {
  return `${JSON.stringify({
    gates: {
      fixCompletenessReplayGate: {
        doc,
        marker: 'GATE STATUS',
        status,
      },
    },
  }, null, 2)}\n`;
}

function convergenceScript(gateIds: string[]): string {
  return [
    "'use strict';",
    '',
    'const gates = {',
    ...gateIds.map((gateId) => `  ${gateId}: { pass: true },`),
    '};',
    '',
    'module.exports = { gates };',
    '',
  ].join('\n');
}

function libraryTable(rows: string[]): string {
  return [
    '# runtime/ Library',
    '',
    '| Domain | Purpose | Wired |',
    '|--------|---------|-------|',
    ...rows,
    '',
  ].join('\n');
}

function verifiedByDoc(marker: string, body: string[]): string {
  return [marker, '```bash', ...body, '```', ''].join('\n');
}

function includeDoc(marker: string, body: string[]): string {
  return ['# State Format', '', marker, '```typescript', ...body, '```', ''].join('\n');
}

function claimSpan(key: string, stated: string): string {
  return `<!-- n: ${key} -->${stated}<!-- /n -->`;
}

function claimDoc(span: string): string {
  return ['# Counts', '', `The source holds ${span} today.`, ''].join('\n');
}

// The shared fixture writes the executor config under lib/deep-loop, so that folder is
// one of the domains a claim counts.
function libDomainFixtures(count: number): Record<string, string> {
  const files: Record<string, string> = {};
  for (let index = 1; index < count; index += 1) {
    files[`${WIRING_LIB_REL}/extra-${String(index).padStart(2, '0')}/index.ts`] =
      `export const extra${index} = true;\n`;
  }
  return files;
}

describe('check-documentation-drift.cjs --facts', () => {
  it('reports a wrong executor-kind count and names the doc and line', () => {
    withFixture(
      {
        '.skilled/skills/system-deep-loop/deep-research/kinds.md':
          'Intro\n\nfour executor kinds are supported.\n',
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toContain(
          'facts: .skilled/skills/system-deep-loop/deep-research/kinds.md:3: '
            + 'states four executor kinds, EXECUTOR_KINDS lists 3',
        );
      },
    );
  });

  it('accepts a matching executor-kind count', () => {
    withFixture(
      {
        '.skilled/skills/system-deep-loop/deep-research/kinds.md':
          'Intro\n\nthree executor kinds are supported.\n',
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(0);
        expect(factsErrors(result)).toEqual([]);
      },
    );
  });

  it('reports a named file that does not exist and names the token', () => {
    withFixture(
      {
        '.skilled/skills/system-deep-loop/deep-research/missing.md':
          'Run scripts/missing-thing.cjs now.\n',
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toContain(
          'facts: .skilled/skills/system-deep-loop/deep-research/missing.md:1: '
            + 'names scripts/missing-thing.cjs, which does not exist',
        );
      },
    );
  });

  it('accepts a named file that exists', () => {
    withFixture(
      {
        '.skilled/skills/system-deep-loop/deep-research/scripts/present.cjs': '// present\n',
        '.skilled/skills/system-deep-loop/deep-research/present.md':
          'Uses scripts/present.cjs.\n',
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(0);
        expect(factsErrors(result)).toEqual([]);
      },
    );
  });

  it('reports only the missing member of a brace list', () => {
    withFixture(
      {
        '.skilled/skills/system-deep-loop/deep-research/scripts/present.cjs': '// present\n',
        '.skilled/skills/system-deep-loop/deep-research/brace.md':
          'Uses scripts/{present,missing}.cjs.\n',
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        const errors = factsErrors(result);
        expect(errors).toEqual([
          'facts: .skilled/skills/system-deep-loop/deep-research/brace.md:1: '
            + 'names scripts/missing.cjs, which does not exist',
        ]);
      },
    );
  });

  it('reports routing flags that differ from the workflow flag surface table', () => {
    const research = [
      '# Research',
      '',
      '## Mode Routing',
      '',
      '1. Run `--alpha` for the alpha route.',
      '',
      '## Workflow Flag Surface',
      '',
      '| Flag | Meaning |',
      '| --- | --- |',
      '| `--alpha` | Alpha route. |',
      '| `--beta` | Beta route. |',
      '',
    ].join('\n');
    withFixture(
      { '.skilled/commands/deep/research.md': research },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        const errors = factsErrors(result);
        expect(errors).toHaveLength(1);
        expect(errors[0]).toContain('facts: .skilled/commands/deep/research.md:3: ');
        expect(errors[0]).toContain('routing step flags differ from the Workflow Flag Surface table');
        expect(errors[0]).toContain('only in routing []');
        expect(errors[0]).toContain('only in table ["--beta"]');
      },
    );
  });

  it('accepts a routing list that holds no flag', () => {
    const research = [
      '# Research',
      '',
      '## Mode Routing',
      '',
      '1. Ask the operator to choose a route.',
      '',
      '## Workflow Flag Surface',
      '',
      '| Flag | Meaning |',
      '| --- | --- |',
      '| `--alpha` | Alpha route. |',
      '',
    ].join('\n');
    withFixture(
      { '.skilled/commands/deep/research.md': research },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(0);
        expect(factsErrors(result)).toEqual([]);
      },
    );
  });

  it('reports a doc that calls a present gate spec-only and names the doc and line', () => {
    withFixture(
      {
        [GATE_MAP_REL]: gateStatusMap('spec-only'),
        [CONVERGENCE_SCRIPT_REL]: convergenceScript(['fixCompletenessReplayGate']),
        [CONVERGENCE_DOC_REL]:
          '# Convergence\n\n> **GATE STATUS: SPEC ONLY.** `fixCompletenessReplayGate` is not applied yet.\n',
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toContain(
          `facts: ${CONVERGENCE_DOC_REL}:3: calls fixCompletenessReplayGate spec-only, `
            + 'but convergence.cjs defines the gate',
        );
      },
    );
  });

  it('reports a doc that calls a missing gate live and names the doc and line', () => {
    withFixture(
      {
        [GATE_MAP_REL]: gateStatusMap('live'),
        [CONVERGENCE_SCRIPT_REL]: convergenceScript(['convergenceGate']),
        [CONVERGENCE_DOC_REL]:
          '# Convergence\n\n> **GATE STATUS: LIVE.** `fixCompletenessReplayGate` vetoes STOP.\n',
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toContain(
          `facts: ${CONVERGENCE_DOC_REL}:3: calls fixCompletenessReplayGate live, `
            + 'but convergence.cjs does not define the gate',
        );
      },
    );
  });

  it('reports a gate map entry whose doc does not exist and names the entry', () => {
    const missingDoc = '.skilled/skills/system-deep-loop/deep-review/references/convergence/moved-away.md';
    withFixture(
      {
        [GATE_MAP_REL]: gateStatusMap('live', missingDoc),
        [CONVERGENCE_SCRIPT_REL]: convergenceScript(['fixCompletenessReplayGate']),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toContain(
          `facts: ${GATE_MAP_REL}: fixCompletenessReplayGate names ${missingDoc}, which does not exist`,
        );
      },
    );
  });

  it('accepts a doc whose gate status matches the gate object', () => {
    withFixture(
      {
        [GATE_MAP_REL]: gateStatusMap('live'),
        [CONVERGENCE_SCRIPT_REL]: convergenceScript(['fixCompletenessReplayGate']),
        [CONVERGENCE_DOC_REL]:
          '# Convergence\n\n> **GATE STATUS: LIVE.** `fixCompletenessReplayGate` vetoes STOP.\n',
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(0);
        expect(factsErrors(result)).toEqual([]);
      },
    );
  });

  it('reports a Wired cell that disagrees with the trace and names the README line', () => {
    withFixture(
      {
        [WIRING_SCRIPT_REL]: [
          "'use strict';",
          '',
          "require('../lib/a');",
          '',
          'module.exports = {};',
          '',
        ].join('\n'),
        [`${WIRING_LIB_REL}/a/index.ts`]: 'export const a = true;\n',
        [LIB_README_REL]: libraryTable([
          '| `a/` | First domain. | no |',
          '| `deep-loop/` | Second domain. | no |',
        ]),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${LIB_README_REL}:5 Wired says no but trace says yes for a`,
        ]);
      },
    );
  });

  it('reports a lib domain folder that has no row in the domain table', () => {
    withFixture(
      {
        [WIRING_SCRIPT_REL]: [
          "'use strict';",
          '',
          "require('../lib/a');",
          '',
          'module.exports = {};',
          '',
        ].join('\n'),
        [`${WIRING_LIB_REL}/a/index.ts`]: 'export const a = true;\n',
        [LIB_README_REL]: libraryTable(['| `a/` | First domain. | yes |']),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${LIB_README_REL} has no row for lib domain deep-loop`,
        ]);
      },
    );
  });

  it('reports a verified-by marker that never closes', () => {
    withFixture(
      {
        [VERIFIED_SCRIPT_REL]: '// verified run\n',
        [VERIFIED_DOC_REL]: verifiedByDoc(
          `<!-- verified-by: ${VERIFIED_SCRIPT_REL}`,
          [VERIFIED_FENCE_COMMAND],
        ),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${VERIFIED_DOC_REL}:1: malformed verified-by marker, `
            + 'which must read <!-- verified-by: <repo-relative path> -->',
        ]);
      },
    );
  });

  it('reports a verified-by marker that no fence follows', () => {
    withFixture(
      {
        [VERIFIED_SCRIPT_REL]: '// verified run\n',
        [VERIFIED_DOC_REL]: [
          `<!-- verified-by: ${VERIFIED_SCRIPT_REL} -->`,
          '',
          'Prose that no fence follows.',
          '',
        ].join('\n'),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${VERIFIED_DOC_REL}:1: verified-by marker is not followed by a fence`,
        ]);
      },
    );
  });

  it('reports a verified-by marker whose path is not a file', () => {
    const absent = '.skilled/skills/system-deep-loop/deep-research/scripts/absent';
    withFixture(
      {
        [VERIFIED_SCRIPT_REL]: '// verified run\n',
        [VERIFIED_DOC_REL]: verifiedByDoc(
          `<!-- verified-by: ${absent} -->`,
          [VERIFIED_FENCE_COMMAND],
        ),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${VERIFIED_DOC_REL}:1: verified-by names ${absent}, which is not a file`,
        ]);
      },
    );
  });

  it('reports a verified-by marker whose file never names the script its fence runs', () => {
    const unrelated = '.skilled/skills/system-deep-loop/deep-research/unrelated.md';
    withFixture(
      {
        [VERIFIED_SCRIPT_REL]: '// verified run\n',
        [unrelated]: '# Unrelated\n\nNothing about a runtime script here.\n',
        [VERIFIED_DOC_REL]: verifiedByDoc(
          `<!-- verified-by: ${unrelated} -->`,
          [VERIFIED_FENCE_COMMAND],
        ),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${VERIFIED_DOC_REL}:1: verified-by names ${unrelated}, `
            + 'which mentions none of the scripts its fence runs: verified-run.cjs',
        ]);
      },
    );
  });

  it('accepts a verified-by marker whose file names the script its fence runs', () => {
    const covering = '.skilled/skills/system-deep-loop/deep-research/verified-by.test.ts';
    withFixture(
      {
        [VERIFIED_SCRIPT_REL]: '// verified run\n',
        [covering]: `const script = '${VERIFIED_SCRIPT_REL}';\n`,
        [VERIFIED_DOC_REL]: verifiedByDoc(
          `<!-- verified-by: ${covering} -->`,
          [VERIFIED_FENCE_COMMAND],
        ),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(0);
        expect(factsErrors(result)).toEqual([]);
      },
    );
  });

  it('reports a verified-by marker whose fence runs no script to verify', () => {
    const covering = '.skilled/skills/system-deep-loop/deep-research/verified-by.test.ts';
    withFixture(
      {
        [VERIFIED_SCRIPT_REL]: '// verified run\n',
        [covering]: `const script = '${VERIFIED_SCRIPT_REL}';\n`,
        [VERIFIED_DOC_REL]: verifiedByDoc(
          `<!-- verified-by: ${covering} -->`,
          ['npm run lint'],
        ),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${VERIFIED_DOC_REL}:1: verified-by names ${covering}, `
            + 'but its fence runs no script to verify',
        ]);
      },
    );
  });

  it('accepts an include body that matches the exported declaration it names', () => {
    withFixture(
      {
        [INCLUDE_SOURCE_REL]: INCLUDE_SOURCE,
        [INCLUDE_DOC_REL]: includeDoc(
          `<!-- include: ${INCLUDE_SOURCE_REL}#IncludeSample -->`,
          INCLUDE_BODY,
        ),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(0);
        expect(factsErrors(result)).toEqual([]);
      },
    );
  });

  it('reports an include body that differs and names the first differing line', () => {
    const body = [...INCLUDE_BODY];
    body[2] = '  count: string;';
    withFixture(
      {
        [INCLUDE_SOURCE_REL]: INCLUDE_SOURCE,
        [INCLUDE_DOC_REL]: includeDoc(
          `<!-- include: ${INCLUDE_SOURCE_REL}#IncludeSample -->`,
          body,
        ),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${INCLUDE_DOC_REL}:3: include body differs from `
            + `${INCLUDE_SOURCE_REL}#IncludeSample at line 7`,
        ]);
      },
    );
  });

  it('reports an include anchor that names no exported declaration', () => {
    withFixture(
      {
        [INCLUDE_SOURCE_REL]: INCLUDE_SOURCE,
        [INCLUDE_DOC_REL]: includeDoc(
          `<!-- include: ${INCLUDE_SOURCE_REL}#MissingSample -->`,
          INCLUDE_BODY,
        ),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${INCLUDE_DOC_REL}:3: include names MissingSample, `
            + `which is not an exported declaration in ${INCLUDE_SOURCE_REL}`,
        ]);
      },
    );
  });

  it('reports an include line span that reaches past the source', () => {
    withFixture(
      {
        [INCLUDE_SOURCE_REL]: INCLUDE_SOURCE,
        [INCLUDE_DOC_REL]: includeDoc(
          `<!-- include: ${INCLUDE_SOURCE_REL}#L1-L9 -->`,
          INCLUDE_BODY,
        ),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${INCLUDE_DOC_REL}:3: include names L1-L9, which is out of range in `
            + `${INCLUDE_SOURCE_REL}, which holds 5 lines`,
        ]);
      },
    );
  });

  it('reports an include marker that never closes', () => {
    withFixture(
      {
        [INCLUDE_SOURCE_REL]: INCLUDE_SOURCE,
        [INCLUDE_DOC_REL]: includeDoc(
          `<!-- include: ${INCLUDE_SOURCE_REL}#IncludeSample`,
          INCLUDE_BODY,
        ),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${INCLUDE_DOC_REL}:3: malformed include marker, `
            + 'which must read <!-- include: <repo-relative path>#<anchor> -->',
        ]);
      },
    );
  });

  it('reports an include path that resolves outside the repository root', () => {
    withFixture(
      {
        [INCLUDE_DOC_REL]: includeDoc(
          '<!-- include: ../escaped-include-source.json#L1-L2 -->',
          ['{', '  "name": "escaped"', '}'],
        ),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${INCLUDE_DOC_REL}:3: include names ../escaped-include-source.json#L1-L2, `
            + 'which resolves outside the repository root',
        ]);
      },
    );
  });

  it('accepts a claim span that states the number its counter holds', () => {
    withFixture(
      { [CLAIM_DOC_REL]: claimDoc(claimSpan('executor-kinds', '3')) },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(0);
        expect(factsErrors(result)).toEqual([]);
      },
    );
  });

  it('reports a claim span that says a different number and names the doc, line, key and both values', () => {
    withFixture(
      { [CLAIM_DOC_REL]: claimDoc(claimSpan('executor-kinds', '4')) },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${CLAIM_DOC_REL}:3 executor-kinds says 4 but source has 3`,
        ]);
      },
    );
  });

  it('reads a hyphenated number word in a claim span', () => {
    const claimed = 37;
    withFixture(
      {
        ...libDomainFixtures(claimed),
        [CLAIM_DOC_REL]: claimDoc(claimSpan('lib-domains', 'thirty-seven')),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(0);
        expect(factsErrors(result)).toEqual([]);
      },
    );
  });

  it('reads a three-digit claim span that states a number above the word range', () => {
    const claimed = 100;
    withFixture(
      {
        ...libDomainFixtures(claimed),
        [CLAIM_DOC_REL]: claimDoc(claimSpan('lib-domains', '100')),
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(0);
        expect(factsErrors(result)).toEqual([]);
      },
    );
  });

  it('reports a claim key the registry does not know', () => {
    withFixture(
      { [CLAIM_DOC_REL]: claimDoc(claimSpan('ghost-count', '1')) },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${CLAIM_DOC_REL}:3: ghost-count is not a known claim key`,
        ]);
      },
    );
  });

  it('reports a claim span that never closes', () => {
    withFixture(
      { [CLAIM_DOC_REL]: claimDoc('<!-- n: executor-kinds -->3') },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${CLAIM_DOC_REL}:3: claim span for executor-kinds has no <!-- /n --> closing marker`,
        ]);
      },
    );
  });

  it('reports a claim whose source cannot be counted', () => {
    withFixture(
      { [CLAIM_DOC_REL]: claimDoc(claimSpan('mode-packets', '3')) },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${CLAIM_DOC_REL}:3: mode-packets cannot be counted, because its source cannot be read`,
        ]);
      },
    );
  });

  it('reports a backticked path that does not exist and names the doc and line', () => {
    const missing = '.skilled/skills/system-deep-loop/deep-research/gone-folder/spec.md';
    withFixture(
      {
        [NAMED_PATH_DOC_REL]: `# Named Paths\n\nRead \`${missing}\` before the run.\n`,
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${NAMED_PATH_DOC_REL}:3 names missing path ${missing}`,
        ]);
      },
    );
  });

  it('reports a missing path in a JSON fixture value and names the scenario and line', () => {
    const missing = '.opencode/specs/deep-loops/033-gone/fixtures/fx-001-target';
    const scenario = [
      '# RSB-900',
      '',
      '```json',
      '{',
      '  "id": "RSB-900",',
      `  "fixture": "${missing}",`,
      '}',
      '```',
      '',
    ].join('\n');
    withFixture(
      { [NAMED_PATH_SCENARIO_REL]: scenario },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${NAMED_PATH_SCENARIO_REL}:6 names missing path ${missing}`,
        ]);
      },
    );
  });

  it('reports a missing --spec-folder path in a JSON prompt value and names the scenario and line', () => {
    const missing = '.opencode/specs/gone-track/001-packet';
    const scenario = [
      '# RSB-901',
      '',
      '```json',
      '{',
      '  "id": "RSB-901",',
      `  "prompt": "/deep:review:auto target --spec-folder=${missing}",`,
      '}',
      '```',
      '',
    ].join('\n');
    withFixture(
      { [NAMED_PATH_SCENARIO_REL]: scenario },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${NAMED_PATH_SCENARIO_REL}:6 names missing path ${missing}`,
        ]);
      },
    );
  });

  it('reads a prompt path that a sentence period follows', () => {
    const packet = 'specs/gone-track/001-packet';
    const scenario = [
      '# RSB-902',
      '',
      '```json',
      '{',
      '  "id": "RSB-902",',
      `  "prompt": "/deep:review:auto target --spec-folder=${packet}. Follow the packet rules.",`,
      '}',
      '```',
      '',
    ].join('\n');
    withFixture(
      {
        [`${packet}/README.md`]: '# Packet\n',
        [NAMED_PATH_SCENARIO_REL]: scenario,
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(0);
        expect(factsErrors(result)).toEqual([]);
      },
    );
  });

  it('exempts a run-time database path the checkout never holds', () => {
    withFixture(
      {
        [NAMED_PATH_DOC_REL]:
          'State lives in `.skilled/skills/system-deep-loop/runtime/database/graph.sqlite`.\n',
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(0);
        expect(factsErrors(result)).toEqual([]);
      },
    );
  });

  it('exempts a bare alias root with no segment under it', () => {
    withFixture(
      {
        [NAMED_PATH_DOC_REL]: 'Packets live under `.opencode/specs/` in the operator checkout.\n',
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(0);
        expect(factsErrors(result)).toEqual([]);
      },
    );
  });

  it('accepts a tracked file deleted from disk and ignored paths in a git repository', () => {
    const tracked = '.skilled/skills/system-deep-loop/deep-research/checked-in.md';
    const ignoredEnv = '.skilled/skills/system-deep-loop/runtime/hook-flags.env';
    const ignoredBuild = '.skilled/skills/system-deep-loop/runtime/cli/dist/';
    withFixture(
      {
        '.gitignore': 'hook-flags.env\ndist/\n',
        [tracked]: '# tracked\n',
        [NAMED_PATH_DOC_REL]:
          `# Named Paths\n\nRead \`${tracked}\`, \`${ignoredEnv}\` and \`${ignoredBuild}\`.\n`,
      },
      (root) => {
        gitFixture(root, ['init', '-q']);
        gitFixture(root, ['add', '--', '.gitignore', tracked]);
        rmSync(join(root, ...tracked.split('/')));
        const result = runFacts(root);
        expect(result.status).toBe(0);
        expect(factsErrors(result)).toEqual([]);
      },
    );
  });

  it('reports a path that is neither tracked nor ignored in a git repository', () => {
    const missing = '.skilled/skills/system-deep-loop/deep-research/untracked.md';
    withFixture(
      {
        '.gitignore': 'hook-flags.env\n',
        [NAMED_PATH_DOC_REL]: `# Named Paths\n\nRead \`${missing}\` before the run.\n`,
      },
      (root) => {
        gitFixture(root, ['init', '-q']);
        gitFixture(root, ['add', '--', '.gitignore']);
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toEqual([
          `facts: ${NAMED_PATH_DOC_REL}:3 names missing path ${missing}`,
        ]);
      },
    );
  });

  it('skips files under an excluded changelog segment', () => {
    withFixture(
      {
        '.skilled/skills/system-deep-loop/deep-research/changelog/old.md':
          'nine executor kinds used scripts/missing.cjs.\n',
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(0);
        expect(factsErrors(result)).toEqual([]);
      },
    );
  });

  it('exits 2 when EXECUTOR_KINDS cannot be parsed', () => {
    withFixture(
      {
        [EXECUTOR_CONFIG_REL]: 'export const SOMETHING_ELSE = [];\n',
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(2);
        expect(result.stderr).toContain('cannot parse EXECUTOR_KINDS');
      },
    );
  });

  it('rejects an unknown flag with exit 2', () => {
    const result = spawnScript(['--bogus-xyz']);
    expect(result.status).toBe(2);
    expect(`${result.stderr}\n${result.stdout}`).toContain('--bogus-xyz');
  });

  // Deliberately red until the scanned docs match the facts they describe.
  it('live tree has no facts errors', () => {
    const result = runFactsOnLiveTree();
    const raw = factsErrors(result);
    // The library table and the stale trees the cleanup rewrites are separate
    // corrections, so the case names the recordings it allows.
    const errors = raw.filter(
      (error) => error !== WIRING_COLUMN_GAP
        && !NAMED_PATH_DRIFT_PREFIXES.some((prefix) => error.includes(prefix)),
    );
    expect(errors).toEqual([]);
    expect(result.status).toBe(raw.length === errors.length ? 0 : 1);
  });
});

describe('check-documentation-drift.cjs OUTCOME_KEY_PATH_LITERAL', () => {
  it('reports a Markdown doc that spells a literal committed outcome key path and names the doc and line', () => {
    withFixture(
      {
        [`${OUTCOME_KEYS_REL}/${OUTCOME_KEY_SAMPLE_ID}/key.json`]: '{}\n',
        [OUTCOME_KEY_DOC_REL]:
          `# Keys\n\nRead \`outcome-keys/${OUTCOME_KEY_SAMPLE_ID}/key.json\` before the run.\n`,
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        expect(factsErrors(result)).toContain(
          `facts: ${OUTCOME_KEY_DOC_REL}:3: OUTCOME_KEY_PATH_LITERAL names literal key path `
            + `outcome-keys/${OUTCOME_KEY_SAMPLE_ID}; write outcome-keys/<key_id>`,
        );
      },
    );
  });

  it('reports code and test files that spell a literal committed outcome key path', () => {
    withFixture(
      {
        [`${OUTCOME_KEYS_REL}/${OUTCOME_KEY_SAMPLE_ID}/key.json`]: '{}\n',
        'tools/note.cjs': `const literal = 'outcome-keys/${OUTCOME_KEY_SAMPLE_ID}/key.json';\n`,
        '.skilled/skills/system-deep-loop/runtime/tests/unit/example.vitest.ts':
          `const literal = 'outcome-keys/${OUTCOME_KEY_SAMPLE_ID}/key.json';\n`,
        [OUTCOME_KEY_BENCHMARK_TEST_DOC_REL]:
          `Fixture note naming outcome-keys/${OUTCOME_KEY_SAMPLE_ID}/key.json.\n`,
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        const errors = factsErrors(result);
        expect(errors).toContain(
          `facts: tools/note.cjs:1: OUTCOME_KEY_PATH_LITERAL names literal key path `
            + `outcome-keys/${OUTCOME_KEY_SAMPLE_ID}; write outcome-keys/<key_id>`,
        );
        expect(errors).toContain(
          'facts: .skilled/skills/system-deep-loop/runtime/tests/unit/example.vitest.ts:1: '
            + 'OUTCOME_KEY_PATH_LITERAL names literal key path '
            + `outcome-keys/${OUTCOME_KEY_SAMPLE_ID}; write outcome-keys/<key_id>`,
        );
        expect(errors).toContain(
          `facts: ${OUTCOME_KEY_BENCHMARK_TEST_DOC_REL}:1: OUTCOME_KEY_PATH_LITERAL names literal key path `
            + `outcome-keys/${OUTCOME_KEY_SAMPLE_ID}; write outcome-keys/<key_id>`,
        );
      },
    );
  });

  it('accepts placeholder and wildcard forms and skips the key tree, machine artifacts under evidence folders and runner files', () => {
    withFixture(
      {
        [`${OUTCOME_KEYS_REL}/${OUTCOME_KEY_SAMPLE_ID}/key.json`]: '{}\n',
        [`${OUTCOME_KEYS_REL}/${OUTCOME_KEY_SAMPLE_ID}/heldout-check.cjs`]:
          `const literal = 'outcome-keys/${OUTCOME_KEY_SAMPLE_ID}/key.json';\n`,
        [OUTCOME_KEY_DOC_REL]: [
          '# Keys',
          '',
          'Use `outcome-keys/<key_id>/key.json`, `outcome-keys/*/key.json` or `outcome-keys/ofx-*`.',
          '',
        ].join('\n'),
        [OUTCOME_KEY_BENCHMARK_RUNNER_REL]:
          `const literal = 'outcome-keys/${OUTCOME_KEY_SAMPLE_ID}/key.json';\n`,
        [OUTCOME_KEY_BENCHMARK_SCORER_REL]:
          `const literal = 'outcome-keys/${OUTCOME_KEY_SAMPLE_ID}/key.json';\n`,
        'specs/example/evidence/result.result.json':
          `{"path":"outcome-keys/${OUTCOME_KEY_SAMPLE_ID}/key.json"}\n`,
        'specs/example/evidence/transcript.jsonl':
          `{"text":"outcome-keys/${OUTCOME_KEY_SAMPLE_ID}/key.json"}\n`,
        'specs/example/evidence/notes.txt': `outcome-keys/${OUTCOME_KEY_SAMPLE_ID}/key.json\n`,
        'specs/example/evidence/run.log': `outcome-keys/${OUTCOME_KEY_SAMPLE_ID}/key.json\n`,
        'specs/example/evidence/RVO-001-smoke-artifacts/review/note.md':
          `Read \`outcome-keys/${OUTCOME_KEY_SAMPLE_ID}/key.json\`.\n`,
        'specs/example/evidence/RVO-001-smoke-artifacts/src/check.cjs':
          `const literal = 'outcome-keys/${OUTCOME_KEY_SAMPLE_ID}/key.json';\n`,
        'specs/example/evidence/artifacts/run.md':
          `Read \`outcome-keys/${OUTCOME_KEY_SAMPLE_ID}/key.json\`.\n`,
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(0);
        expect(factsErrors(result)).toEqual([]);
      },
    );
  });

  it('reports Markdown and code files under evidence folders that spell a literal committed outcome key path', () => {
    withFixture(
      {
        [`${OUTCOME_KEYS_REL}/${OUTCOME_KEY_SAMPLE_ID}/key.json`]: '{}\n',
        'specs/example/evidence/run.md': `Read \`outcome-keys/${OUTCOME_KEY_SAMPLE_ID}/key.json\`.\n`,
        'specs/example/evidence/nested/run.cjs':
          `const literal = 'outcome-keys/${OUTCOME_KEY_SAMPLE_ID}/key.json';\n`,
      },
      (root) => {
        const result = runFacts(root);
        expect(result.status).toBe(1);
        const errors = factsErrors(result);
        expect(errors).toContain(
          `facts: specs/example/evidence/run.md:1: OUTCOME_KEY_PATH_LITERAL names literal key path `
            + `outcome-keys/${OUTCOME_KEY_SAMPLE_ID}; write outcome-keys/<key_id>`,
        );
        expect(errors).toContain(
          'facts: specs/example/evidence/nested/run.cjs:1: OUTCOME_KEY_PATH_LITERAL names literal key path '
            + `outcome-keys/${OUTCOME_KEY_SAMPLE_ID}; write outcome-keys/<key_id>`,
        );
        expect(errors).toHaveLength(2);
      },
    );
  });
});

describe('check-documentation-drift.cjs --fix', () => {
  it('rewrites the marked fence from source, leaves the unmarked fence byte-identical and clears the facts run', () => {
    const stale = [...INCLUDE_BODY];
    stale[2] = '  count: string;';
    const unmarked = [
      '```typescript',
      'export interface UnmarkedSample {',
      '  untouched: boolean;',
      '}',
      '```',
    ].join('\n');
    const markedFence = (body: string[]) => [
      `<!-- include: ${INCLUDE_SOURCE_REL}#IncludeSample -->`,
      '```typescript',
      ...body,
      '```',
    ].join('\n');
    const doc = ['# State Format', '', markedFence(stale), '', unmarked, ''].join('\n');
    withFixture(
      { [INCLUDE_SOURCE_REL]: INCLUDE_SOURCE, [INCLUDE_DOC_REL]: doc },
      (root) => {
        // The fixture has to drift before the fix, or a no-op would pass as a repair.
        expect(runFacts(root).status).toBe(1);
        const fixed = runFix(root);
        expect(fixed.status).toBe(0);
        expect(fixPayload(fixed)).toEqual({ written: [INCLUDE_DOC_REL], errors: [] });
        // Whole-doc equality proves the unmarked fence rode along byte for byte.
        expect(readFixture(root, INCLUDE_DOC_REL))
          .toBe(['# State Format', '', markedFence(INCLUDE_BODY), '', unmarked, ''].join('\n'));
        const second = runFacts(root);
        expect(second.status).toBe(0);
        expect(factsErrors(second)).toEqual([]);
      },
    );
  });

  it('rewrites two marked fences in one doc without moving the first', () => {
    const source = [
      'export interface FirstSample {',
      '  name: string;',
      '}',
      '',
      'export interface SecondSample {',
      '  count: number;',
      '  extra: boolean;',
      '}',
      '',
    ].join('\n');
    const markedFence = (anchor: string, body: string[]) => [
      `<!-- include: ${INCLUDE_SOURCE_REL}#${anchor} -->`,
      '```typescript',
      ...body,
      '```',
    ].join('\n');
    const doc = [
      '# State Format',
      '',
      markedFence('FirstSample', ['export interface FirstSample {', '}']),
      '',
      markedFence('SecondSample', ['export interface SecondSample {', '}']),
      '',
    ].join('\n');
    withFixture(
      { [INCLUDE_SOURCE_REL]: source, [INCLUDE_DOC_REL]: doc },
      (root) => {
        const fixed = runFix(root);
        expect(fixed.status).toBe(0);
        expect(fixPayload(fixed).written).toEqual([INCLUDE_DOC_REL]);
        expect(readFixture(root, INCLUDE_DOC_REL)).toBe([
          '# State Format',
          '',
          markedFence('FirstSample', source.split('\n').slice(0, 3)),
          '',
          markedFence('SecondSample', source.split('\n').slice(4, 8)),
          '',
        ].join('\n'));
      },
    );
  });

  it('refuses an include path outside the repository root and writes nothing', () => {
    const doc = [
      '# State Format',
      '',
      '<!-- include: ../escaped-include-source.json#L1-L2 -->',
      '```json',
      '{',
      '  "name": "stale"',
      '}',
      '```',
      '',
    ].join('\n');
    withFixture(
      { [INCLUDE_DOC_REL]: doc },
      (root) => {
        const fixed = runFix(root);
        expect(fixed.status).toBe(1);
        expect(fixPayload(fixed)).toEqual({
          written: [],
          errors: [
            `fix: ${INCLUDE_DOC_REL}:3: include names ../escaped-include-source.json#L1-L2, `
              + 'which resolves outside the repository root',
          ],
        });
        expect(readFixture(root, INCLUDE_DOC_REL)).toBe(doc);
      },
    );
  });
});

describe('check-documentation-drift.cjs packet count', () => {
  it('reports a registry packet set that differs from the packet folders on disk', () => {
    const result = spawnScript(['--mismatch']);
    expect(result.status).toBe(1);
    const payload = checksPayload(result);
    // --mismatch adds one synthetic packet, so the registry names one more packet than the disk holds.
    expect(payload.errors).toContain(
      `family count mismatch: registry ${payload.counts.families}, packets on disk ${payload.counts.families - 1}`,
    );
  });
});

describe('check-documentation-drift.cjs --wiring', () => {
  it('reports a required chain wired with its script caller and leaves the type-only and unreferenced domains unwired', () => {
    // The script names lib/a by its folder, lib/a names lib/b by the .js path its
    // .ts source stands for, lib/c is named only by type-only forms and lib/d is
    // named nowhere.
    withFixture(
      {
        [WIRING_SCRIPT_REL]: [
          "'use strict';",
          '',
          "const { a } = require('../lib/a');",
          '',
          'module.exports = { a };',
          '',
        ].join('\n'),
        [`${WIRING_LIB_REL}/a/index.ts`]: [
          "import { b } from '../b/index.js';",
          "import type { C } from '../c/index.js';",
          '',
          'export const a = { b };',
          'export type { C };',
          '',
        ].join('\n'),
        [`${WIRING_LIB_REL}/b/index.ts`]: [
          'export const b = true;',
          "export type { C } from '../c/index.js';",
          '',
        ].join('\n'),
        [`${WIRING_LIB_REL}/c/index.ts`]: 'export type C = { name: string };\n',
        [`${WIRING_LIB_REL}/d/index.ts`]: 'export const d = true;\n',
      },
      (root) => {
        const result = runWiring(root);
        expect(result.status).toBe(0);
        const entries = wiringPayload(result).domains;
        // The shared fixture also writes the executor config, which adds the
        // deep-loop domain and nothing in this tree loads it.
        expect(entries.map((entry) => entry.domain)).toEqual(['a', 'b', 'c', 'd', 'deep-loop']);
        expect(entries).toContainEqual({ domain: 'a', wired: true, caller: WIRING_SCRIPT_REL });
        expect(entries).toContainEqual({ domain: 'b', wired: true, caller: WIRING_SCRIPT_REL });
        expect(entries).toContainEqual({ domain: 'c', wired: false, caller: null });
        expect(entries).toContainEqual({ domain: 'd', wired: false, caller: null });
      },
    );
  });

  it('reports a domain a computed require path loads as unwired', () => {
    // A computed specifier is unreadable without running the code, so the trace
    // reports the domain unwired rather than guessing it.
    withFixture(
      {
        [WIRING_SCRIPT_REL]: [
          "'use strict';",
          '',
          "const name = process.env.WIRING_LIB_NAME || 'e';",
          'const loaded = require(`../lib/${name}/index.ts`);',
          '',
          'module.exports = { loaded };',
          '',
        ].join('\n'),
        [`${WIRING_LIB_REL}/e/index.ts`]: 'export const e = true;\n',
      },
      (root) => {
        const result = runWiring(root);
        expect(result.status).toBe(0);
        expect(wiringPayload(result).domains).toContainEqual({ domain: 'e', wired: false, caller: null });
      },
    );
  });
});

describe('check-documentation-drift.cjs --claims', () => {
  it('prints every claim key with the count its source holds and exits 0', () => {
    const libDomains = 5;
    withFixture(
      {
        ...libDomainFixtures(libDomains),
        [MODE_REGISTRY_REL]: JSON.stringify({
          modes: [
            { packet: 'deep-research' },
            { packet: 'deep-review' },
            { packet: 'deep-research' },
          ],
        }),
      },
      (root) => {
        const result = runClaims(root);
        expect(result.status).toBe(0);
        // Two distinct packets across three modes, so the key counts the packets the
        // registry declares rather than the rows it lists.
        expect(claimsPayload(result).claims).toEqual({
          'executor-kinds': 3,
          'mode-packets': 2,
          'lib-domains': libDomains,
        });
      },
    );
  });
});

describe('check-documentation-drift.cjs scanMarkers', () => {
  it('returns each marker with the fence that follows it, or none', () => {
    const lines = [
      '<!-- verified-by: tests/unit/check-documentation-drift.vitest.ts -->',
      '```bash',
      'node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts',
      '```',
      '',
      '<!-- n: lib-domains -->40<!-- /n -->',
      '',
      'Prose that no fence follows.',
      '<!-- include: runtime/lib/deep-loop/registry.ts#RegistryEntry',
      '',
    ];
    expect(scanMarkers(lines)).toEqual([
      {
        kind: 'verified-by',
        value: 'tests/unit/check-documentation-drift.vitest.ts',
        line: 1,
        fence: { open: 2, close: 4, lang: 'bash', bodyStart: 3, bodyEnd: 3 },
      },
      { kind: 'n', value: 'lib-domains', line: 6, fence: null },
      {
        kind: 'malformed',
        value: 'runtime/lib/deep-loop/registry.ts#RegistryEntry',
        line: 9,
        fence: null,
      },
    ]);
  });
});
