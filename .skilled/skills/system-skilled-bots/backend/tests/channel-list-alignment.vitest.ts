// ───────────────────────────────────────────────────────────────────
// MODULE: Channel List Alignment Guard Tests
// ───────────────────────────────────────────────────────────────────
//
// Every place that names a set of channels is read here against the one
// registry in lib/channel.ts. A site that lists channels must name every
// channel in its required set; a site that points at the channel reference or
// the registry rule must keep that pointer. Exclusions carry their reason, so
// a capability-scoped list is checked against the matrix or descriptor that
// decides it rather than against the full network list.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  CAPABILITY_MATRIX,
  CHANNEL_DESCRIPTORS,
  CHANNEL_NAMES,
  NETWORK_CHANNEL_NAMES,
  TIER_VERBS,
} from '../lib/channel.js';
import { HAS_SKILLED, REAL_CHECKOUT } from './support.js';

const SKILL = resolve(REAL_CHECKOUT, '.skilled', 'skills', 'system-skilled-bots');
const LIB = resolve(SKILL, 'backend', 'lib');
const CLI_PATH = resolve(REAL_CHECKOUT, '.skilled', 'bin', 'bots.cjs');

const NETWORK: readonly string[] = [...NETWORK_CHANNEL_NAMES];
const ALL: readonly string[] = [...CHANNEL_NAMES];

/** Read one file under the checkout or the skill. A `repo:` path names the checkout root. */
function read(path: string): string {
  if (path.startsWith('repo:')) return readFileSync(resolve(REAL_CHECKOUT, path.slice('repo:'.length)), 'utf8');
  return readFileSync(path.startsWith('.skilled/') ? resolve(REAL_CHECKOUT, path) : resolve(SKILL, path), 'utf8');
}

/** The channel names whose source file contains a marker, derived from the code. */
function channelsWithSourceMarker(marker: string): string[] {
  return NETWORK.filter((channel) => readFileSync(join(LIB, `channel-${channel}.ts`), 'utf8').includes(marker));
}

/** Local module names a runtime file imports through its sibling imports. */
function localImports(file: string): string[] {
  return [...new Set([...readFileSync(join(LIB, file), 'utf8').matchAll(/from '\.\/([a-z0-9-]+)\.js'/g)].map((found) => found[1] as string))].sort();
}

/** Every sibling module that imports one runtime module. */
function importersOf(moduleName: string): string[] {
  return readdirSync(LIB)
    .filter((file) => file.endsWith('.ts') && file !== `${moduleName}.ts`)
    .filter((file) => new RegExp(`from '\\./${moduleName}\\.js'`).test(readFileSync(join(LIB, file), 'utf8')))
    .map((file) => file.replace(/\.ts$/, ''))
    .sort();
}

const EDIT_SET = NETWORK.filter((channel) => CAPABILITY_MATRIX[channel as keyof typeof CAPABILITY_MATRIX].edit === true);
const BUTTON_SET = NETWORK.filter((channel) => CAPABILITY_MATRIX[channel as keyof typeof CAPABILITY_MATRIX].buttons === true);
const ATTACHMENT_SET = channelsWithSourceMarker('ATTACHMENTS_REPLY');
const START_GATE_SET = channelsWithSourceMarker('mayStartFromChat(');
const TIMEOUT_SET = channelsWithSourceMarker('SEND_TIMEOUT_MS');
const OFFLINE_SET = channelsWithSourceMarker('CHANNEL_OFFLINE');
const SEEN_SET = NETWORK.filter((channel) => CHANNEL_DESCRIPTORS[channel as keyof typeof CHANNEL_DESCRIPTORS].redeliveryWindowMs !== null || channel === 'sms');
const CHAT_SET = NETWORK.filter((channel) => TIER_VERBS[CHANNEL_DESCRIPTORS[channel as keyof typeof CHANNEL_DESCRIPTORS].tier].chat === 'yes' && CAPABILITY_MATRIX[channel as keyof typeof CAPABILITY_MATRIX].receiveText);
const THREAD_NONE_SET = NETWORK.filter((channel) => CHANNEL_DESCRIPTORS[channel as keyof typeof CHANNEL_DESCRIPTORS].threadModel === 'none');
const NO_LOOKUP_SET = NETWORK.filter((channel) => channel !== 'slack' && channel !== 'whatsapp');

const cli = createRequire(import.meta.url)(CLI_PATH) as {
  USAGE: string;
  channelLists: () => { network: readonly string[]; listen: readonly string[] };
};
const CLI_SOURCE = readFileSync(CLI_PATH, 'utf8');

/** Normalize the spellings a doc may use for the channel registry names. */
function normalize(text: string): string {
  return text.toLowerCase().replace(/web[\s-]?push/g, 'webpush');
}

/** The channels a text names as whole words. */
function namedChannels(text: string): Set<string> {
  const normalized = normalize(text);
  return new Set(ALL.filter((channel) => new RegExp(`\\b${channel}\\b`).test(normalized)));
}

function between(text: string, start: string, end: string): string {
  const at = text.indexOf(start);
  if (at < 0) throw new Error(`guard locator missing: ${start.slice(0, 60)}`);
  const to = text.indexOf(end, at + start.length);
  if (to < 0) throw new Error(`guard end locator missing: ${end.slice(0, 60)}`);
  return text.slice(at, to);
}

function paragraphWith(text: string, needle: string): string {
  const at = text.indexOf(needle);
  if (at < 0) throw new Error(`guard paragraph missing: ${needle}`);
  const start = text.lastIndexOf('\n\n', at) + 2;
  const end = text.indexOf('\n\n', at);
  return text.slice(start, end < 0 ? undefined : end);
}

function lineWith(text: string, needle: string): string {
  const line = text.split('\n').find((entry) => entry.includes(needle));
  if (line === undefined) throw new Error(`guard line missing: ${needle}`);
  return line;
}

function lineStarting(text: string, prefix: string): string {
  const line = text.split('\n').find((entry) => entry.startsWith(prefix));
  if (line === undefined) throw new Error(`guard line missing: ${prefix}`);
  return line;
}

interface Exclusion {
  channel: string;
  reason: string;
}

interface Site {
  group: 'help' | 'command' | 'operator' | 'reference' | 'guard';
  name: string;
  path: string;
  /** Either the file path is read from disk or this text is given directly. */
  text?: string;
  view: (text: string) => string;
  mode: 'enumerated' | 'pointer' | 'rule';
  required?: readonly string[];
  exclusions?: readonly Exclusion[];
  members?: readonly string[];
  pointerMarkers?: readonly string[];
  checkPartial?: boolean;
  mustContain?: readonly string[];
  mustNotContain?: readonly string[];
}

/** Read a site's text, either the CLI usage handed in or its file. */
function siteText(site: Site): string {
  return site.text ?? read(site.path);
}

/** Find what a site misses. A pointer or rule site passes on its pointer or rule when it names no list. */
function auditSite(site: Site, overrideText?: string): string[] {
  const text = overrideText ?? siteText(site);
  const view = site.view(text);
  const issues: string[] = [];
  for (const required of site.mustContain ?? []) {
    if (!view.includes(required)) issues.push(`${site.path} [${site.name}]: missing required text "${required}"`);
  }
  for (const forbidden of site.mustNotContain ?? []) {
    if (view.includes(forbidden)) issues.push(`${site.path} [${site.name}]: holds stale text "${forbidden}"`);
  }
  for (const member of site.members ?? []) {
    if (!view.includes(member)) issues.push(`${site.path} [${site.name}]: missing member "${member}"`);
  }
  const excluded = new Set((site.exclusions ?? []).map((entry) => entry.channel));
  const expected = (site.required ?? []).filter((channel) => !excluded.has(channel));
  const present = namedChannels(view);
  const presentNetwork = [...present].filter((channel) => channel !== 'terminal');
  if (site.mode === 'enumerated' || (site.mode === 'pointer' && site.checkPartial === true && presentNetwork.length > 0) || (site.mode === 'rule' && site.checkPartial === true && presentNetwork.length >= 2)) {
    for (const channel of expected) {
      if (!present.has(channel)) issues.push(`${site.path} [${site.name}]: missing channel "${channel}"`);
    }
  }
  if (site.mode === 'pointer') {
    const markers = site.pointerMarkers ?? [];
    if (markers.length > 0 && !markers.some((marker) => view.includes(marker))) {
      issues.push(`${site.path} [${site.name}]: missing pointer marker ${markers.join(' or ')}`);
    }
  }
  return issues;
}

/** Build the guard table from the registry and the code-derived capability sets. */
function buildSites(): Site[] {
  const schedule = read('.skilled/commands/bots/schedule.md');
  const userGuide = read('USER-GUIDE.md');
  const installGuide = read('INSTALL-GUIDE.md');
  const arch = read('ARCHITECTURE.md');
  const messaging = read('skilled-bot-execution/references/messaging-channels.md');
  const operatorCatalog = read('skilled-bot-execution/references/feature-catalog/features--messages-and-tickets.md');
  const sites: Site[] = [
    // ── Help text ──
    {
      group: 'help', name: 'channel link help', path: '.skilled/bin/bots.cjs', text: cli.USAGE,
      view: (text) => between(text, '  channel link <channel>', '  channel unlink'),
      mode: 'enumerated', required: NETWORK,
    },
    {
      group: 'help', name: 'channel listen help', path: '.skilled/bin/bots.cjs', text: cli.USAGE,
      view: (text) => between(text, '  channel listen <channel>', '  setup channel'),
      mode: 'enumerated', required: [...NETWORK, 'terminal'],
    },
    // ── Command docs, assets and the playbook ──
    {
      group: 'command', name: 'schedule doc registry rule', path: '.skilled/commands/bots/schedule.md',
      view: (text) => paragraphWith(text, 'The id `listen:<channel>` names'),
      mode: 'rule', mustContain: ['CHANNEL_NAMES', 'terminal', 'listen:imessage', 'refused `listen-channel-invalid`', 'refusal names the accepted ones'],
      mustNotContain: ['telegram, slack, signal or whatsapp'],
    },
    ...['bots-run-auto.yaml', 'bots-run-confirm.yaml'].map((name): Site => ({
      group: 'command', name: `${name} channel rule`, path: `.skilled/commands/bots/assets/${name}`,
      view: (text) => lineWith(text, '  channel:'),
      mode: 'rule', mustContain: ['CHANNEL_NAMES', 'terminal', 'CLI refusal names the accepted ones'],
      mustNotContain: ['telegram, slack, signal or whatsapp'],
    })),
    {
      group: 'command', name: 'bots-run presentation channel rule', path: '.skilled/commands/bots/assets/bots-run-presentation.txt',
      view: (text) => lineWith(text, '| `channel` |'),
      mode: 'rule', mustContain: ['CHANNEL_NAMES', 'terminal', 'CLI refusal names the accepted ones'],
      mustNotContain: ['telegram, slack, signal or whatsapp'],
    },
    {
      group: 'command', name: 'command catalog link rule', path: '.skilled/commands/README.txt',
      view: (text) => lineWith(text, '| Run |'),
      mode: 'rule', mustContain: ['any network channel', 'CHANNEL_NAMES', 'terminal'],
      mustNotContain: ['Telegram, Slack, Signal or WhatsApp'],
    },
    {
      group: 'command', name: 'playbook delivery list read at runtime', path: 'skilled-bot-execution/manual-testing-playbook/channels/queue-unknown-not-retried.md',
      view: (text) => typicalPlaybookView(text),
      mode: 'rule', mustContain: ['CHANNEL_NAMES', 'desktop'],
      mustNotContain: ['five names', 'four channels', 'count=5', 'four delivery names'],
    },
    {
      group: 'command', name: 'USER-GUIDE schedule job channel rule', path: 'USER-GUIDE.md', text: userGuide,
      view: (text) => paragraphWith(text, 'The channel is any network channel the runtime names'),
      mode: 'rule', mustContain: ['CHANNEL_NAMES', 'terminal', 'listen:imessage'],
    },
    {
      group: 'command', name: 'USER-GUIDE listener channel rule', path: 'USER-GUIDE.md', text: userGuide,
      view: (text) => between(text, '### 7.18 Keep a listener running', 'Listener health is the sign'),
      mode: 'rule', mustContain: ['CHANNEL_NAMES', 'terminal', 'listen:imessage'],
      mustNotContain: ['The four channels are'],
    },
    // ── Operator docs ──
    {
      group: 'operator', name: 'SKILL channel pointer', path: 'SKILL.md',
      view: (text) => paragraphWith(text, '`bots channel` belongs to run as well'),
      mode: 'pointer', required: NETWORK, pointerMarkers: ['messaging-channels.md'], checkPartial: true,
    },
    {
      group: 'operator', name: 'README channel pointer', path: 'README.md',
      view: (text) => lineWith(text, 'links a chat with `bots channel`'),
      mode: 'pointer', required: NETWORK, pointerMarkers: ['messaging-channels.md'], checkPartial: true,
    },
    {
      group: 'operator', name: 'execution SKILL channel pointer', path: 'skilled-bot-execution/SKILL.md',
      view: (text) => paragraphWith(text, '`bots channel` lives here too'),
      mode: 'pointer', required: NETWORK, pointerMarkers: ['messaging-channels.md'], checkPartial: true,
    },
    {
      group: 'operator', name: 'execution SKILL request pointer', path: 'skilled-bot-execution/SKILL.md',
      view: (text) => lineWith(text, '- A request to link a chat'),
      mode: 'pointer', required: NETWORK, pointerMarkers: ['messaging-channels.md'], checkPartial: true,
    },
    {
      group: 'operator', name: 'root README channel pointer', path: 'repo:README.md',
      view: (text) => paragraphWith(text, '`bots channel` links a chat'),
      mode: 'pointer', required: NETWORK, pointerMarkers: ['messaging-channels.md'], checkPartial: true,
    },
    {
      group: 'operator', name: 'graph metadata link phrases', path: 'graph-metadata.json',
      view: (text) => text,
      mode: 'enumerated', required: NETWORK,
    },
    {
      group: 'operator', name: 'INSTALL-GUIDE messaging row pointer', path: 'INSTALL-GUIDE.md',
      view: (text) => lineWith(text, '| Messaging clients |'),
      mode: 'pointer', required: NETWORK, pointerMarkers: ['messaging-channels.md', 'CHANNEL_NAMES'],
    },
    {
      group: 'operator', name: 'INSTALL-GUIDE ingress row', path: 'INSTALL-GUIDE.md',
      view: (text) => lineWith(text, '| `signal-cli`, `cloudflared` and an HTTPS tunnel or ingress |'),
      mode: 'enumerated', required: ['signal', 'whatsapp', 'teams', 'webpush', 'sms'],
    },
    {
      group: 'operator', name: 'INSTALL-GUIDE channel step table', path: 'INSTALL-GUIDE.md',
      view: (text) => between(text, 'The steps each channel walks, in order:', '`<base>` is `--secret`'),
      mode: 'enumerated', required: NETWORK,
    },
    {
      group: 'operator', name: 'INSTALL-GUIDE removal lines', path: 'INSTALL-GUIDE.md',
      view: (text) => between(text, 'When the record held the channel', 'A tool setup installed asks its own yes'),
      mode: 'enumerated', required: NETWORK,
    },
    {
      group: 'operator', name: 'INSTALL-GUIDE first-run prompts exclude imessage', path: 'INSTALL-GUIDE.md',
      view: (text) => between(text, 'steps, in the order the run walks them', 'The `font` step'),
      mode: 'enumerated', required: NETWORK,
      exclusions: [{ channel: 'imessage', reason: 'first run asks no imessage prompt; the gate needs a Mac and the operator terms review' }],
    },
    {
      group: 'operator', name: 'USER-GUIDE delivery set', path: 'USER-GUIDE.md',
      view: (text) => paragraphWith(text, '`delivery` takes `local-only`'),
      mode: 'pointer', required: NETWORK, pointerMarkers: ['CHANNEL_NAMES', 'messaging-channels.md'],
    },
    {
      group: 'operator', name: 'USER-GUIDE refusal sample known list', path: 'USER-GUIDE.md',
      view: (text) => lineWith(text, 'FAIL: delivery-channel-unknown'),
      mode: 'enumerated', required: NETWORK,
    },
    {
      group: 'operator', name: 'USER-GUIDE reserved ports', path: 'USER-GUIDE.md',
      view: (text) => lineWith(text, 'are reserved.'),
      mode: 'rule', mustContain: ['47810', '8080', '8787', '8788', '8789', '8790', 'Teams', 'webpush', 'SMS'],
    },
    {
      group: 'operator', name: 'USER-GUIDE walkthrough intro pointer', path: 'USER-GUIDE.md',
      view: (text) => paragraphWith(text, 'A linked chat lets the people on your roster'),
      mode: 'pointer', required: NETWORK, pointerMarkers: ['messaging-channels.md'], checkPartial: true,
    },
    ...([
      ['### 7.8 ntfy', 'ntfy', 'assets/channels/ntfy.md', '#8-ntfy'],
      ['### 7.9 Discord', 'discord', 'assets/channels/discord.md', '#9-discord'],
      ['### 7.10 Microsoft Teams', 'teams', 'assets/channels/teams.md', '#10-microsoft-teams'],
      ['### 7.11 Web push', 'webpush', 'assets/channels/webpush.md', '#11-web-push'],
      ['### 7.12 iMessage', 'imessage', null, '#12-imessage'],
      ['### 7.13 SMS', 'sms', 'assets/channels/sms.md', '#13-sms'],
      ['### 7.14 Email', 'email', 'assets/channels/email.md', '#14-email'],
      ['### 7.15 Matrix', 'matrix', 'assets/channels/matrix.md', '#15-matrix'],
    ] as const).map(([heading, channel, sheet, anchor]): Site => ({
      group: 'operator', name: `USER-GUIDE ${channel} walkthrough`, path: 'USER-GUIDE.md',
      view: (text) => between(text, heading, channel === 'matrix' ? '**What every channel shares**' : '### 7.'),
      mode: 'rule',
      mustContain: sheet === null ? [`messaging-channels.md${anchor}`] : [sheet, `messaging-channels.md${anchor}`],
    })),
    {
      group: 'operator', name: 'USER-GUIDE start gate callers', path: 'USER-GUIDE.md',
      view: (text) => paragraphWith(text, 'Every transport that accepts inbound text'),
      mode: 'enumerated', required: START_GATE_SET,
    },
    {
      group: 'operator', name: 'USER-GUIDE WhatsApp ingress note', path: 'USER-GUIDE.md',
      view: (text) => paragraphWith(text, 'Teams, webpush and SMS each bind a loopback listener'),
      mode: 'enumerated', required: ['teams', 'webpush', 'sms'],
    },
    {
      group: 'operator', name: 'USER-GUIDE terminal refusal sample', path: 'USER-GUIDE.md',
      view: (text) => paragraphWith(text, '`bots schedule install listen:terminal` is refused'),
      mode: 'enumerated', required: NETWORK,
    },
    {
      group: 'operator', name: 'USER-GUIDE first-run prompts', path: 'USER-GUIDE.md',
      view: (text) => paragraphWith(text, 'The steps run in this order:'),
      mode: 'rule', mustContain: ['CONFIGURED_CHANNELS', 'imessage', 'INSTALL-GUIDE.md'],
      mustNotContain: ['for `telegram`, `slack`, `signal` and `whatsapp`'],
    },
    // ── Reference, architecture and catalog ──
    {
      group: 'reference', name: 'reference names every channel', path: 'skilled-bot-execution/references/messaging-channels.md',
      view: (text) => text,
      mode: 'enumerated', required: NETWORK,
    },
    {
      group: 'reference', name: 'reference edit set', path: 'skilled-bot-execution/references/messaging-channels.md',
      view: (text) => paragraphWith(text, 'A prompt answered on a channel whose `CAPABILITY_MATRIX` row declares edit'),
      mode: 'enumerated', required: EDIT_SET,
    },
    {
      group: 'reference', name: 'reference attachment set', path: 'skilled-bot-execution/references/messaging-channels.md',
      view: (text) => paragraphWith(text, 'is not taken. The first one'),
      mode: 'enumerated', required: ATTACHMENT_SET,
    },
    {
      group: 'reference', name: 'reference seen windows', path: 'skilled-bot-execution/references/messaging-channels.md',
      view: (text) => between(text, '### What the State Keeps', '### Dead Letters'),
      mode: 'enumerated', required: SEEN_SET,
    },
    {
      group: 'reference', name: 'reference 30 second timeout channels', path: 'skilled-bot-execution/references/messaging-channels.md',
      view: (text) => lineWith(text, 'gets no answer within 30 seconds'),
      mode: 'enumerated', required: TIMEOUT_SET,
    },
    {
      group: 'reference', name: 'reference channel-offline channels', path: 'skilled-bot-execution/references/messaging-channels.md',
      view: (text) => lineWith(text, 'The host could not reach the'),
      mode: 'enumerated', required: OFFLINE_SET,
    },
    {
      group: 'reference', name: 'reference thread none row', path: 'skilled-bot-execution/references/messaging-channels.md',
      view: (text) => lineWith(text, '| `none` |'),
      mode: 'enumerated', required: THREAD_NONE_SET,
    },
    {
      group: 'reference', name: 'reference reconcile no lookup row', path: 'skilled-bot-execution/references/messaging-channels.md',
      view: (text) => lineWith(text, 'No lookup by a client id'),
      mode: 'enumerated', required: NO_LOOKUP_SET,
    },
    {
      group: 'reference', name: 'ARCHITECTURE secrets importers', path: 'ARCHITECTURE.md',
      view: (text) => lineStarting(text, '| `secrets.ts` |'),
      mode: 'rule', members: importersOf('secrets'),
    },
    ...(['channel', 'channel-link', 'channel-approval', 'channel-queue'] as const).map((moduleName): Site => ({
      group: 'reference', name: `ARCHITECTURE ${moduleName} module row`, path: 'ARCHITECTURE.md',
      view: (text) => lineStarting(text, `| \`${moduleName}.ts\` |`),
      mode: 'rule', members: [...new Set([...localImports(`${moduleName}.ts`), ...importersOf(moduleName)])],
    })),
    ...NETWORK.map((channel): Site => ({
      group: 'reference', name: `ARCHITECTURE channel-${channel} transport row`, path: 'ARCHITECTURE.md',
      view: (text) => lineStarting(text, `| \`channel-${channel}.ts\` |`),
      mode: 'rule', members: [...new Set([...localImports(`channel-${channel}.ts`), 'channel-setup'])],
    })),
    {
      group: 'reference', name: 'ARCHITECTURE channel setup row', path: 'ARCHITECTURE.md',
      view: (text) => lineStarting(text, '| `channel-setup.ts` |'),
      mode: 'rule', members: localImports('channel-setup.ts'),
    },
    {
      group: 'reference', name: 'ARCHITECTURE start gate callers', path: 'ARCHITECTURE.md',
      view: (text) => paragraphWith(text, 'Every transport that accepts inbound text'),
      mode: 'enumerated', required: START_GATE_SET,
    },
    {
      group: 'reference', name: 'ARCHITECTURE edit callers', path: 'ARCHITECTURE.md',
      view: (text) => paragraphWith(text, 'declares edit (Telegram, Slack, Discord, Teams and Matrix)'),
      mode: 'enumerated', required: EDIT_SET,
    },
    {
      group: 'reference', name: 'ARCHITECTURE transport table', path: 'ARCHITECTURE.md',
      view: (text) => between(text, '| Transport | How it connects |', '- **Listeners.**'),
      mode: 'enumerated', required: NETWORK,
    },
    {
      group: 'reference', name: 'ARCHITECTURE network edge', path: 'ARCHITECTURE.md',
      view: (text) => between(text, '**The network edge.**', 'A chat may start a run only when'),
      mode: 'enumerated', required: NETWORK,
      mustContain: ['8787', '8788', '8789', '8790', '8080'],
    },
    {
      group: 'reference', name: 'architecture map channels panel', path: 'assets/architecture-map.html',
      view: (text) => between(text, '<section class="figure" id="map-channels">', '<section class="figure" id="map-bar">'),
      mode: 'enumerated', required: NETWORK,
      mustContain: ['8790', '8789', '8788', 'webpush', 'Teams', 'SMS'],
    },
    {
      group: 'reference', name: 'lib README edit set', path: 'backend/lib/README.md',
      view: (text) => lineStarting(text, '| `channel.ts` |'),
      mode: 'enumerated', required: EDIT_SET,
    },
    {
      group: 'reference', name: 'lib README channel setup list', path: 'backend/lib/README.md',
      view: (text) => lineStarting(text, '| `channel-setup.ts` |'),
      mode: 'enumerated', required: NETWORK,
    },
    {
      group: 'reference', name: 'lib README module rows', path: 'backend/lib/README.md',
      view: (text) => text,
      mode: 'rule', members: NETWORK.map((channel) => `| \`channel-${channel}.ts\` |`),
    },
    {
      group: 'reference', name: 'lib README listener-backoff row', path: 'backend/lib/README.md',
      view: (text) => lineStarting(text, '| `listener-backoff.ts` |'),
      mode: 'rule', mustContain: ['every listener that reconnects'],
      mustNotContain: ['Telegram, Slack and Signal', 'Telegram, Slack, Signal and Matrix'],
    },
    {
      group: 'reference', name: 'listener-backoff comment', path: 'backend/lib/listener-backoff.ts',
      view: (text) => text,
      mode: 'rule', mustContain: ['every\n// polling or socket listener'],
      mustNotContain: ['Telegram, Slack and Signal'],
    },
    {
      group: 'reference', name: 'feature catalog delivery set', path: 'skilled-bot-execution/references/feature-catalog/feature-catalog.md',
      view: (text) => paragraphWith(text, 'The shipped channels are'),
      mode: 'pointer', required: NETWORK, pointerMarkers: ['CHANNEL_NAMES'], checkPartial: false,
      mustContain: ['desktop'],
    },
    {
      group: 'reference', name: 'feature catalog messaging description', path: 'skilled-bot-execution/references/feature-catalog/feature-catalog.md',
      view: (text) => paragraphWith(text, 'Lets a roster member answer a bot'),
      mode: 'rule', mustContain: ['any configured network channel'],
      mustNotContain: ['Telegram, Slack, Signal, WhatsApp or the terminal'],
    },
    {
      group: 'reference', name: 'feature catalog messaging edit set', path: 'skilled-bot-execution/references/feature-catalog/feature-catalog.md',
      view: (text) => paragraphWith(text, 'Every channel whose `CAPABILITY_MATRIX` row declares edit'),
      mode: 'enumerated', required: EDIT_SET,
    },
    {
      group: 'reference', name: 'operator catalog messaging description', path: 'skilled-bot-execution/references/feature-catalog/features--messages-and-tickets.md', text: operatorCatalog,
      view: (text) => paragraphWith(text, 'Lets a roster member answer a bot'),
      mode: 'rule', mustContain: ['any configured network channel'],
      mustNotContain: ['Telegram, Slack, Signal, WhatsApp or the terminal'],
    },
    {
      group: 'reference', name: 'operator catalog button set', path: 'skilled-bot-execution/references/feature-catalog/features--messages-and-tickets.md',
      view: (text) => paragraphWith(text, 'declares buttons'),
      mode: 'enumerated', required: BUTTON_SET,
    },
    {
      group: 'reference', name: 'operator catalog edit set', path: 'skilled-bot-execution/references/feature-catalog/features--messages-and-tickets.md',
      view: (text) => paragraphWith(text, 'declares edit'),
      mode: 'enumerated', required: EDIT_SET,
    },
    {
      group: 'reference', name: 'run-delivery shipped channels', path: 'skilled-bot-execution/references/feature-catalog/features--messages-and-tickets.md',
      view: (text) => paragraphWith(text, 'The shipped channels are'),
      mode: 'pointer', required: NETWORK, pointerMarkers: ['CHANNEL_NAMES'], checkPartial: false,
      mustContain: ['desktop'],
    },
    {
      group: 'reference', name: 'launchd installer listener rule', path: 'skilled-bot-scheduling/references/feature-catalog/features.md',
      view: (text) => paragraphWith(text, 'The id `listen:<channel>` is one channel'),
      mode: 'rule', mustContain: ['CHANNEL_NAMES', 'terminal', 'listen:imessage'],
      mustNotContain: ['telegram, slack, signal, whatsapp, ntfy, discord, imessage, sms or matrix'],
    },
    {
      group: 'reference', name: 'bot conversations chat channels', path: 'skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md',
      view: (text) => paragraphWith(text, 'whose trust tier grants chat'),
      mode: 'enumerated', required: CHAT_SET,
    },
    // ── Playbook conversation skip rule ──
    {
      group: 'reference', name: 'playbook non-approver provider rule', path: 'skilled-bot-execution/manual-testing-playbook/conversations/channel-non-approver.md',
      view: (text) => paragraphWith(text, 'records `SKIP`'),
      mode: 'enumerated', required: NETWORK,
    },
    {
      group: 'reference', name: 'playbook link-and-reply provider rule', path: 'skilled-bot-execution/manual-testing-playbook/conversations/channel-link-and-reply.md',
      view: (text) => text.split('\n\n').filter((block) => block.includes('real provider account')).join('\n\n'),
      mode: 'enumerated', required: NETWORK,
    },
  ];
  // Keep the read files referenced so an accidentally missing path fails early.
  void schedule; void arch; void messaging; void installGuide;
  return sites;
}

/** The playbook's delivery commands and expected text, with the old fixed counts ruled out. */
function typicalPlaybookView(text: string): string {
  return text;
}

// The public copy has a front page of its own as root README and no command catalog, so the sites outside the bots
// skill hold for the whole repository only. Inside Skilled every site stays, so a moved guide fails its case.
const SITES = buildSites().filter((site) => HAS_SKILLED
  || site.text !== undefined
  || (!site.path.startsWith('repo:') && existsSync(resolve(site.path.startsWith('.skilled/') ? REAL_CHECKOUT : SKILL, site.path))));

describe('help lists', () => {
  it('derives the channel link and listen entries from channelLists()', () => {
    expect(cli.channelLists().network).toEqual(NETWORK);
    expect(cli.channelLists().listen).toEqual([...NETWORK, 'terminal']);
    expect(CLI_SOURCE).toContain('helpNameList(channelLists().network)');
    expect(CLI_SOURCE).toContain('helpNameList(channelLists().listen)');
    for (const site of SITES.filter((entry) => entry.group === 'help')) expect(auditSite(site), site.name).toEqual([]);
  });
});

describe('command assets and docs', () => {
  it('state the channel registry rule and close the old hand lists', () => {
    for (const site of SITES.filter((entry) => entry.group === 'command')) expect(auditSite(site), site.name).toEqual([]);
    expect(read('.skilled/commands/bots/schedule.md')).not.toContain('telegram, slack, signal or whatsapp');
  });
});

describe('operator docs and catalog', () => {
  it('name every channel or point at the channel reference', () => {
    for (const site of SITES.filter((entry) => entry.group === 'operator')) expect(auditSite(site), site.name).toEqual([]);
  });
});

describe('reference and architecture sites', () => {
  it('hold every capability-scoped set the code derives', () => {
    for (const site of SITES.filter((entry) => entry.group === 'reference')) expect(auditSite(site), site.name).toEqual([]);
  });

  it('reference names every channel', () => {
    const site = SITES.find((entry) => entry.name === 'reference names every channel');
    if (site === undefined) throw new Error('the reference site is missing');
    expect(auditSite(site)).toEqual([]);
    for (const channel of NETWORK) expect(namedChannels(read(site.path)).has(channel), channel).toBe(true);
  });
});

describe('the guard exclusions carry their reasons', () => {
  it('names each exclusion and why it is left out', () => {
    const exclusions = SITES.flatMap((site) => site.exclusions ?? []);
    expect(exclusions.length).toBeGreaterThan(0);
    for (const item of exclusions) {
      expect(item.channel.length).toBeGreaterThan(0);
      expect(item.reason.trim().length).toBeGreaterThan(10);
    }
    expect(exclusions.map((item) => item.channel)).toContain('imessage');
  });
});

describe('guard fails on drift', () => {
  it('reports the site and the missing channel when a listed site drops one', () => {
    const site = SITES.find((entry) => entry.name === 'INSTALL-GUIDE channel step table');
    if (site === undefined) throw new Error('the guard site is missing');
    const original = siteText(site);
    const view = site.view(original);
    expect(namedChannels(view).has('matrix')).toBe(true);
    const mutated = original.replace(view, view.replace(/matrix/gi, 'other'));
    const issues = auditSite(site, mutated);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.some((issue) => issue.includes('matrix') && issue.includes('INSTALL-GUIDE.md'))).toBe(true);
  });

  it('fails when the registry gains a channel no site names', () => {
    const site = SITES.find((entry) => entry.name === 'INSTALL-GUIDE channel step table');
    if (site === undefined) throw new Error('the guard site is missing');
    const extended = { ...site, required: [...(site.required ?? []), 'pigeon'] };
    const issues = auditSite(extended);
    expect(issues.some((issue) => issue.includes('pigeon') && issue.includes('INSTALL-GUIDE.md'))).toBe(true);
  });
});
