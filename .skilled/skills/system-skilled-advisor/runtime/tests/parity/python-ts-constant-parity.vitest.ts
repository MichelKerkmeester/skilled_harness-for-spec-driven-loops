// ───────────────────────────────────────────────────────────────────
// MODULE: Python and TypeScript Advisor Constant Parity Tests
// ───────────────────────────────────────────────────────────────────
import { spawnSync } from 'node:child_process';

import { beforeAll, describe, expect, it } from 'vitest';

import * as refusedMentions from '../../lib/scorer/refused-mentions.js';
import { SCORING_CALIBRATION } from '../../lib/scorer/scoring-constants.js';
import { findAdvisorWorkspaceRoot } from '../../lib/utils/workspace-root.js';
import { ADVISOR_PROMPT_MAX_CHARS } from '../../schemas/advisor-tool-schemas.js';

interface PythonConstants {
  readonly promptMaxChars: number;
  readonly loopOwnerConfidenceFloor: number;
  readonly refusals: Readonly<Record<string, unknown>>;
}

// The refusal reading is two hand-kept copies, so every exported list and pattern
// is compared by name and a word added to one side alone fails.
const REFUSAL_CONSTANTS: Readonly<Record<string, unknown>> = Object.fromEntries(
  Object.entries(refusedMentions).filter(([name]) => /^[A-Z_]+$/.test(name)),
);

let pythonConstants: PythonConstants;

beforeAll(() => {
  const script = `
import importlib.util, json, os, sys
workspace = sys.argv[1]
path = os.path.join(workspace, '.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py')
spec = importlib.util.spec_from_file_location('skill_advisor', path)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
print(json.dumps({
    'promptMaxChars': mod.ADVISOR_PROMPT_MAX_CHARS,
    'loopOwnerConfidenceFloor': mod._LOOP_OWNER_CONFIDENCE_FLOOR,
    'refusals': {name: getattr(mod, name, None) for name in json.loads(sys.argv[2])},
}))
`;
  const refusalNames = JSON.stringify(Object.keys(REFUSAL_CONSTANTS));
  const result = spawnSync('python3', ['-c', script, findAdvisorWorkspaceRoot(import.meta.dirname), refusalNames], {
    encoding: 'utf8',
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
    maxBuffer: 1024 * 1024,
  });
  if (result.error || result.status !== 0) {
    throw new Error(`Python advisor constants failed to load: ${result.stderr || result.error?.message || result.stdout}`);
  }
  pythonConstants = JSON.parse(result.stdout) as PythonConstants;
});

describe('Python and TypeScript advisor constant parity', () => {
  it('keeps every refusal list and pattern equal on both sides', () => {
    expect(Object.keys(REFUSAL_CONSTANTS).length).toBe(12);
    expect(pythonConstants.refusals).toEqual(REFUSAL_CONSTANTS);
  });

  it('keeps the Python fallback prompt cap equal to the TypeScript schema cap', () => {
    expect(pythonConstants.promptMaxChars).toBe(ADVISOR_PROMPT_MAX_CHARS);
  });

  it('keeps the Python loop-owner floor equal to the TypeScript task-intent floor', () => {
    expect(pythonConstants.loopOwnerConfidenceFloor).toBe(SCORING_CALIBRATION.confidence.taskIntentFloor);
  });

  it('keeps the Python loop-owner floor equal to the TypeScript direct-score floor', () => {
    expect(pythonConstants.loopOwnerConfidenceFloor).toBe(SCORING_CALIBRATION.confidence.directScoreFloor);
  });
});
