// ───────────────────────────────────────────────────────────────────
// MODULE: Tool Result Scan
// ───────────────────────────────────────────────────────────────────
//
// A run can read a hostile web page through a fetch tool and then ask a
// decision question. The request-text scan never sees that page, because the
// page arrives in a tool result after the child exits. This post-run scan
// reads the redacted Claude Code or Codex stream, finds each tool result with
// the call it answers, and runs the inbound rules over result text from web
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

/** Every string inside a JSON value, for a result whose shape the stream's format does not fix. */
function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value !== 'object' || value === null) return [];
  return Object.values(value).flatMap(stringsIn);
}

/** The text a finished Codex tool call brought in from the web, its error text included, or null when it is no fetch tool or brought none. */
function codexFetchText(item: Record<string, unknown>): string | null {
  // Named the way Claude Code names an MCP tool, so one rule decides what a fetch tool is for both.
  if (item.type !== 'mcp_tool_call' || !isWebTool(`mcp__${String(item.server)}__${String(item.tool)}`)) return null;
  const texts = stringsIn([item.result, item.error]);
  return texts.length === 0 ? null : texts.join('\n');
}

/**
 * Read a Codex JSON stream. Its first event and `turn.completed` show that no result was cut off at
 * either end, since only the end of a very long log is kept. A stream without both is unreadable.
 * Codex may name a web search and leave its results out. Such a run is not
 * reported as scanned, because nobody read what the search brought in, unless another result was a hit.
 */
function scanCodexStream(stdout: string): ContentScan {
  const webTexts: string[] = [];
  let lastLineParsed = false;
  let sawThreadStarted = false;
  let sawTurnCompleted = false;
  let sawUnseenSearch = false;
  for (const rawLine of stdout.split('\n')) {
    const line = rawLine.trim();
    if (line === '') continue;
    let event: unknown;
    try {
      event = JSON.parse(line);
    } catch {
      event = null;
    }
    lastLineParsed = isRecord(event);
    if (!isRecord(event)) continue;
    if (event.type === 'thread.started') sawThreadStarted = true;
    if (event.type === 'turn.completed') sawTurnCompleted = true;
    if (event.type !== 'item.completed' || !isRecord(event.item)) continue;
    if (event.item.type === 'web_search') {
      const results = stringsIn(event.item.results);
      if (results.length === 0) sawUnseenSearch = true;
      else webTexts.push(results.join('\n'));
      continue;
    }
    const text = codexFetchText(event.item);
    if (text !== null) webTexts.push(text);
  }
  if (!lastLineParsed || !sawThreadStarted || !sawTurnCompleted) return { status: 'unavailable', reason: 'stream-unreadable' };
  const warnings = scanInboundText(webTexts.join('\n'));
  if (sawUnseenSearch && warnings.length === 0) return { status: 'unavailable', reason: 'no-tool-results-in-stream' };
  return { status: 'scanned', scope: WEB_SCOPE, results: webTexts.length, warnings };
}

// ───────────────────────────────────────────────────────────────────
// 3. SCAN
// ───────────────────────────────────────────────────────────────────

/**
 * Scan the saved, redacted child stream for web and fetch tool results that
 * trip an inbound injection rule.
 *
 * @param logFormat - The kind's log format, or `codex-json` for a Codex run that printed its events
 * @param stdout - The child's redacted stdout
 * @returns The scan record, or the reason it was unavailable
 */
export function scanToolResults(logFormat: ToolResultLogFormat, stdout: string): ContentScan {
  if (logFormat !== 'claude-stream-json' && logFormat !== 'codex-json') {
    return { status: 'unavailable', reason: 'no-tool-results-in-stream' };
  }
  try {
    return logFormat === 'codex-json' ? scanCodexStream(stdout) : scanClaudeStream(stdout);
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
