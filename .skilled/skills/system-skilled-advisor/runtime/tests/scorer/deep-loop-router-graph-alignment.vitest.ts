// ───────────────────────────────────────────────────────────────
// MODULE: Deep-Loop Router And Graph Metadata Alignment
// ───────────────────────────────────────────────────────────────

// The deep-loop hub's mode vocabulary and its derived trigger phrases must agree
// on which review requests belong to the loop and which documentation-drift
// phrases are no longer routed to it.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { findAdvisorWorkspaceRoot } from '../../lib/utils/workspace-root.js';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = findAdvisorWorkspaceRoot(here);
const deepLoopRoot = resolve(repoRoot, '.skilled/skills/system-deep-loop');

const REMOVED_DOC_DRIFT_PHRASES = [
  'deep-loop documentation drift',
  'deep-loop documentation drift check',
  'check deep-loop documentation drift',
  'command paths and excerpts',
] as const;

interface HubRouter {
  readonly vocabularyClasses: Record<string, { readonly keywords?: readonly string[] }>;
}

interface GraphMetadata {
  readonly derived?: { readonly trigger_phrases?: readonly string[] };
}

const hubRouter = JSON.parse(readFileSync(resolve(deepLoopRoot, 'hub-router.json'), 'utf8')) as HubRouter;
const graphMetadata = JSON.parse(readFileSync(resolve(deepLoopRoot, 'graph-metadata.json'), 'utf8')) as GraphMetadata;
const routerMarkdown = readFileSync(resolve(deepLoopRoot, 'ROUTER.md'), 'utf8');

describe('deep-loop router and graph metadata alignment', () => {
  it('routes an audit-the-diff review request to the review mode', () => {
    const reviewKeywords = (hubRouter.vocabularyClasses['review-aliases']?.keywords ?? [])
      .map((keyword) => keyword.toLowerCase());
    expect(reviewKeywords).toContain('audit the diff');

    const reviewLine = routerMarkdown
      .split('\n')
      .find((line) => line.trimStart().startsWith('"REVIEW":'));
    expect(reviewLine, 'ROUTER.md INTENT_SIGNALS has no REVIEW entry').toBeDefined();
    const routerReviewKeywords = [...(reviewLine ?? '').matchAll(/"([^"]+)"/g)]
      .map((match) => match[1].toLowerCase());
    expect(routerReviewKeywords).toContain('audit the diff');

    const output = execFileSync(process.execPath, [
      resolve(repoRoot, '.skilled/bin/compiled-route.cjs'),
      '--hub', 'system-deep-loop',
      '--prompt', 'Audit the diff for correctness and security issues across three rounds',
    ], { cwd: repoRoot, encoding: 'utf8', timeout: 10_000 });
    const route = JSON.parse(output.trim()) as {
      readonly action?: string;
      readonly targets?: ReadonlyArray<{ readonly workflowMode?: string }>;
    };
    expect(route.action).toBe('route');
    expect((route.targets ?? []).map((target) => target.workflowMode)).toContain('review');
  });

  it('keeps the removed doc-drift phrases out of deep-loop derived triggers and hub vocabulary', () => {
    const derivedTriggers = (graphMetadata.derived?.trigger_phrases ?? [])
      .map((phrase) => phrase.toLowerCase());
    for (const phrase of REMOVED_DOC_DRIFT_PHRASES) {
      expect(derivedTriggers, `derived.trigger_phrases still carries "${phrase}"`).not.toContain(phrase);
    }

    const hubKeywords = Object.values(hubRouter.vocabularyClasses)
      .flatMap((vocabulary) => vocabulary.keywords ?? [])
      .map((keyword) => keyword.toLowerCase());
    for (const phrase of REMOVED_DOC_DRIFT_PHRASES) {
      expect(hubKeywords, `hub-router vocabulary still carries "${phrase}"`).not.toContain(phrase);
    }
  });
});
