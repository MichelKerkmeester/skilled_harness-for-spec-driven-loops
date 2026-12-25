// ───────────────────────────────────────────────────────────────
// MODULE: Doctor Command And Setting-Change Routing
// ───────────────────────────────────────────────────────────────

// A question about a doctor command stays with the doctor skill even when it
// mentions the spec gate, while a read-only question about the spec gate itself
// stays with spec-kit. Plain-language changes to a setting Skilled owns,
// including article and synonym forms, route to the doctor skill and surface
// /doctor:env, while a generic setting in the user's own code does not.

import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readOnlyRouteAllowed } from '../../lib/scorer/fusion.js';
import { scoreExplicitLane } from '../../lib/scorer/lanes/explicit.js';
import type {
  AdvisorProjection,
  AdvisorScoringOptions,
  AdvisorScoringResult,
} from '../../lib/scorer/types.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASELINE_PATH = resolve(HERE, '../../scripts/routing-accuracy/scorer-eval-baseline.json');
const SENTINEL = '.skilled/skills/system-spec-kit/SKILL.md';
const PRIVATE_SKILL_ROOTS_ENV = 'SPECKIT_PRIVATE_SKILL_ROOTS';
const PREVIOUS_PRIVATE_SKILL_ROOTS = process.env[PRIVATE_SKILL_ROOTS_ENV];

let scoreAdvisorPrompt: (prompt: string, options: AdvisorScoringOptions) => AdvisorScoringResult;
let projection: AdvisorProjection;
let workspaceRoot = '';

function topSkill(prompt: string): string | undefined {
  return scoreAdvisorPrompt(prompt, { workspaceRoot, projection }).recommendations[0]?.skill;
}

describe('doctor command and setting-change routing', () => {
  beforeAll(async () => {
    process.env.SYSTEM_SKILLED_ADVISOR_DB_DIR = mkdtempSync(join(tmpdir(), 'advisor-doctor-surface-'));
    process.env.SPECKIT_SKILL_ADVISOR_FORCE_LOCAL = '1';
    delete process.env.SPECKIT_ADVISOR_LANE_WEIGHTS_JSON;
    delete process.env.SPECKIT_ADVISOR_LANE_SHADOW_WEIGHTS_JSON;
    delete process.env[PRIVATE_SKILL_ROOTS_ENV];

    const fusion = await import('../../lib/scorer/fusion.js');
    const projectionModule = await import('../../lib/scorer/projection.js');
    const workspace = await import('../../lib/utils/workspace-root.js');
    scoreAdvisorPrompt = fusion.scoreAdvisorPrompt;
    workspaceRoot = workspace.findAdvisorWorkspaceRoot(HERE, { maxDepth: 14, sentinel: SENTINEL });

    const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as { readonly capturedAt: string };
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(`${baseline.capturedAt}T00:00:00Z`));

    projection = await projectionModule.loadAdvisorProjection(workspaceRoot);
  });

  afterAll(() => {
    vi.useRealTimers();
    if (PREVIOUS_PRIVATE_SKILL_ROOTS === undefined) delete process.env[PRIVATE_SKILL_ROOTS_ENV];
    else process.env[PRIVATE_SKILL_ROOTS_ENV] = PREVIOUS_PRIVATE_SKILL_ROOTS;
  });

  it.each([
    'Which doctor command should I run to check my spec gate hook?',
    'Show me which doctor command checks the spec gate hook',
  ])('keeps the doctor-command question "%s" on the doctor skill', (prompt) => {
    expect(topSkill(prompt)).toBe('system-skilled-doctor');
  });

  it('keeps the spec gate lift and phrase boost off a doctor-command question', () => {
    const specKit = projection.skills.find((skill) => skill.id === 'system-spec-kit');
    const doctor = projection.skills.find((skill) => skill.id === 'system-skilled-doctor');
    expect(specKit).toBeDefined();
    expect(doctor).toBeDefined();
    if (!specKit || !doctor) return;

    expect(readOnlyRouteAllowed('show me which doctor command checks the spec gate hook', specKit)).toBe(false);
    expect(readOnlyRouteAllowed('show me which doctor command checks the spec gate hook', doctor)).toBe(true);
    expect(readOnlyRouteAllowed('show me why the spec gate asked me a question', specKit)).toBe(true);

    const lane = scoreExplicitLane('which doctor command checks the spec gate hook', projection);
    expect(lane.find((match) => match.skillId === 'system-spec-kit')?.evidence ?? [])
      .not.toContain('phrase:spec gate');
    expect(lane.find((match) => match.skillId === 'system-skilled-doctor')?.evidence ?? [])
      .toContain('doctor-command-vocabulary');
  });

  it.each([
    'Why did the spec gate ask me a question?',
    'What does the command-only spec gate switch do?',
  ])('keeps the read-only spec-gate question "%s" on spec-kit', (prompt) => {
    expect(topSkill(prompt)).toBe('system-spec-kit');
  });

  it.each([
    'Change the session handover threshold to 0.70',
    'Change session handover threshold to 0.70',
    'Update the session handover threshold to 0.70',
    'Set a session handover threshold of 0.70',
    'Set the environment switch for command-only mode',
    'Change a skill setting',
    'Turn on the environment switch that refuses a test suite started outside the heavy-run lock',
    'Disable the environment switch for command-only mode',
  ])('routes the setting change "%s" to the doctor skill and surfaces /doctor:env', (prompt) => {
    const result = scoreAdvisorPrompt(prompt, { workspaceRoot, projection });
    expect(result.recommendations[0]?.skill).toBe('system-skilled-doctor');
    expect(result.recommendations.slice(0, 3).map((recommendation) => recommendation.skill))
      .toContain('command-doctor-env');
  });

  it.each([
    'Set the environment variables in the Dockerfile for the api service',
    'Update the config value in src/config.ts to use port 8080',
    'Update the timeout setting in the retry handler',
  ])('leaves the code-task setting change "%s" off the doctor skill', (prompt) => {
    expect(topSkill(prompt)).not.toBe('system-skilled-doctor');
  });

  it('keeps an unrelated change prompt on its owning skill', () => {
    expect(topSkill('change commit message rules')).toBe('sk-git');
  });
});
