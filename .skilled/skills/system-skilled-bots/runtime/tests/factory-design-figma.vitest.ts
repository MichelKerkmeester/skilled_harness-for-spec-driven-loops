// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Design Snapshot Tests
// ───────────────────────────────────────────────────────────────────
//
// The Figma reads against a loopback fake: how many calls a check costs, what
// lies on disk after it and how each kind of refusal ends. No real token is
// used and nothing outside this machine is asked.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { freezeDesign, variantNames } from '../factory/design-figma.js';
import { cleanupTemp, tempDir } from './support.js';

import type { ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

import type { DesignTarget, FreezeInput } from '../factory/design-figma.js';

// ───────────────────────────────────────────────────────────────────
// 1. FAKE FIGMA
// ───────────────────────────────────────────────────────────────────

const TOKEN = 'figd_test-token-value';
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('picture')]);
const NOW = new Date('2026-12-22T10:00:00.000Z');

const NODES: Record<string, unknown> = {
  '12:340': { document: { id: '12:340', name: 'Checkout', type: 'FRAME' }, components: { '7:1': { key: 'k-button-m', componentSetId: '7:0' } }, componentSets: { '7:0': { key: 'k-button' } } },
  '5:20': {
    document: {
      id: '5:20',
      name: 'Button',
      type: 'COMPONENT_SET',
      children: [
        { id: '5:21', name: 'State=Default', type: 'COMPONENT' },
        { id: '5:22', name: 'State=Hover', type: 'COMPONENT' },
        { id: '5:23', name: 'State=Disabled', type: 'COMPONENT' },
      ],
    },
    components: {},
    componentSets: {},
  },
  '6:1': { document: { id: '6:1', name: 'Logo', type: 'COMPONENT' }, components: {}, componentSets: {} },
};

const PAGE: DesignTarget = { name: 'Checkout', design: { fileKey: 'APP', nodeId: '12:340' }, states: [{ variant: null }] };
const BUTTON: DesignTarget = { name: 'Button', design: { fileKey: 'APP', nodeId: '5:20' }, states: [{ variant: 'State=Default' }, { variant: 'State=Hover' }] };

type Kind = 'nodes' | 'images' | 'picture';
type Answer = (response: ServerResponse, url: URL) => void;

interface FakeFigma {
  apiBase: string;
  /** Each request with the token it carried, so a test can count calls and see where the token went. */
  requests: Array<{ kind: Kind; url: URL; token: string | undefined }>;
  /** Answers that replace the normal one, each used once. */
  next: Partial<Record<Kind, Answer[]>>;
  version: string;
  close(): Promise<void>;
}

const fakes: FakeFigma[] = [];

afterEach(async () => {
  for (const fake of fakes.splice(0)) await fake.close();
  cleanupTemp();
});

function json(response: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
  response.writeHead(status, { 'Content-Type': 'application/json', ...headers });
  response.end(JSON.stringify(body));
}

async function startFakeFigma(): Promise<FakeFigma> {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', fake.apiBase);
    const kind: Kind = url.pathname.startsWith('/v1/files/') ? 'nodes' : url.pathname.startsWith('/v1/images/') ? 'images' : 'picture';
    fake.requests.push({ kind, url, token: request.headers['x-figma-token'] as string | undefined });
    const other = fake.next[kind]?.shift();
    if (other !== undefined) return other(response, url);
    const ids = url.searchParams.get('ids')?.split(',') ?? [];
    if (kind === 'nodes') {
      const nodes = Object.fromEntries(ids.map((id) => [id, NODES[id] ?? null]));
      return json(response, 200, { name: 'App', version: fake.version, lastModified: '2026-12-21T09:00:00Z', nodes });
    }
    if (kind === 'images') {
      return json(response, 200, { err: null, images: Object.fromEntries(ids.map((id) => [id, `${fake.apiBase}/picture/${id}`])) });
    }
    response.writeHead(200, { 'Content-Type': 'image/png' });
    response.end(Buffer.concat([PNG, Buffer.from(url.pathname)]));
  });
  await new Promise<void>((settle) => server.listen(0, '127.0.0.1', settle));
  const fake: FakeFigma = {
    apiBase: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    requests: [],
    next: {},
    version: '100',
    close: () => new Promise<void>((settle) => {
      server.closeAllConnections();
      server.close(() => settle());
    }),
  };
  fakes.push(fake);
  return fake;
}

function freeze(fake: FakeFigma, folder: string, targets: DesignTarget[] = [PAGE, BUTTON], overrides: Partial<FreezeInput> = {}) {
  return freezeDesign({ folder, targets, fileKeys: ['APP', 'LIB'], token: TOKEN, apiBase: fake.apiBase, now: () => NOW, ...overrides });
}

function count(fake: FakeFigma, kind: Kind): number {
  return fake.requests.filter((request) => request.kind === kind).length;
}

function filesUnder(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
}

// ───────────────────────────────────────────────────────────────────
// 2. SNAPSHOT
// ───────────────────────────────────────────────────────────────────

describe('freezeDesign', () => {
  it('asks for nodes and images once for three rounds and keeps the first version', async () => {
    const fake = await startFakeFigma();
    const folder = join(tempDir(), 'design');
    const first = await freeze(fake, folder);
    fake.version = '101';
    const second = await freeze(fake, folder);
    const third = await freeze(fake, folder);
    expect(first).toMatchObject({ ok: true, value: { files: [{ fileKey: 'APP', version: '100', lastModified: '2026-12-21T09:00:00Z' }] } });
    expect(second).toEqual(first);
    expect(third).toEqual(first);
    expect([count(fake, 'nodes'), count(fake, 'images'), count(fake, 'picture')]).toEqual([1, 1, 3]);
    expect(fake.requests[1].url.searchParams.get('version')).toBe('100');
  });

  it('gives one picture per entry state, with its node and its bytes', async () => {
    const fake = await startFakeFigma();
    const frozen = await freeze(fake, join(tempDir(), 'design'));
    if (!frozen.ok) throw new Error(frozen.reason);
    expect(frozen.value.pictures.map(({ entry, variant, nodeId }) => [entry, variant, nodeId])).toEqual([
      ['Checkout', null, '12:340'], ['Button', 'State=Default', '5:21'], ['Button', 'State=Hover', '5:22'],
    ]);
    const hover = frozen.value.pictures[2];
    expect(hover.node).toMatchObject({ id: '5:22', type: 'COMPONENT' });
    expect(readFileSync(hover.path).toString('latin1')).toContain('/picture/5:22');
    expect(statSync(hover.path).mode & 0o777).toBe(0o600);
    expect(frozen.value.files[0].nodes['12:340'].componentSets).toEqual({ '7:0': { key: 'k-button' } });
    expect(variantNames(frozen.value.files[0].nodes['5:20'].document)).toEqual(['State=Default', 'State=Hover', 'State=Disabled']);
  });

  it('sends the token to the API alone and keeps it and the picture links out of the folder', async () => {
    const fake = await startFakeFigma();
    const folder = join(tempDir(), 'design');
    await freeze(fake, folder);
    expect(fake.requests.filter((request) => request.kind !== 'picture').map((request) => request.token)).toEqual([TOKEN, TOKEN]);
    expect(fake.requests.filter((request) => request.token === undefined)).toHaveLength(3);
    const stored = filesUnder(folder).map((file) => readFileSync(file, 'latin1')).join('');
    expect(stored).not.toContain(TOKEN);
    expect(stored).not.toContain(fake.apiBase);
  });

  it('asks each file on its own and once for a node two entries share', async () => {
    const fake = await startFakeFigma();
    const library: DesignTarget = { ...BUTTON, name: 'Library button', design: { fileKey: 'LIB', nodeId: '5:20' } };
    const frozen = await freeze(fake, join(tempDir(), 'design'), [PAGE, { ...PAGE, name: 'Checkout again' }, library]);
    expect(frozen).toMatchObject({ ok: true, value: { files: [{ fileKey: 'APP' }, { fileKey: 'LIB' }] } });
    expect([count(fake, 'nodes'), count(fake, 'images')]).toEqual([2, 2]);
    expect(fake.requests[0].url.searchParams.get('ids')).toBe('12:340');
  });

  it('takes a component without variants by its own name', async () => {
    const fake = await startFakeFigma();
    const logo: DesignTarget = { name: 'Logo', design: { fileKey: 'APP', nodeId: '6:1' }, states: [{ variant: 'Logo' }] };
    expect(await freeze(fake, join(tempDir(), 'design'), [logo])).toMatchObject({ ok: true, value: { pictures: [{ nodeId: '6:1' }] } });
  });

  it('throws when a frozen folder is asked for a design it does not hold', async () => {
    const fake = await startFakeFigma();
    const folder = join(tempDir(), 'design');
    await freeze(fake, folder, [PAGE]);
    await expect(freeze(fake, folder, [PAGE, BUTTON])).rejects.toThrow('design-not-frozen: 5:20');
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. REFUSALS
// ───────────────────────────────────────────────────────────────────

describe('design-missing', () => {
  it('refuses a file outside the profile before any call', async () => {
    const fake = await startFakeFigma();
    const foreign: DesignTarget = { ...PAGE, name: 'Foreign', design: { fileKey: 'OTHER', nodeId: '1:1' } };
    expect(await freeze(fake, join(tempDir(), 'design'), [PAGE, foreign])).toEqual({
      ok: false, reason: 'design-missing', detail: 'Foreign: file OTHER is not in design.fileKeys', notBefore: null,
    });
    expect(fake.requests).toEqual([]);
  });

  it('names every entry whose node is null and every variant the set lacks', async () => {
    const fake = await startFakeFigma();
    const folder = join(tempDir(), 'design');
    const gone: DesignTarget = { ...PAGE, name: 'Gone', design: { fileKey: 'APP', nodeId: '99:1' } };
    const renamed: DesignTarget = { ...BUTTON, states: [{ variant: 'State=Pressed' }] };
    expect(await freeze(fake, folder, [PAGE, gone, renamed])).toEqual({
      ok: false, reason: 'design-missing', detail: 'Gone: node 99:1, Button: variant State=Pressed', notBefore: null,
    });
    expect(count(fake, 'images')).toBe(0);
    expect(existsSync(folder) ? filesUnder(folder) : []).toEqual([]);
  });

  it('reads a picture Figma could not draw as missing, and the next check asks again', async () => {
    const fake = await startFakeFigma();
    const folder = join(tempDir(), 'design');
    fake.next.images = [(response) => json(response, 200, { err: null, images: { '12:340': null } })];
    expect(await freeze(fake, folder, [PAGE])).toMatchObject({ ok: false, reason: 'design-missing', detail: 'Checkout: no picture of node 12:340' });
    expect(await freeze(fake, folder, [PAGE])).toMatchObject({ ok: true });
    expect(count(fake, 'nodes')).toBe(2);
  });

  it.each([403, 404])('needs a person for HTTP %i, and the text holds no token', async (status) => {
    const fake = await startFakeFigma();
    fake.next.nodes = [(response) => json(response, status, { status, err: `Invalid token ${TOKEN}` })];
    const refused = await freeze(fake, join(tempDir(), 'design'));
    expect(refused).toEqual({ ok: false, reason: 'design-missing', detail: `file APP: HTTP ${status}: Invalid token [token]`, notBefore: null });
  });
});

describe('design-unavailable', () => {
  it('names the time Figma gives with a 429', async () => {
    const fake = await startFakeFigma();
    fake.next.nodes = [(response) => json(response, 429, { status: 429, err: 'Rate limit exceeded' }, { 'Retry-After': '90' })];
    expect(await freeze(fake, join(tempDir(), 'design'))).toEqual({
      ok: false, reason: 'design-unavailable', detail: 'file APP: HTTP 429: Rate limit exceeded', notBefore: '2026-12-22T10:01:30.000Z',
    });
    expect(fake.requests).toHaveLength(1);
  });

  it.each(['soon', '99999999999999999999'])('gives no time for the unusable wait %s', async (wait) => {
    const fake = await startFakeFigma();
    fake.next.nodes = [(response) => json(response, 429, {}, { 'Retry-After': wait })];
    expect(await freeze(fake, join(tempDir(), 'design'))).toMatchObject({ reason: 'design-unavailable', notBefore: null });
  });

  it('spends no second nodes call after a 429 on the images', async () => {
    const fake = await startFakeFigma();
    const folder = join(tempDir(), 'design');
    fake.next.images = [(response) => json(response, 429, {}, { 'Retry-After': '5' })];
    expect(await freeze(fake, folder)).toMatchObject({ ok: false, reason: 'design-unavailable' });
    expect(await freeze(fake, folder)).toMatchObject({ ok: true });
    expect([count(fake, 'nodes'), count(fake, 'images')]).toEqual([1, 2]);
  });

  it('spends no second images call after a failed download', async () => {
    const fake = await startFakeFigma();
    const folder = join(tempDir(), 'design');
    fake.next.picture = [
      (response) => { response.writeHead(200); response.end(PNG); },
      (response) => { response.writeHead(503); response.end(); },
    ];
    expect(await freeze(fake, folder)).toMatchObject({ ok: false, reason: 'design-unavailable', detail: 'file APP: picture of 5:21: HTTP 503' });
    expect(await freeze(fake, folder)).toMatchObject({ ok: true });
    expect([count(fake, 'nodes'), count(fake, 'images'), count(fake, 'picture')]).toEqual([1, 1, 4]);
  });

  it('asks for new links when the old ones have lapsed', async () => {
    const fake = await startFakeFigma();
    const folder = join(tempDir(), 'design');
    fake.next.picture = [(response) => { response.writeHead(403); response.end(); }];
    expect(await freeze(fake, folder, [PAGE])).toMatchObject({ ok: false, reason: 'design-unavailable' });
    expect(await freeze(fake, folder, [PAGE])).toMatchObject({ ok: true });
    expect([count(fake, 'nodes'), count(fake, 'images')]).toEqual([1, 2]);
  });

  it.each<[string, Kind, Answer]>([
    ['a server error', 'nodes', (response) => json(response, 500, {})],
    ['a page in place of JSON', 'nodes', (response) => { response.writeHead(200); response.end('<html>'); }],
    ['an answer without a version', 'nodes', (response) => json(response, 200, { nodes: { '12:340': NODES['12:340'] } })],
    ['an answer without the asked node', 'nodes', (response) => json(response, 200, { version: '1', lastModified: 'x', nodes: {} })],
    ['a dropped connection', 'nodes', (response) => { response.destroy(); }],
    ['an images error under 200', 'images', (response) => json(response, 200, { err: 'Render timeout', images: {} })],
    ['a download that is no PNG', 'picture', (response) => { response.writeHead(200); response.end('<Error/>'); }],
  ])('never reads %s as a design', async (_label, kind, answer) => {
    const fake = await startFakeFigma();
    fake.next[kind] = [answer];
    const refused = await freeze(fake, join(tempDir(), 'design'), [PAGE]);
    expect(refused).toMatchObject({ ok: false, reason: 'design-unavailable', notBefore: null });
    expect(JSON.stringify(refused)).not.toContain(TOKEN);
  });
});
