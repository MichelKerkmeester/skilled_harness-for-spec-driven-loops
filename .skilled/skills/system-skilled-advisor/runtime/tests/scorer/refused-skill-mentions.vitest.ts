// ───────────────────────────────────────────────────────────────
// MODULE: Refused Skill Mention Tests
// ───────────────────────────────────────────────────────────────

// A prompt that turns a skill down names it as plainly as one that asks for it.
// These cases hold both directions against the real projection: a plain refusal
// stops the skill from scoring in every lane, and any wording that may still want
// the skill keeps it.

import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type {
  AdvisorProjection,
  AdvisorScoringOptions,
  AdvisorScoringResult,
} from '../../lib/scorer/types.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASELINE_PATH = resolve(HERE, '../../scripts/routing-accuracy/scorer-eval-baseline.json');
const SENTINEL = '.skilled/skills/system-spec-kit/SKILL.md';
const PROJECTED_ENV = [
  'SYSTEM_SKILLED_ADVISOR_DB_DIR',
  'SPECKIT_SKILL_ADVISOR_FORCE_LOCAL',
  'SPECKIT_PRIVATE_SKILL_ROOTS',
] as const;
const PREVIOUS_ENV = PROJECTED_ENV.map((name) => [name, process.env[name]] as const);
const DEEP_LOOP = 'system-deep-loop';

interface RefusedSkillCases {
  readonly asks: readonly { readonly prompt: string; readonly asked: string }[];
  readonly refusals: readonly { readonly prompt: string; readonly refused: string }[];
  readonly missedRefusals: readonly { readonly prompt: string; readonly refused: string }[];
}

// The parity test blanks the same rows in the Python fallback, so they live in a fixture.
const CASES = JSON.parse(
  readFileSync(resolve(HERE, '../fixtures/refused-skill-cases.json'), 'utf8'),
) as RefusedSkillCases;

let scoreAdvisorPrompt: (prompt: string, options: AdvisorScoringOptions) => AdvisorScoringResult;
let maskRefusedMentions: (prompt: string, projection: AdvisorProjection) => string;
let projection: AdvisorProjection;
let workspaceRoot = '';
let databaseDir = '';

function candidate(prompt: string, skill: string): AdvisorScoringResult['recommendations'][number] | undefined {
  return scoreAdvisorPrompt(prompt, { workspaceRoot, projection, includeAllCandidates: true })
    .recommendations.find((recommendation) => recommendation.skill === skill);
}

function passingSkills(prompt: string): string[] {
  return scoreAdvisorPrompt(prompt, { workspaceRoot, projection }).recommendations
    .map((recommendation) => recommendation.skill);
}

function elapsedMs(run: () => void): number {
  const started = performance.now();
  run();
  return performance.now() - started;
}

beforeAll(async () => {
  databaseDir = mkdtempSync(join(tmpdir(), 'advisor-refused-mentions-'));
  process.env.SYSTEM_SKILLED_ADVISOR_DB_DIR = databaseDir;
  process.env.SPECKIT_SKILL_ADVISOR_FORCE_LOCAL = '1';
  delete process.env.SPECKIT_PRIVATE_SKILL_ROOTS;

  ({ scoreAdvisorPrompt } = await import('../../lib/scorer/fusion.js'));
  ({ maskRefusedMentions } = await import('../../lib/scorer/refused-mentions.js'));
  const projectionModule = await import('../../lib/scorer/projection.js');
  const workspace = await import('../../lib/utils/workspace-root.js');
  workspaceRoot = workspace.findAdvisorWorkspaceRoot(HERE, { maxDepth: 14, sentinel: SENTINEL });

  // The derived lane discounts each skill by age, so score at the baseline instant.
  const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as { readonly capturedAt: string };
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${baseline.capturedAt}T00:00:00Z`));
  projection = projectionModule.loadAdvisorProjection(workspaceRoot);
});

afterAll(() => {
  vi.useRealTimers();
  for (const [name, value] of PREVIOUS_ENV) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  rmSync(databaseDir, { recursive: true, force: true });
});

describe('a plain refusal stops the skill from scoring', () => {
  it.each(CASES.refusals)('$prompt', ({ prompt, refused }) => {
    expect(passingSkills(prompt)).not.toContain(refused);
  });

  it('leaves no lane lifting the refused skill', () => {
    // The refused words were its only evidence, so nothing is left to weigh.
    const refused = candidate('no need to run the deep review here', DEEP_LOOP);
    const raw = refused?.laneContributions.map((contribution) => [contribution.lane, contribution.rawScore]) ?? [];
    expect(raw.filter(([, score]) => Number(score) > 0)).toEqual([]);
  });

  it('leaves a refusal phrased another way as written', () => {
    // These wordings also open requests for the same skill, so the reading passes
    // them by. The rows keep the documented limit true.
    for (const { prompt, refused } of CASES.missedRefusals) {
      expect(maskRefusedMentions(prompt, projection), prompt).toBe(prompt);
      expect(passingSkills(prompt), prompt).toContain(refused);
    }
  });
});

describe('a prompt that asks for a skill keeps it', () => {
  it.each(CASES.asks)('$prompt', ({ prompt, asked }) => {
    expect(passingSkills(prompt)[0]).toBe(asked);
  });

  it('leaves a refused slash command to the command guards', () => {
    const prompt = "don't run /deep:review, explain the review loop";
    expect(maskRefusedMentions(prompt, projection)).toBe(prompt);
  });

  it('leaves a prompt that refuses something other than a skill as written', () => {
    for (const prompt of ['build a menu without javascript', 'do not edit the parser', 'skip the tooling, just answer']) {
      expect(maskRefusedMentions(prompt, projection)).toBe(prompt);
    }
  });
});

describe('long prompts', () => {
  it('reads repeated refusals in bounded time', () => {
    // The ceiling catches a scan that grows with the square of the prompt, not a slow machine.
    const prompts = [
      'do not run the deep review. '.repeat(400),
      'skip '.repeat(2_000),
      `skip the deep review${' '.repeat(10_000)}or`,
      `do not${' '.repeat(10_000)}run`,
      `skip the deep review${' or a deep review'.repeat(600)}`,
      `skip the deep review${', fix it'.repeat(2_000)}`,
      `if ${'word '.repeat(1_000)}${'skip the deep review '.repeat(300)}`,
    ];
    maskRefusedMentions('skip the deep review', projection);
    expect(elapsedMs(() => {
      for (const prompt of prompts) maskRefusedMentions(prompt, projection);
    })).toBeLessThan(1_000);
  });

  it('still reads the request after them', () => {
    const refusals = 'do not run the deep research. '.repeat(300);
    expect(passingSkills(refusals)).not.toContain(DEEP_LOOP);
    expect(passingSkills(`${refusals}Now run a deep review on the parser.`)[0]).toBe(DEEP_LOOP);
  });
});
