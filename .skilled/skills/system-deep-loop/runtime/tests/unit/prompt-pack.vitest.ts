// ───────────────────────────────────────────────────────────────────
// MODULE: Prompt Pack Renderer Tests
// ───────────────────────────────────────────────────────────────────
import { describe, expect, it } from 'vitest';

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

import { PromptPackError, renderPromptPack, validatePromptPackTemplate } from '../../lib/deep-loop/prompt-pack';
import type { PromptBudget } from '../../lib/deep-loop/prompt-pack';

/**
 * Creates a temporary template file for prompt-pack tests.
 */
function withTempTemplate(content: string, run: (templatePath: string) => void): void {
  const tempDir = mkdtempSync(join(tmpdir(), 'prompt-pack-'));
  const templatePath = join(tempDir, 'template.md.tmpl');

  try {
    writeFileSync(templatePath, content, 'utf8');
    run(templatePath);
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

describe('prompt-pack', () => {
  it('renderPromptPack substitutes a single {topic} token with the variable value', () => {
    withTempTemplate('Topic: {topic}', (templatePath) => {
      expect(renderPromptPack(templatePath, { topic: 'Graph Coverage' })).toBe('Topic: Graph Coverage');
    });
  });

  it('substitutes multiple different tokens in one render', () => {
    withTempTemplate('Topic: {topic} | Iteration: {iteration}', (templatePath) => {
      expect(renderPromptPack(templatePath, { topic: 'Review', iteration: 2 })).toBe('Topic: Review | Iteration: 2');
    });
  });

  it('substitutes the same token appearing multiple times', () => {
    withTempTemplate('{topic} -> {topic}', (templatePath) => {
      expect(renderPromptPack(templatePath, { topic: 'Repeat' })).toBe('Repeat -> Repeat');
    });
  });

  it('throws PromptPackError with the missing variable listed when a token lacks a binding', () => {
    withTempTemplate('Topic: {topic} | Focus: {focus}', (templatePath) => {
      try {
        renderPromptPack(templatePath, { topic: 'Bound' });
        throw new Error('Expected renderPromptPack to throw');
      } catch (error: unknown) {
        expect(error).toBeInstanceOf(PromptPackError);
        if (error instanceof PromptPackError) {
          expect(error.missingVariables).toEqual(['focus']);
        }
      }
    });
  });

  it('renderPromptPack returns identical output for identical inputs', () => {
    withTempTemplate('State: {state}', (templatePath) => {
      const first = renderPromptPack(templatePath, { state: 'stable' });
      const second = renderPromptPack(templatePath, { state: 'stable' });

      expect(first).toBe(second);
    });
  });

  it('numbers are coerced to strings', () => {
    withTempTemplate('Iteration {iteration}', (templatePath) => {
      expect(renderPromptPack(templatePath, { iteration: 5 })).toBe('Iteration 5');
    });
  });

  it('validatePromptPackTemplate returns all three arrays for a mixed case', () => {
    withTempTemplate('{topic} {iteration} {focus}', (templatePath) => {
      expect(validatePromptPackTemplate(templatePath, ['topic', 'status', 'iteration', 'mode'])).toEqual({
        present: ['topic', 'iteration'],
        missing: ['status', 'mode'],
        extra: ['focus'],
      });
    });
  });

  it('tokens with invalid variable-name syntax are not matched and are treated as literal text', () => {
    withTempTemplate('Literal {foo.bar} token and valid {topic}', (templatePath) => {
      expect(renderPromptPack(templatePath, { topic: 'bound' })).toBe('Literal {foo.bar} token and valid bound');
    });
  });

  it('empty template renders as empty string', () => {
    withTempTemplate('', (templatePath) => {
      expect(renderPromptPack(templatePath, {})).toBe('');
    });
  });

  it('template with no tokens renders unchanged', () => {
    withTempTemplate('No substitutions required.', (templatePath) => {
      expect(renderPromptPack(templatePath, {})).toBe('No substitutions required.');
    });
  });

  it('both production templates load and render successfully with the expected bound variables', () => {
    const deepLoopRoot = join(import.meta.dirname, '..', '..', '..');
    const researchTemplatePath = join(
      deepLoopRoot,
      'deep-research',
      'assets',
      'prompt-pack-iteration.md.tmpl',
    );
    const reviewTemplatePath = join(
      deepLoopRoot,
      'deep-review',
      'assets',
      'prompt-pack-iteration.md.tmpl',
    );

    const researchRendered = renderPromptPack(researchTemplatePath, {
      state_summary: 'Summary block',
      research_topic: 'Deep loop coverage',
      current_iteration: 2,
      max_iterations: 5,
      max_tool_calls_per_iteration: 24,
      next_focus: 'Graph event capture',
      remaining_questions_list: '- Q1\n- Q2',
      carried_forward_open_questions: '- Runtime helper ownership? (iteration 1)',
      last_3_summaries: 'Iter 1: baseline',
      state_paths_config: '.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json',
      state_paths_state_log: '.skilled/skills/system-deep-loop/deep-research/runtime/state.jsonl',
      state_paths_strategy: '.skilled/skills/system-deep-loop/deep-research/assets/deep-research-strategy.md',
      state_paths_registry: '.skilled/skills/system-deep-loop/deep-research/runtime/registry.json',
      state_paths_iteration_pattern: '.skilled/skills/system-deep-loop/deep-research/runtime/iteration-002.md',
      state_paths_delta_pattern: '.skilled/skills/system-deep-loop/deep-research/runtime/deltas/iter-002.jsonl',
      pivot_lineage: 'Pivot pivot-1-abc123def456 selected candidate-001 from source iteration 2.',
      saturated_directions: '- Graph event capture',
      frontier_block: '',
    });

    const reviewRendered = renderPromptPack(reviewTemplatePath, {
      state_summary: 'Review summary block',
      current_iteration: 3,
      max_iterations: 6,
      max_tool_calls_per_iteration: 24,
      next_dimension: 'traceability',
      review_target: 'lib/deep-loop',
      review_scope_files: 'file-a.ts, file-b.ts',
      p0_count: 0,
      p1_count: 1,
      p2_count: 2,
      state_paths_config: '.skilled/skills/system-deep-loop/deep-review/assets/deep-review-config.json',
      state_paths_state_log: '.skilled/skills/system-deep-loop/deep-review/runtime/state.jsonl',
      state_paths_findings_registry: '.skilled/skills/system-deep-loop/deep-review/runtime/findings.json',
      state_paths_strategy: '.skilled/skills/system-deep-loop/deep-review/assets/deep-review-strategy.md',
      state_paths_iteration_pattern: '.skilled/skills/system-deep-loop/deep-review/runtime/iteration-003.md',
      state_paths_delta_pattern: '.skilled/skills/system-deep-loop/deep-review/runtime/deltas/iter-003.jsonl',
      pivot_lineage: 'Pivot pivot-1-fed654cba321 selected candidate-001 from source iteration 3.',
      saturated_directions: '- traceability',
      review_focus_block: '',
      frontier_block: '',
      review_dimensions_list: 'correctness, security, traceability, maintainability',
      unfinished_core_protocols_block: '',
    });

    expect(researchRendered).toContain('Research Topic: Deep loop coverage');
    expect(researchRendered).toContain('Max 24 tool calls total.');
    expect(researchRendered).toContain('put the finding statement there');
    expect(researchRendered).toContain('NO OPERATOR IS PRESENT');
    expect(researchRendered).toContain('WRITE UNDER THE LINEAGE DIRECTORY');
    expect(researchRendered).toContain('Runtime helper ownership?');
    expect(researchRendered).toContain('State Log: .skilled/skills/system-deep-loop/deep-research/runtime/state.jsonl');
    expect(reviewRendered).toContain('Dimension: traceability');
    expect(reviewRendered).toContain('Max 24 tool calls total.');
    expect(reviewRendered).toContain('Findings Registry: .skilled/skills/system-deep-loop/deep-review/runtime/findings.json');
  });
});

const nodeRequire = createRequire(import.meta.url);
const deepLoopRootDir = join(import.meta.dirname, '..', '..', '..');
const researchPackPath = join(deepLoopRootDir, 'deep-research', 'assets', 'prompt-pack-iteration.md.tmpl');
const reviewPackPath = join(deepLoopRootDir, 'deep-review', 'assets', 'prompt-pack-iteration.md.tmpl');
const researchAgentPath = join(deepLoopRootDir, '..', '..', 'agents', 'deep-research.md');

function hasSynthesisWriteRule(text: string): boolean {
  return text.split('\n').some((line) => /research\.md/.test(line) && /progressiveSynthesis/.test(line));
}

function allowedWriteBlock(rendered: string): string {
  const start = rendered.indexOf('ALLOWED WRITE PATHS');
  expect(start).toBeGreaterThanOrEqual(0);
  const rest = rendered.slice(start);
  const end = rest.indexOf('\n- **', 1);
  return end === -1 ? rest : rest.slice(0, end);
}

function researchBindings(iterationPattern: string): Record<string, string | number> {
  return {
    state_summary: 'Summary block',
    research_topic: 'Deep loop coverage',
    current_iteration: 2,
    max_iterations: 5,
    max_tool_calls_per_iteration: 24,
    next_focus: 'Graph event capture',
    remaining_questions_list: '- Q1',
    carried_forward_open_questions: '- none',
    last_3_summaries: 'Iter 1: baseline',
    state_paths_config: 'specs/demo/research/deep-research-config.json',
    state_paths_state_log: 'specs/demo/research/deep-research-state.jsonl',
    state_paths_strategy: 'specs/demo/research/deep-research-strategy.md',
    state_paths_registry: 'specs/demo/research/findings-registry.json',
    state_paths_iteration_pattern: iterationPattern,
    state_paths_delta_pattern: 'specs/demo/research/deltas/iter-002.jsonl',
    pivot_lineage: 'none',
    saturated_directions: '- none',
    frontier_block: '',
  };
}

// The review pack binds the same lineage inputs as research, plus the review-specific blocks.
function reviewBindings(reviewDimensionsList: string, frontierBlock = ''): Record<string, string | number> {
  return {
    state_summary: 'Review summary block',
    current_iteration: 3,
    max_iterations: 6,
    max_tool_calls_per_iteration: 24,
    next_dimension: 'traceability',
    review_target: 'lib/deep-loop',
    review_scope_files: 'file-a.ts, file-b.ts',
    p0_count: 0,
    p1_count: 1,
    p2_count: 2,
    state_paths_config: '.skilled/skills/system-deep-loop/deep-review/assets/deep-review-config.json',
    state_paths_state_log: '.skilled/skills/system-deep-loop/deep-review/runtime/state.jsonl',
    state_paths_findings_registry: '.skilled/skills/system-deep-loop/deep-review/runtime/findings.json',
    state_paths_strategy: '.skilled/skills/system-deep-loop/deep-review/assets/deep-review-strategy.md',
    state_paths_iteration_pattern: '.skilled/skills/system-deep-loop/deep-review/runtime/iteration-003.md',
    state_paths_delta_pattern: '.skilled/skills/system-deep-loop/deep-review/runtime/deltas/iter-003.jsonl',
    pivot_lineage: 'Pivot pivot-1-fed654cba321 selected candidate-001 from source iteration 3.',
    saturated_directions: '- traceability',
    review_focus_block: '',
    frontier_block: frontierBlock,
    review_dimensions_list: reviewDimensionsList,
    unfinished_core_protocols_block: '',
  };
}

describe('research prompt pack and agent definition lockstep', () => {
  it('agent definition and research pack both carry the progressive-synthesis write rule and the Recommended Next Focus heading', () => {
    // The env override lets a scratch copy of the pack stand in, which is how
    // this case is shown to fail when a pack line goes missing. Only this case
    // reads it, so a drifted copy fails here and nowhere else.
    const lockstepPackPath = process.env.DEEP_RESEARCH_PACK_TEMPLATE ?? researchPackPath;
    const agent = readFileSync(researchAgentPath, 'utf8');
    const pack = readFileSync(lockstepPackPath, 'utf8');
    expect(hasSynthesisWriteRule(agent)).toBe(true);
    expect(hasSynthesisWriteRule(pack)).toBe(true);
    expect(agent).toContain('Recommended Next Focus');
    expect(pack).toContain('Recommended Next Focus');
  });

  it('rendered research pack allows research.md under progressiveSynthesis and names Recommended Next Focus', () => {
    const rendered = renderPromptPack(
      researchPackPath,
      researchBindings('specs/demo/research/iterations/iteration-002.md'),
    );
    const block = allowedWriteBlock(rendered);
    expect(hasSynthesisWriteRule(block)).toBe(true);
    expect(block).not.toContain('research/research.md');
    expect(rendered).toContain('Questions Remaining, Recommended Next Focus');
    expect(rendered).not.toContain(', Next Focus.');
  });

  it('a lineage render points the research.md entry at the lineage directory', () => {
    const lineageIteration = 'specs/demo/research/lineages/lineage-a/iterations/iteration-002.md';
    const block = allowedWriteBlock(renderPromptPack(researchPackPath, researchBindings(lineageIteration)));
    expect(block).toContain(lineageIteration);
    const entry = block
      .split('\n')
      .find((line) => /research\.md/.test(line) && /progressiveSynthesis/.test(line));
    expect(entry).toBeDefined();
    expect(entry).toContain('specs/demo/research/lineages/lineage-a/iterations/');
    expect(block).not.toContain('research/research.md');
  });

  it('asks the leaf for findingsCount and keyQuestions in the iteration record', () => {
    const rendered = renderPromptPack(
      researchPackPath,
      researchBindings('specs/demo/research/iterations/iteration-002.md'),
    );

    expect(rendered).toContain('"findingsCount"');
    expect(rendered).toContain('"keyQuestions"');
  });

  it('a narrative using the headings the pack names yields a parsed nextFocus', () => {
    const { parseIterationFile } = nodeRequire('../../../deep-research/scripts/reduce-state.cjs');
    const pack = readFileSync(researchPackPath, 'utf8');
    const match = pack.match(/Structure: headings for ([^.]+)\./);
    expect(match).not.toBeNull();
    const headings = (match as RegExpMatchArray)[1].split(',').map((heading) => heading.trim());
    const narrative = ['# Iteration 2: Demo focus', ...headings.map((heading) => `## ${heading}\n- ${heading} detail`)].join('\n\n');
    const tempDir = mkdtempSync(join(tmpdir(), 'prompt-pack-narrative-'));
    try {
      const iterationPath = join(tempDir, 'iteration-002.md');
      writeFileSync(iterationPath, `${narrative}\n`, 'utf8');
      expect(parseIterationFile(iterationPath).nextFocus).not.toBe('');
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

describe('review prompt pack dimension list', () => {
  it('renders the default dimension line byte for byte', () => {
    const rendered = renderPromptPack(
      reviewPackPath,
      reviewBindings('correctness, security, traceability, maintainability'),
    );

    expect(rendered).toContain('## REVIEW DIMENSIONS\n\ncorrectness, security, traceability, maintainability\n');
  });

  it('renders a configured custom dimension after the canonical four', () => {
    const rendered = renderPromptPack(
      reviewPackPath,
      reviewBindings('correctness, security, traceability, maintainability, performance'),
    );

    expect(rendered).toContain('## REVIEW DIMENSIONS\n\ncorrectness, security, traceability, maintainability, performance\n');
  });
});

describe('research frontier block', () => {
  const EMPTY_FRONTIER_BLOCK = '';
  const RENDERED_FRONTIER_BLOCK = '\n\nFRONTIER (expansive depth)\nCurrent node: F-1-001';

  function renderWithFrontierBlock(frontierBlock: string): string {
    return renderPromptPack(researchPackPath, {
      ...researchBindings('specs/demo/research/iterations/iteration-002.md'),
      frontier_block: frontierBlock,
    });
  }

  it('an empty frontier block leaves the saturated-directions line untouched', () => {
    const rendered = renderWithFrontierBlock(EMPTY_FRONTIER_BLOCK);

    expect(rendered).not.toContain('FRONTIER (expansive depth)');
    expect(rendered).toContain('Saturated Directions: - none\n\n## STATE FILES');
  });

  it('a frontier block lands between the saturated-directions line and the state files', () => {
    const rendered = renderWithFrontierBlock(RENDERED_FRONTIER_BLOCK);

    expect(rendered).toContain(
      'Saturated Directions: - none\n\nFRONTIER (expansive depth)\nCurrent node: F-1-001\n\n## STATE FILES',
    );
  });
});

describe('review frontier block', () => {
  const EMPTY_FRONTIER_BLOCK = '';
  const RENDERED_FRONTIER_BLOCK = '\n\nFRONTIER (expansive depth)\nCurrent node: F-1-001';
  const DEFAULT_DIMENSIONS = 'correctness, security, traceability, maintainability';

  function renderWithFrontierBlock(frontierBlock: string): string {
    return renderPromptPack(reviewPackPath, reviewBindings(DEFAULT_DIMENSIONS, frontierBlock));
  }

  it('an empty frontier block leaves the saturated-directions line followed directly by the shared doctrine', () => {
    const rendered = renderWithFrontierBlock(EMPTY_FRONTIER_BLOCK);

    expect(rendered).not.toContain('FRONTIER (expansive depth)');
    expect(rendered).toContain('- traceability\n\n## SHARED DOCTRINE');
  });

  it('a frontier block lands between the saturated directions and the shared doctrine', () => {
    const rendered = renderWithFrontierBlock(RENDERED_FRONTIER_BLOCK);

    expect(rendered).toContain(
      '- traceability\n\nFRONTIER (expansive depth)\nCurrent node: F-1-001\n\n## SHARED DOCTRINE',
    );
  });
});

describe('prompt budget', () => {
  const LONG_LINE = 'detail '.repeat(40).trimEnd();
  const SECTION = '## STATE';
  const MUST_KEEP = [
    'Research Topic:',
    'Iteration:',
    'Focus Area:',
    'Remaining Key Questions:',
    'Pivot Lineage:',
    'Saturated Directions:',
    'Next focus:',
  ];
  const CUT_ORDER = ['last_3_summaries', 'carried_forward_open_questions', 'state_summary'];
  const BUDGET_TEMPLATE = [
    '# Iteration prompt',
    '',
    '## STATE',
    '',
    '{state_summary}',
    '',
    'Research Topic: {research_topic}',
    'Iteration: {current_iteration}',
    'Focus Area: {focus_area}',
    'Remaining Key Questions: {remaining_questions}',
    'Pivot Lineage: {pivot_lineage}',
    'Saturated Directions: {saturated_directions}',
    'Next focus: {next_focus}',
    '',
    'Last 3 Iterations Summary:',
    '{last_3_summaries}',
    '',
    'Carried-Forward Open Questions:',
    '{carried_forward_open_questions}',
    '',
    'Outside History:',
    '{outside_block}',
    '',
    '## TASK',
    '',
    'Work the current focus.',
    '',
  ].join('\n');

  function promptBudget(overrides: Partial<PromptBudget> = {}): PromptBudget {
    return {
      section: SECTION,
      maxSectionBytes: 1800,
      maxPromptBytes: 100_000,
      mustKeep: MUST_KEEP,
      cutOrder: CUT_ORDER,
      ...overrides,
    };
  }

  function budgetVariables(): Record<string, string | number> {
    return {
      state_summary: [
        `${LONG_LINE} alpha`,
        `${LONG_LINE} beta`,
        'Focus Area: pinned focus line',
        `${LONG_LINE} gamma`,
      ].join('\n'),
      research_topic: 'Prompt budget coverage',
      current_iteration: 2,
      focus_area: 'state section trimming',
      remaining_questions: '- Q1',
      pivot_lineage: 'none',
      saturated_directions: '- none',
      next_focus: 'report the cut',
      last_3_summaries: [
        `${LONG_LINE} one`,
        `${LONG_LINE} two`,
        'Saturated Directions: pinned saturation line',
      ].join('\n'),
      carried_forward_open_questions: `- ${LONG_LINE} one\n- ${LONG_LINE} two`,
      outside_block: 'outside line one\noutside line two',
    };
  }

  function sectionBytes(rendered: string, section: string): number {
    const lines = rendered.split('\n');
    const headingIndex = lines.indexOf(section);
    expect(headingIndex).toBeGreaterThanOrEqual(0);
    const nextHeadingOffset = lines.slice(headingIndex + 1).findIndex((line) => line.startsWith('## '));
    const contentEnd = nextHeadingOffset === -1 ? lines.length : headingIndex + 1 + nextHeadingOffset;

    return Buffer.byteLength(lines.slice(headingIndex + 1, contentEnd).join('\n'), 'utf8');
  }

  it('renders byte-identical output when the section is under its budget', () => {
    withTempTemplate(BUDGET_TEMPLATE, (templatePath) => {
      const variables = budgetVariables();
      const unbudgeted = renderPromptPack(templatePath, variables);
      const budgeted = renderPromptPack(templatePath, variables, {
        budget: promptBudget({ maxSectionBytes: 2400 }),
      });

      expect(budgeted).toBe(unbudgeted);
      expect(budgeted).not.toContain('[prompt budget]');
      expect(sectionBytes(budgeted, SECTION)).toBeLessThanOrEqual(2400);
    });
  });

  it('cuts in order until the section and its report line fit', () => {
    withTempTemplate(BUDGET_TEMPLATE, (templatePath) => {
      const rendered = renderPromptPack(templatePath, budgetVariables(), {
        budget: promptBudget({ maxSectionBytes: 1800 }),
      });

      expect(sectionBytes(rendered, SECTION)).toBeLessThanOrEqual(1800);
      expect(rendered).toContain('Saturated Directions: pinned saturation line');
      expect(rendered).toContain('Focus Area: pinned focus line');
      expect(rendered).toContain('Next focus: report the cut');
      expect(rendered).toContain(
        '[prompt budget] ## STATE 2380 -> 1526 bytes, budget 1800, '
        + 'cut 3 lines from last_3_summaries, carried_forward_open_questions',
      );
      expect(rendered.match(/\[prompt budget\]/g)).toHaveLength(1);
    });
  });

  it('keeps every must-keep line and reports when nothing droppable is left', () => {
    withTempTemplate(BUDGET_TEMPLATE, (templatePath) => {
      const rendered = renderPromptPack(templatePath, budgetVariables(), {
        budget: promptBudget({ maxSectionBytes: 400 }),
      });

      expect(sectionBytes(rendered, SECTION)).toBeGreaterThan(400);
      expect(rendered).toContain('Saturated Directions: pinned saturation line');
      expect(rendered).toContain('Focus Area: pinned focus line');
      expect(rendered).not.toContain(`${LONG_LINE} alpha`);
      expect(rendered).not.toContain(`${LONG_LINE} gamma`);
      expect(rendered).toContain(
        '[prompt budget] ## STATE 2380 -> 384 bytes, budget 400, '
        + 'cut 7 lines from last_3_summaries, carried_forward_open_questions, state_summary',
      );
      expect(rendered.match(/\[prompt budget\]/g)).toHaveLength(1);
    });
  });

  it('adds the whole-prompt note when the whole render is still over its budget', () => {
    withTempTemplate(BUDGET_TEMPLATE, (templatePath) => {
      const rendered = renderPromptPack(templatePath, budgetVariables(), {
        budget: promptBudget({ maxSectionBytes: 1800, maxPromptBytes: 100 }),
      });

      expect(rendered).toContain(
        '[prompt budget] ## STATE 2380 -> 1526 bytes, budget 1800, '
        + 'cut 3 lines from last_3_summaries, carried_forward_open_questions, over whole-prompt budget 100',
      );
      expect(rendered.match(/\[prompt budget\]/g)).toHaveLength(1);
    });
  });

  it('counts the report line before deciding the whole prompt is over its budget', () => {
    withTempTemplate(BUDGET_TEMPLATE, (templatePath) => {
      const variables = budgetVariables();
      const noNoteRender = renderPromptPack(templatePath, variables, {
        budget: promptBudget({ maxSectionBytes: 400, maxPromptBytes: 1_000_000 }),
      });
      const reportLine = noNoteRender
        .split('\n')
        .find((line) => line.startsWith('[prompt budget]'));

      expect(reportLine).toBeDefined();
      expect(reportLine).not.toContain('over whole-prompt budget');

      const plainPromptBytes = Buffer.byteLength(
        noNoteRender.replace(`\n${reportLine}`, ''),
        'utf8',
      );
      const rendered = renderPromptPack(templatePath, variables, {
        budget: promptBudget({ maxSectionBytes: 400, maxPromptBytes: plainPromptBytes }),
      });

      expect(rendered).toContain('over whole-prompt budget');
      expect(Buffer.byteLength(rendered, 'utf8')).toBeGreaterThan(plainPromptBytes);
    });
  });

  it('measures by the template heading, not by a heading line inside a cuttable variable', () => {
    withTempTemplate(BUDGET_TEMPLATE, (templatePath) => {
      const variables = budgetVariables();
      variables.state_summary = [
        '## Embedded Heading',
        `${LONG_LINE} alpha`,
        `${LONG_LINE} beta`,
      ].join('\n');

      const rendered = renderPromptPack(templatePath, variables, {
        budget: promptBudget({ maxSectionBytes: 400 }),
      });

      expect(rendered).toContain('[prompt budget] ## STATE');
      const match = rendered.match(/\[prompt budget\] ## STATE (\d+) -> /);
      expect(match).not.toBeNull();
      expect(Number((match as RegExpMatchArray)[1])).toBeGreaterThan(400);
    });
  });

  it('never cuts a variable outside the cut order', () => {
    withTempTemplate(BUDGET_TEMPLATE, (templatePath) => {
      const rendered = renderPromptPack(templatePath, budgetVariables(), {
        budget: promptBudget({ maxSectionBytes: 400 }),
      });

      expect(rendered).toContain('Outside History:\noutside line one\noutside line two');
      expect(rendered).not.toContain('outside_block');
    });
  });

  it('renders exactly the no-options output when no options are passed', () => {
    withTempTemplate('Topic: {topic}\n\n## STATE\n\n{state_summary}\n\n## NEXT\n', (templatePath) => {
      const expected = 'Topic: demo\n\n## STATE\n\nsummary line\n\n## NEXT\n';
      const variables = { topic: 'demo', state_summary: 'summary line' };

      expect(renderPromptPack(templatePath, variables)).toBe(expected);
      expect(renderPromptPack(templatePath, variables, {})).toBe(expected);
    });
  });

  it('throws PromptPackError when a budgeted render misses a variable', () => {
    withTempTemplate('Topic: {topic} | Focus: {focus}', (templatePath) => {
      try {
        renderPromptPack(templatePath, { topic: 'Bound' }, { budget: promptBudget() });
        throw new Error('Expected renderPromptPack to throw');
      } catch (error: unknown) {
        expect(error).toBeInstanceOf(PromptPackError);
        if (error instanceof PromptPackError) {
          expect(error.missingVariables).toEqual(['focus']);
        }
      }
    });
  });
});
