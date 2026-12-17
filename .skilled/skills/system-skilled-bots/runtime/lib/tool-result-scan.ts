// ───────────────────────────────────────────────────────────────────
// MODULE: Tool Result Scan
// ───────────────────────────────────────────────────────────────────
//
// A run can read a hostile web page through a fetch tool and then ask a
// decision question. The request-text scan never sees that page, because the
// page arrives in a tool result after the child exits. This post-run scan
// reads the redacted Claude Code stream, pairs each tool result with its
// earlier tool call, and runs the inbound rules over result text from web
// and fetch tools only. A hit is audit only except that a high hit, or a
// stream the scan cannot read, stops a standing grant from answering. Nothing
// here keeps result text: only rule ids, severities, a count and a reason.

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

import { scanInboundText } from './injection-scan.js';

import type { InjectionWarning } from './injection-scan.js';
import type { ContentScan } from './run-record.js';

/** The log format the child wrote, or null for a kind that prints no stream. */
export type ToolResultLogFormat = string | null | undefined;

/** The tool names whose results are scanned by default. */
const WEB_TOOL_NAMES: ReadonlySet<string> = new Set(['WebFetch', 'WebSearch']);

/** The scope word recorded for a scanned stream. */
const WEB_SCOPE = 'web';

// ───────────────────────────────────────────────────────────────────
// 2. STREAM READING
// ───────────────────────────────────────────────────────────────────

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** True for a web or fetch tool whose result text is scanned. */
function isWebTool(name: string): boolean {
  return WEB_TOOL_NAMES.has(name) || (name.startsWith('mcp__') && /fetch/i.test(name));
}

/** The blocks of one stream event, from its message or from the event itself. */
function blocksOf(event: Record<string, unknown>): unknown[] {
  const message = event.message;
  if (isRecord(message) && Array.isArray(message.content)) return message.content;
  if (Array.isArray(event.content)) return event.content;
  return [];
}

/** The text of one result: a string or the text blocks of an array; image and other blocks are ignored. */
function contentText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  const parts: string[] = [];
  for (const block of content) {
    if (!isRecord(block) || block.type !== 'text' || typeof block.text !== 'string') continue;
    parts.push(block.text);
  }
  return parts.join('\n');
}

function scanClaudeStream(stdout: string): ContentScan {
  if (stdout.trim() === '') {
    return { status: 'scanned', scope: WEB_SCOPE, results: 0, warnings: [] };
  }
  const toolNames = new Map<string, string>();
  const webTexts: string[] = [];
  let results = 0;
  let lastLineParsed = false;
  let sawResult = false;
  for (const rawLine of stdout.split('\n')) {
    const line = rawLine.trim();
    if (line === '') continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      lastLineParsed = false;
      continue;
    }
    if (!isRecord(parsed)) {
      lastLineParsed = false;
      continue;
    }
    lastLineParsed = true;
    if (parsed.type === 'result') sawResult = true;
    for (const block of blocksOf(parsed)) {
      if (!isRecord(block)) continue;
      if (block.type === 'tool_use' && typeof block.id === 'string' && typeof block.name === 'string') {
        toolNames.set(block.id, block.name);
      } else if (block.type === 'tool_result' && typeof block.tool_use_id === 'string') {
        const tool = toolNames.get(block.tool_use_id);
        if (tool === undefined || !isWebTool(tool)) continue;
        results += 1;
        const text = contentText(block.content);
        if (text !== '') webTexts.push(text);
      }
    }
  }
  if (!lastLineParsed || !sawResult) return { status: 'unavailable', reason: 'stream-unreadable' };
  const warnings: InjectionWarning[] = scanInboundText(webTexts.join('\n'));
  return { status: 'scanned', scope: WEB_SCOPE, results, warnings };
}

// ───────────────────────────────────────────────────────────────────
// 3. SCAN
// ───────────────────────────────────────────────────────────────────

/**
 * Scan the saved, redacted child stream for web and fetch tool results that
 * trip an inbound injection rule.
 *
 * @param logFormat - The kind's log format
 * @param stdout - The child's redacted stdout
 * @returns The scan record, or the reason it was unavailable
 */
export function scanToolResults(logFormat: ToolResultLogFormat, stdout: string): ContentScan {
  if (logFormat !== 'claude-stream-json') {
    return { status: 'unavailable', reason: 'no-tool-results-in-stream' };
  }
  try {
    return scanClaudeStream(stdout);
  } catch {
    return { status: 'unavailable', reason: 'scan-error' };
  }
}

/**
 * The skip reason a recorded scan calls for, or null when a standing grant may
 * still answer. A high hit stops the grant; an unreadable or failed scan on a
 * scannable kind fails closed; a kind with no scannable stream stays as before.
 */
export function contentScanSkipReason(scan: ContentScan | undefined): 'tool-result-injection-high' | 'tool-result-scan-unavailable' | null {
  if (scan === undefined) return null;
  if (scan.status === 'scanned') {
    return scan.warnings.some((warning) => warning.severity === 'high') ? 'tool-result-injection-high' : null;
  }
  return scan.reason === 'no-tool-results-in-stream' ? null : 'tool-result-scan-unavailable';
}
