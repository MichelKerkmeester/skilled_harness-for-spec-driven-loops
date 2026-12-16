// ───────────────────────────────────────────────────────────────────
// MODULE: Deep-Loop Prompt Pack Renderer
// ───────────────────────────────────────────────────────────────────

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

import { readFileSync } from 'node:fs';
import { z } from 'zod';

// ───────────────────────────────────────────────────────────────────
// 2. TYPE DEFINITIONS
// ───────────────────────────────────────────────────────────────────

export type PromptPackVariables = Record<string, string | number>;

/**
 * Byte budget for one section of a rendered prompt pack.
 *
 * Lines are dropped only from variables named in `cutOrder`, so a budget can
 * never silently shorten content its caller needs for the iteration.
 */
export interface PromptBudget {
  /** Heading line that opens the measured section, exactly as it renders. */
  section: string;
  maxSectionBytes: number;
  maxPromptBytes: number;
  /** Line prefixes that are never dropped, even inside a cuttable variable. */
  mustKeep: string[];
  /** Variable names in the order their lines are dropped. */
  cutOrder: string[];
}

/** Optional render behavior layered on top of a plain substitution. */
export interface PromptPackRenderOptions {
  budget?: PromptBudget;
}

// ───────────────────────────────────────────────────────────────────
// 3. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const PROMPT_PACK_TOKEN_PATTERN = /\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g;
const promptPackVariableNameSchema = z.string().regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/);
const SECTION_HEADING_PREFIX = '## ';
const PROMPT_BUDGET_REPORT_PREFIX = '[prompt budget]';

// ───────────────────────────────────────────────────────────────────
// 4. DOMAIN ERRORS
// ───────────────────────────────────────────────────────────────────

/** Thrown when a prompt pack template names variables the caller did not supply; `missingVariables` lists them. */
export class PromptPackError extends Error {
  missingVariables: string[];

  constructor(missingVariables: string[]) {
    super(`Missing prompt pack variables: ${missingVariables.join(', ')}`);
    this.name = 'PromptPackError';
    this.missingVariables = missingVariables;
  }
}

// ───────────────────────────────────────────────────────────────────
// 5. HELPERS
// ───────────────────────────────────────────────────────────────────

function extractTemplateTokens(template: string): string[] {
  const tokens = new Set<string>();

  for (const match of template.matchAll(PROMPT_PACK_TOKEN_PATTERN)) {
    const tokenName = match[1];
    if (promptPackVariableNameSchema.safeParse(tokenName).success) {
      tokens.add(tokenName);
    }
  }

  return [...tokens];
}

/**
 * Substitute every `{variableName}` token in an already-read template.
 *
 * Shared by the path-based renderer and the pure budget path so both reject
 * a missing variable the same way.
 */
function renderPromptPackText(template: string, variables: PromptPackVariables): string {
  const missingVariables = new Set<string>();

  const rendered = template.replace(PROMPT_PACK_TOKEN_PATTERN, (_, tokenName: string) => {
    if (!(tokenName in variables)) {
      missingVariables.add(tokenName);
      return `{${tokenName}}`;
    }

    return String(variables[tokenName]);
  });

  if (missingVariables.size > 0) {
    throw new PromptPackError([...missingVariables]);
  }

  return rendered;
}

interface PromptPackSectionSpan {
  headingIndex: number;
  contentEnd: number;
}

/** Locate a section by its exact heading line; its content ends at the next `## ` heading. */
function findPromptPackSection(lines: string[], section: string): PromptPackSectionSpan | null {
  const headingIndex = lines.indexOf(section);
  if (headingIndex === -1) {
    return null;
  }

  for (let index = headingIndex + 1; index < lines.length; index += 1) {
    if (lines[index].startsWith(SECTION_HEADING_PREFIX)) {
      return { headingIndex, contentEnd: index };
    }
  }

  return { headingIndex, contentEnd: lines.length };
}

function measurePromptPackSectionBytes(lines: string[], span: PromptPackSectionSpan): number {
  return Buffer.byteLength(lines.slice(span.headingIndex + 1, span.contentEnd).join('\n'), 'utf8');
}

/**
 * Remove the last line of a variable value that a must-keep marker does not protect.
 *
 * Returns null when every remaining line is protected, which is how the budget
 * learns to move on to the next variable in the cut order.
 */
function dropLastDroppableLine(value: string, mustKeep: string[]): string | null {
  if (value === '') {
    return null;
  }

  const lines = value.split('\n');

  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index];
    if (!mustKeep.some((marker) => line.startsWith(marker))) {
      lines.splice(index, 1);
      return lines.join('\n');
    }
  }

  return null;
}

function findPromptPackSectionInsertIndex(lines: string[], span: PromptPackSectionSpan): number {
  for (let index = span.contentEnd - 1; index > span.headingIndex; index -= 1) {
    if (lines[index].trim() !== '') {
      return index + 1;
    }
  }

  return span.headingIndex + 1;
}

/**
 * Build the visible report line that ends a budgeted section.
 *
 * The `after` value is the section size before this line, so the reported drop
 * is the content change and the reader can add the line back to compare sizes.
 */
function buildPromptBudgetReportLine(
  budget: PromptBudget,
  beforeBytes: number,
  afterBytes: number,
  cutLineCount: number,
  cutVariables: string[],
  wholePromptOverBudget: boolean,
): string {
  const cutSummary = cutVariables.length > 0
    ? `cut ${cutLineCount} lines from ${cutVariables.join(', ')}`
    : `cut ${cutLineCount} lines`;
  const report = `${PROMPT_BUDGET_REPORT_PREFIX} ${budget.section} ${beforeBytes} -> ${afterBytes} bytes, `
    + `budget ${budget.maxSectionBytes}, ${cutSummary}`;

  return wholePromptOverBudget
    ? `${report}, over whole-prompt budget ${budget.maxPromptBytes}`
    : report;
}

// ───────────────────────────────────────────────────────────────────
// 6. EXPORTS
// ───────────────────────────────────────────────────────────────────

/**
 * Render a prompt pack template by substituting variables.
 *
 * Reads the template file and replaces all `{variableName}` tokens
 * with values from the variables map. With a budget, the rendered section
 * is trimmed first and one report line records every cut.
 *
 * @param templatePath - Path to the prompt pack template file.
 * @param variables - Mapping of variable names to replacement values.
 * @param options - Optional render behavior; only `budget` is read here.
 * @returns Rendered template string with all variables substituted.
 * @throws {@link PromptPackError} If any required variables are missing.
 */
export function renderPromptPack(
  templatePath: string,
  variables: PromptPackVariables,
  options?: PromptPackRenderOptions,
): string {
  const template = readFileSync(templatePath, 'utf8');

  if (options?.budget) {
    return applyPromptBudget(template, variables, options.budget);
  }

  return renderPromptPackText(template, variables);
}

/**
 * Render an already-read template and trim its budgeted section when it is over.
 *
 * Pure: the same template, variables and budget always give the same string.
 * Under the section budget the render is returned untouched, so callers that
 * fit their budget keep the exact output they had before the budget existed.
 *
 * @param template - Prompt pack template content, already read from disk.
 * @param variables - Mapping of variable names to replacement values.
 * @param budget - Section size limit, protected line prefixes and cut order.
 * @returns Rendered template, with a `[prompt budget]` report line when it cut.
 * @throws {@link PromptPackError} If any required variables are missing.
 */
export function applyPromptBudget(
  template: string,
  variables: PromptPackVariables,
  budget: PromptBudget,
): string {
  const rendered = renderPromptPackText(template, variables);
  const renderedLines = rendered.split('\n');
  const span = findPromptPackSection(renderedLines, budget.section);

  if (!span) {
    return rendered;
  }

  const beforeBytes = measurePromptPackSectionBytes(renderedLines, span);
  if (beforeBytes <= budget.maxSectionBytes) {
    return rendered;
  }

  const trimmedVariables: PromptPackVariables = { ...variables };
  const cutVariables: string[] = [];
  let cutLineCount = 0;
  let currentRender = rendered;
  let currentLines = renderedLines;
  let currentBytes = beforeBytes;
  let cutOrderIndex = 0;

  const reportLineFor = (afterBytes: number): string => buildPromptBudgetReportLine(
    budget,
    beforeBytes,
    afterBytes,
    cutLineCount,
    cutVariables,
    Buffer.byteLength(currentRender, 'utf8') > budget.maxPromptBytes,
  );
  const fitsWithReport = (afterBytes: number): boolean => {
    const reportBytes = Buffer.byteLength(reportLineFor(afterBytes), 'utf8');
    return afterBytes + 1 + reportBytes <= budget.maxSectionBytes;
  };

  while (!fitsWithReport(currentBytes)) {
    let droppedLine = false;

    while (cutOrderIndex < budget.cutOrder.length) {
      const variableName = budget.cutOrder[cutOrderIndex];
      const value = trimmedVariables[variableName];

      if (typeof value !== 'string') {
        cutOrderIndex += 1;
        continue;
      }

      const trimmed = dropLastDroppableLine(value, budget.mustKeep);
      if (trimmed === null) {
        cutOrderIndex += 1;
        continue;
      }

      trimmedVariables[variableName] = trimmed;
      cutLineCount += 1;
      if (!cutVariables.includes(variableName)) {
        cutVariables.push(variableName);
      }
      droppedLine = true;
      break;
    }

    if (!droppedLine) {
      break;
    }

    currentRender = renderPromptPackText(template, trimmedVariables);
    currentLines = currentRender.split('\n');
    const currentSpan = findPromptPackSection(currentLines, budget.section);
    currentBytes = currentSpan ? measurePromptPackSectionBytes(currentLines, currentSpan) : 0;
  }

  const finalSpan = findPromptPackSection(currentLines, budget.section);
  if (!finalSpan) {
    return currentRender;
  }

  const insertIndex = findPromptPackSectionInsertIndex(currentLines, finalSpan);
  currentLines.splice(insertIndex, 0, reportLineFor(currentBytes));

  return currentLines.join('\n');
}

/**
 * Validate that a prompt pack template contains expected variables.
 *
 * @param templatePath - Path to the prompt pack template file.
 * @param expectedVariables - Variable names that should be present.
 * @returns Report with present, missing, and extra variables.
 */
export function validatePromptPackTemplate(
  templatePath: string,
  expectedVariables: string[],
): { present: string[]; missing: string[]; extra: string[] } {
  const template = readFileSync(templatePath, 'utf8');
  const templateTokens = extractTemplateTokens(template);
  const templateTokenSet = new Set(templateTokens);
  const expectedTokenSet = new Set(expectedVariables.filter((token) => promptPackVariableNameSchema.safeParse(token).success));

  return {
    present: expectedVariables.filter((token) => expectedTokenSet.has(token) && templateTokenSet.has(token)),
    missing: expectedVariables.filter((token) => expectedTokenSet.has(token) && !templateTokenSet.has(token)),
    extra: templateTokens.filter((token) => !expectedTokenSet.has(token)),
  };
}
