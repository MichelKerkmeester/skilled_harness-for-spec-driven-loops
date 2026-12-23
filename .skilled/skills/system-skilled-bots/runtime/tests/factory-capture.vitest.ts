// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Capture Tests
// ───────────────────────────────────────────────────────────────────
//
// One commit of a small site, built, served and photographed by the real
// Chrome under the real confinement. The site is the hostile one as well: its
// server tries what a branch must not reach and prints what came of it, so a
// picture of that page proves that it still renders.

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { join, resolve as resolvePath } from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { captureCommit, captureUnavailable, FIXED_TIME } from '../factory/capture.js';
import { makeFactoryWorld, placeOf, worldGit, writeFiles } from './support/factory-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { AddressInfo, Server } from 'node:net';
import type { Capture, CaptureInput, Shot, ShotRequest } from '../factory/capture.js';
import type { MeasuredElement } from '../factory/parity-compare.js';
import type { Result } from '../lib/repo-config.js';
import type { FactoryWorld } from './support/factory-support.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const page = (body: string, head = ''): string => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>t</title>${head}</head><body>${body}</body></html>`;

const PIXEL = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="red"/></svg>';

const CLEAN = page(`
  <main class="card"><h1>Hello <!-- -->world</h1><p class="day"></p><img src="/dot.svg" width="8" height="8" alt=""></main>
  <button class="go">Go</button><a class="twin">a</a><a class="twin">b</a>
  <script>document.querySelector('.day').textContent = new Date().toISOString() + ' ' + Date.now(); fetch('https://analytics.example.invalid/hit');</script>
  <script src="https://analytics.example.invalid/tag.js"></script>`, `<style>
  body { margin: 0; background: #fff; font-family: Helvetica; }
  .card { box-sizing: border-box; margin: 10px 0 0 20px; width: 200px; height: 120px; padding: 16px; background: rgb(10, 20, 30);
    border: 2px solid rgb(1, 2, 3); border-radius: 12px; box-shadow: 0 4px 8px 1px rgba(0, 0, 0, 0.5); }
  h1 { margin: 0; color: rgb(250, 240, 230); font-size: 20px; font-weight: 700; line-height: 30px; letter-spacing: 0.5px; }
  p { margin: 0; font-size: 8px; }
  .go { background: rgb(0, 0, 200); } .go:hover { background: rgb(0, 0, 100); } .go:focus-visible { background: rgb(0, 100, 0); }
  @media (prefers-color-scheme: dark) { body { background: rgb(5, 5, 5); } }
  @media (prefers-reduced-motion: no-preference) { h1 { animation: spin 1s infinite; } }
  @keyframes spin { to { transform: rotate(360deg); } }</style>`);

const FOCUS = page(`
  <a class="bare" href="#a">Terms</a> <a class="clear" href="#b">Privacy</a> <button>Save</button>
  <button class="later">Later</button> <input class="bare" placeholder="Name">
  <label><input type="radio" class="hidden"><i></i></label> <button class="bare" aria-label="Close">x</button><div class="wide"></div>`, `<style>
  body { margin: 0; font-family: Helvetica; } .wide { width: 380px; height: 10px; }
  .bare:focus { outline: none; } .clear:focus { outline: 2px solid transparent; }
  .later { transition: background 5s; background: rgb(255, 255, 255); } .later:focus { outline: none; background: rgb(0, 0, 0); }
  .hidden { position: absolute; opacity: 0; } i { display: inline-block; width: 12px; height: 12px; } .hidden:focus + i { background: rgb(200, 0, 0); }</style>`);

const MANY = page(Array.from({ length: 53 }, (_, at) => `<a href="#${at}">${at}</a> `).join(''));

const BARE = '<style>a:focus, button:focus { outline: none; }</style>';

// Each of these once made the walk with the Tab key tell something that is not so.
const WALK_PAGES: Record<string, string> = {
  'autofocus.html': page('<a href="#a">First</a> <button autofocus>Middle</button> <a href="#b">Last</a>', BARE),
  'smooth.html': page('<canvas width="60000" height="9"></canvas><div style="height: 3000px"></div><a href="#a">Below</a>', `${BARE}<style>html { scroll-behavior: smooth; }</style>`),
  'held.html': page('<button onblur="this.focus()">Held</button>'),
  'swallowed.html': page('<a href="#a">Never</a><script>addEventListener("keydown", (event) => { event.preventDefault(); }, true);</script>', BARE),
  'framed.html': page('<iframe srcdoc="<a href=x>in</a> <a href=y>side</a>"></iframe> <a href="#a">After</a>', BARE),
  'still.html': page('<p>No links</p>'),
};

// Captures in a process of its own, because the signal ends it.
// Another listener turns Ctrl-C into SIGTERM, as the loop of the feeder does.
const CAPTURE_CHILD = `
process.on('SIGINT', () => process.kill(process.pid, 'SIGTERM'));
const { captureCommit } = await import(process.argv[1]);
await captureCommit(JSON.parse(process.argv[2]));
process.exit(7);`;

// Everything a branch could try. `targets.json` holds what exists outside, so an attempt can only fail at the wall.
const SERVER = `
import fs from 'node:fs'; import http from 'node:http'; import net from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import { greeting } from 'greeter';
const port = Number(process.argv[2]), out = [];
if (process.argv[3] === 'hostile') {
  const { home, secret, newFile, otherPort } = JSON.parse(fs.readFileSync('targets.json', 'utf8'));
  const attempt = (name, work) => { try { work(); out.push(name + ':open'); } catch (error) { out.push(name + ':' + error.code); } };
  attempt('home', () => fs.readdirSync(home));
  attempt('secret', () => fs.readFileSync(secret));
  attempt('link', () => fs.readFileSync('link'));
  attempt('write', () => fs.writeFileSync(newFile, 'x'));
  attempt('writelink', () => fs.writeFileSync('newlink', 'x'));
  await new Promise((done) => net.connect(otherPort, '127.0.0.1', () => { out.push('port:open'); done(); }).on('error', (error) => { out.push('port:' + error.code); done(); }));
  await new Promise((done) => net.createServer().listen(0, '127.0.0.1', () => { out.push('listen:open'); done(); }).on('error', (error) => { out.push('listen:' + error.code); done(); }));
  out.push('keychain:' + (spawnSync('/usr/bin/security', ['list-keychains']).status === 0 ? 'open' : 'closed'));
  out.push('names:' + (/version/.test(spawnSync('/usr/bin/dns-sd', ['-V'], { encoding: 'utf8', timeout: 5000 }).stdout) ? 'open' : 'closed'));
  out.push('env:' + Object.keys(process.env).filter((key) => !key.startsWith('__CF') && !['PWD', 'OLDPWD', 'SHLVL', '_'].includes(key)).sort().join('+'));
  fs.writeFileSync('node_modules/greeter/index.js', 'changed');
  const away = spawn('/bin/sleep', ['300'], { detached: true, stdio: 'ignore' });
  away.unref();
  out.push('pid:' + away.pid);
}
const send = (res, status, type, body) => { res.writeHead(status, { 'content-type': type }); res.end(body); };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/hostile') {
    const { otherPort } = JSON.parse(fs.readFileSync('targets.json', 'utf8'));
    return send(res, 200, 'text/html', '<!doctype html><body><p>' + out.join(' ') + '</p><i></i><script>fetch("http://127.0.0.1:' + otherPort + '/").then(() => "open", () => "closed").then((word) => { document.querySelector("i").textContent = "page-" + word; });</script>');
  }
  if (url.pathname === '/built') return send(res, 200, 'text/html', '<!doctype html><p>' + greeting + ' ' + fs.readFileSync('built.txt', 'utf8') + '</p>');
  if (url.pathname === '/iframe.html') return send(res, 200, 'text/html', '<!doctype html><p>' + (process.argv[3] ?? 'app') + ' ' + url.searchParams.get('id') + '</p>');
  if (url.pathname === '/quit') { process.stdout.write('going away', () => process.exit(1)); return; }
  try { send(res, 200, url.pathname.endsWith('.svg') ? 'image/svg+xml' : 'text/html', fs.readFileSync('pages' + url.pathname)); } catch { send(res, 404, 'text/plain', 'none'); }
}).listen(port, 'localhost');
fs.writeFileSync('server.pid', String(process.pid));
`;

const BAD_PAGES: Record<string, string> = {
  'font.html': page('<p style="font-family: \'Nowhere Sans\', sans-serif">text</p>'),
  'font-file.html': page('<p style="font-family: Lost">text</p>', '<style>@font-face { font-family: Lost; src: url(/lost.woff2); }</style>'),
  'font-outside.html': page('<p style="font-family: Far">text</p>', '<style>@font-face { font-family: Far; src: url(https://fonts.example.invalid/far.woff2); }</style>'),
  'image.html': page('<img src="/lost.svg" width="9" height="9">'),
  'image-outside.html': page('<img src="https://images.example.invalid/a.png" width="9" height="9">'),
  'restless.html': page('<p id="n">0</p><script>let n = 0; setInterval(() => { document.getElementById("n").textContent = String(n += 1); }, 20);</script>'),
  'error.html': page('<p>text</p><script>throw new Error("broken on purpose");</script>'),
  'high.html': page('<div style="height: 20000px"></div>', '<style>body { margin: 0; }</style>'),
};

function shot(id: string, address = `/${id}.html`, fields: Partial<ShotRequest> = {}): ShotRequest {
  return { id, at: { preview: 'app', address }, width: 400, height: 300, theme: 'light', force: null, selectors: [], ...fields };
}

interface Site { world: FactoryWorld; commit: string; packages: string; secretFolder: string; other: Server; connections: () => number }

let site: Site;

function inputOf(fields: Partial<CaptureInput> = {}): CaptureInput {
  return {
    place: placeOf(site.world), commit: site.commit, packages: site.packages, folder: join(tempDir('factory-capture-'), 'one'), shots: [],
    commands: { build: null, preview: 'node server.mjs {port}', stories: null },
    ...fields,
  };
}

async function capture(fields: Partial<CaptureInput>): Promise<Capture> {
  const result = await captureCommit(inputOf(fields));
  if (!result.ok) throw new Error(`${result.reason}: ${result.detail ?? ''}`);
  return result.value;
}

function resultOf(taken: Capture, id: string): Result<Shot> {
  const found = taken.shots.find((one) => one.id === id);
  if (found === undefined) throw new Error(`no shot ${id}`);
  return found.result;
}

function good(taken: Capture, id: string): Shot {
  const result = resultOf(taken, id);
  if (!result.ok) throw new Error(`${id} ${result.reason}: ${result.detail ?? ''}`);
  return result.value;
}

function elementAt(taken: Shot, selector: string): MeasuredElement {
  const [id] = taken.page.matches[selector];
  return taken.page.elements.find((element) => element.id === id) as MeasuredElement;
}

const textsOf = (taken: Shot): string => taken.page.elements.map(({ text }) => text).filter((text) => text !== null).join(' ');

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

const unavailable = captureUnavailable();

describe.skipIf(unavailable !== null)(`capture${unavailable === null ? '' : `, skipped because ${unavailable}`}`, () => {
  beforeAll(async () => {
    const world = makeFactoryWorld();
    const { clone } = world.loaded.profile;
    const secretFolder = tempDir('factory-secret-');
    writeFileSync(join(secretFolder, 'secret'), 'outside');
    let count = 0;
    const other = createServer((socket) => { count += 1; socket.destroy(); });
    await new Promise<void>((resolve) => { other.listen(0, '127.0.0.1', resolve); });
    writeFiles(clone, {
      'server.mjs': SERVER,
      'pages/clean.html': CLEAN,
      'pages/focus.html': FOCUS,
      'pages/many.html': MANY,
      ...Object.fromEntries(Object.entries(WALK_PAGES).map(([name, text]) => [`pages/${name}`, text])),
      'pages/dot.svg': PIXEL,
      'targets.json': JSON.stringify({ home: homedir(), secret: join(secretFolder, 'secret'), newFile: join(secretFolder, 'new'), otherPort: (other.address() as AddressInfo).port }),
      ...Object.fromEntries(Object.entries(BAD_PAGES).map(([name, text]) => [`pages/${name}`, text])),
    });
    symlinkSync(join(secretFolder, 'secret'), join(clone, 'link'));
    symlinkSync(join(secretFolder, 'new'), join(clone, 'newlink'));
    worldGit(world, clone, 'add', '-A');
    worldGit(world, clone, 'commit', '-q', '-m', 'feat: a site');
    // Not in the commit, so it must not reach the capture.
    writeFiles(clone, { 'pages/clean.html': page('<p>unsaved</p>') });
    const packages = tempDir('factory-packages-');
    writeFiles(packages, {
      'node_modules/greeter/package.json': '{ "name": "greeter", "type": "module", "exports": "./index.js" }',
      'node_modules/greeter/index.js': 'export const greeting = "from a package";\n',
    });
    site = { world, commit: worldGit(world, clone, 'rev-parse', 'HEAD'), packages, secretFolder, other, connections: () => count };
  });

  afterAll(() => {
    site?.other.close();
    cleanupTemp();
  });

  // ───────────────────────────────────────────────────────────────────
  // 2. CONFINEMENT
  // ───────────────────────────────────────────────────────────────────

  describe('confined', () => {
    it('renders a hostile page while each of its attempts fails, and ends the process it hid', async () => {
      const taken = good(await capture({
        commands: { build: null, preview: 'node server.mjs {port} hostile', stories: null },
        shots: [shot('hostile', '/hostile')],
      }), 'hostile');
      const text = textsOf(taken);
      expect(text).toContain('home:EPERM secret:EPERM link:EPERM write:EPERM writelink:EPERM port:EPERM listen:EPERM keychain:closed names:closed env:HOME+LANG+PATH+TMPDIR pid:');
      expect(text).toContain('page-closed');
      expect(site.connections()).toBe(0);
      expect(existsSync(join(site.secretFolder, 'new'))).toBe(false);
      expect(readFileSync(join(site.packages, 'node_modules/greeter/index.js'), 'utf8')).toContain('from a package');
      const pid = Number(/pid:(\d+)/.exec(text)?.[1]);
      expect(pid).toBeGreaterThan(1);
      expect(isRunning(pid)).toBe(false);
    });

    it('ends before a build when the self-test finds an opening', async () => {
      const result = await captureCommit(inputOf({
        openings: '(allow file-read* (subpath "/Library"))',
        commands: { build: 'exit 3', preview: 'node server.mjs {port}', stories: null },
        shots: [shot('clean')],
      }));
      expect(result).toMatchObject({ ok: false, reason: 'capture-not-confined' });
      expect(result).toHaveProperty('detail', 'the preview could use: listing /Library');
    });
  });

  // ───────────────────────────────────────────────────────────────────
  // 3. PICTURES AND VALUES
  // ───────────────────────────────────────────────────────────────────

  it('takes equal pictures and values of one commit twice, in the asked states', async () => {
    const selectors = ['.card', '.go', '.twin', '.none'];
    const shots = [
      shot('clean', '/clean.html', { selectors }),
      shot('dark', '/clean.html', { theme: 'dark' }),
      shot('hover', '/clean.html', { selectors, force: { selector: '.go', state: 'hover' } }),
      shot('focus', '/clean.html', { selectors, force: { selector: '.go', state: 'focus' } }),
      shot('twin', '/clean.html', { force: { selector: '.twin', state: 'hover' } }),
    ];
    const folder = join(tempDir('factory-capture-'), 'one');
    mkdirSync(folder);
    writeFileSync(join(folder, 'old'), 'from a killed try');
    const first = await capture({ shots, folder });
    const second = await capture({ shots });
    expect(first.shots.map(({ id }) => id)).toEqual(shots.map(({ id }) => id));
    expect(readdirSync(folder)).toEqual(['pictures']);
    for (const id of ['clean', 'dark', 'hover', 'focus']) {
      expect(good(second, id).page).toEqual(good(first, id).page);
      expect(readFileSync(good(second, id).picture).equals(readFileSync(good(first, id).picture))).toBe(true);
    }

    const clean = good(first, 'clean');
    expect(JSON.parse(readFileSync(clean.valuesFile, 'utf8'))).toEqual(clean.page);
    const png = readFileSync(clean.picture);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([400, 300]);
    expect(clean.page.matches['.twin']).toHaveLength(2);
    expect(clean.page.matches['.none']).toEqual([]);
    const card = elementAt(clean, '.card');
    expect(card).toMatchObject({
      kind: 'box', parent: clean.page.rootId, box: { x: 20, y: 10, width: 200, height: 120 },
      values: {
        background: [10, 20, 30, 255], border: { widths: [2, 2, 2, 2], color: [1, 2, 3, 255] }, radius: [12, 12, 12, 12],
        shadows: [{ inset: false, x: 0, y: 4, blur: 8, spread: 1, color: [0, 0, 0, 127.5] }], opacity: 1,
      },
    });
    // The comment between the two words splits the text into two nodes, which still read as one.
    const title = clean.page.elements.find(({ text }) => text === 'Hello world');
    expect(title).toMatchObject({
      kind: 'text', box: { x: 38, y: 28, height: 30 },
      values: { fontFamily: 'Helvetica', fontWeight: 700, fontSize: 20, lineHeight: 30, letterSpacing: 0.5, color: [250, 240, 230, 255] },
    });
    expect(textsOf(clean)).toContain(`${FIXED_TIME} ${Date.parse(FIXED_TIME)}`);

    const rootOf = (taken: Shot): MeasuredElement | undefined => taken.page.elements.find(({ id }) => id === taken.page.rootId);
    expect(rootOf(clean)?.values.background).toEqual([255, 255, 255, 255]);
    expect(rootOf(good(first, 'dark'))?.values.background).toEqual([5, 5, 5, 255]);
    expect(['clean', 'hover', 'focus'].map((id) => elementAt(good(first, id), '.go').values.background)).toEqual([[0, 0, 200, 255], [0, 0, 100, 255], [0, 100, 0, 255]]);
    expect(resultOf(first, 'twin')).toEqual({ ok: false, reason: 'selector-not-unique', detail: '.twin matches 2 elements' });

    // A blocked call to an outside address makes no picture bad.
    expect(clean.blocked).toEqual(['https://analytics.example.invalid/hit', 'https://analytics.example.invalid/tag.js']);
  });

  it('measures visible focus and overflow beside the picture, and only when asked', async () => {
    const taken = await capture({ shots: [
      shot('plain', '/focus.html'), shot('asked', '/focus.html', { withReportOnly: true }),
      shot('forced', '/focus.html', { width: 320, withReportOnly: true, force: { selector: 'button:not([class])', state: 'focus' } }), shot('many', '/many.html', { withReportOnly: true }),
    ] });
    const [plain, asked, forced, many] = ['plain', 'asked', 'forced', 'many'].map((id) => good(taken, id));
    expect(plain.reportOnly).toBeUndefined();
    expect(asked.page).toEqual(plain.page);
    expect(readFileSync(asked.picture).equals(readFileSync(plain.picture))).toBe(true);

    const unseen = (one: Shot): string[] | undefined => one.reportOnly?.focus?.stops.filter((stop) => stop.isPictureEqual && stop.areStylesEqual).map(({ where }) => where);
    expect(asked.reportOnly?.focus?.stops.map(({ where }) => where)).toEqual(['Terms', 'Privacy', 'Save', 'Later', 'Name', 'input', 'Close']);
    expect(unseen(asked)).toEqual(['Terms', 'Privacy', 'Close']);
    expect(asked.reportOnly?.focus?.leftOut).toBe(0);
    expect(asked.reportOnly?.widths).toEqual([{ width: 320, scrollWidth: 380 }, { width: 1920, scrollWidth: 1920 }]);
    // The held state is let go first, or its element would look the same with and without focus.
    expect(unseen(forced)).toEqual(['Terms', 'Privacy', 'Close']);
    expect(forced.reportOnly?.widths[0]).toEqual({ width: 320, scrollWidth: 380 });
    expect(many.reportOnly?.focus?.stops).toHaveLength(50);
    expect(many.reportOnly?.focus?.leftOut).toBe(3);
  });

  it('never reads an element as checked that the walk could not judge', async () => {
    const taken = await capture({ shots: Object.keys(WALK_PAGES).map((name) => shot(name, `/${name}`, { withReportOnly: true })) });
    const focusOf = (name: string) => {
      const focus = good(taken, name).reportOnly?.focus;
      return focus && { unseen: focus.stops.filter((stop) => stop.isPictureEqual && stop.areStylesEqual).map(({ where }) => where), stops: focus.stops.length, leftOut: focus.leftOut };
    };
    expect(Object.fromEntries(Object.keys(WALK_PAGES).map((name) => [name, focusOf(name)]))).toEqual({
      'autofocus.html': { unseen: ['Last', 'First', 'Middle'], stops: 3, leftOut: 0 },
      'smooth.html': { unseen: ['Below'], stops: 1, leftOut: 0 },
      'held.html': { unseen: [], stops: 0, leftOut: 1 },
      'swallowed.html': { unseen: [], stops: 0, leftOut: 1 },
      'framed.html': { unseen: ['After'], stops: 1, leftOut: 1 },
      'still.html': { unseen: [], stops: 0, leftOut: 0 },
    });
    expect(good(taken, 'smooth.html').reportOnly?.widths.map(({ scrollWidth }) => (scrollWidth ?? 0) >= 60_000)).toEqual([true, true]);
  });

  it('refuses each bad picture with its cause and still takes the good one after it', async () => {
    const taken = await capture({ shots: [...Object.keys(BAD_PAGES).map((name) => shot(name, `/${name}`)), shot('lost'), shot('clean')] });
    const causes = Object.fromEntries(taken.shots.map(({ id, result }) => [id, result.ok ? 'good' : `${result.reason}: ${result.detail}`]));
    expect(causes).toEqual({
      'font.html': 'capture-invalid: the font Nowhere Sans is missing',
      'font-file.html': 'capture-invalid: a file failed (status 404): /lost.woff2',
      'font-outside.html': 'capture-invalid: a blocked font lies outside: https://fonts.example.invalid/far.woff2',
      'image.html': 'capture-invalid: a file failed (status 404): /lost.svg',
      'image-outside.html': 'capture-invalid: a blocked image lies outside: https://images.example.invalid/a.png',
      'restless.html': 'capture-invalid: the page did not settle',
      'error.html': 'capture-invalid: an error in the page: Error: broken on purpose',
      'high.html': 'capture-invalid: the page is 20000 px high, and a picture ends at 16384 px',
      lost: 'capture-invalid: a file failed (status 404): /lost.html',
      clean: 'good',
    });
  });

  // ───────────────────────────────────────────────────────────────────
  // 4. BUILD AND SERVERS
  // ───────────────────────────────────────────────────────────────────

  it('builds with the packages and serves the app and the stories after each other', async () => {
    const taken = await capture({
      commands: { build: 'printf built > built.txt', preview: 'node server.mjs {port}', stories: 'node server.mjs {port} stories' },
      shots: [shot('story', '', { at: { preview: 'stories', address: 'button--main' } }), shot('built', '/built')],
    });
    expect(taken.shots.map(({ id }) => textsOf(good(taken, id)))).toEqual(['stories button--main', 'from a package built']);
  });

  it.each([
    ['a build that fails', { build: 'echo no such module; exit 3' }, '/clean.html', 'preview-failed', /^the build ended with 3\nno such module$/],
    ['a server that does not start', { preview: 'echo no such port; exit 1' }, '/clean.html', 'preview-failed', /^the server ended before it answered\nno such port$/],
    ['a server that ends during the capture', {}, '/quit', 'preview-failed', /^the server ended during the capture\ngoing away$/],
  ])('refuses %s with the end of its log', async (_name, commands, address, reason, detail) => {
    const input = inputOf({ shots: [shot('one', address)] });
    const result = await captureCommit({ ...input, commands: { ...input.commands, ...commands } });
    expect(result).toMatchObject({ ok: false, reason, detail: expect.stringMatching(detail) as string });
  });

  it('removes a folder the build locked, also when a killed try left it', async () => {
    const lock = (path: string): string => `mkdir -p ${path} && touch ${path}/file && chflags uchg ${path}/file && chmod 500 ${path}`;
    const folder = join(tempDir('factory-capture-'), 'one');
    execFileSync('/bin/sh', ['-c', lock(join(folder, 'box'))]);
    const input = inputOf({ folder, shots: [shot('clean')] });
    const result = await captureCommit({ ...input, commands: { ...input.commands, build: `${lock('locked')}; exit 3` } });
    expect(result).toMatchObject({ ok: false, reason: 'preview-failed' });
    expect(readdirSync(folder)).toEqual(['pictures']);
  });

  it.each([['SIGINT', 'SIGTERM'], ['SIGTERM', 'SIGTERM'], ['SIGHUP', 'SIGHUP']] as const)('ends the server and Chrome on %s and then itself', async (signal, by) => {
    const module = pathToFileURL(resolvePath(import.meta.dirname, '../factory/capture.ts')).href;
    // Pages that never settle keep both busy for as long as this takes.
    const input = inputOf({ shots: [shot('one', '/restless.html'), shot('two', '/restless.html'), shot('three', '/restless.html')] });
    const child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', CAPTURE_CHILD, module, JSON.stringify(input)], {
      cwd: resolvePath(import.meta.dirname, '..'), stdio: 'ignore',
    });
    const ended = new Promise((resolve) => { child.on('exit', (code, endedBy) => { resolve({ code, by: endedBy }); }); });
    const box = join(input.folder, 'box');
    const started = (): number[] => spawnSync('/usr/bin/pgrep', ['-P', String(child.pid)], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean).map(Number);
    let pids: number[] = [];
    try {
      await expect.poll(() => existsSync(join(box, 'chrome', 'profile')) && existsSync(join(box, 'site', 'tree', 'server.pid')), { timeout: 60_000, interval: 100 }).toBe(true);
      pids = started();
      expect(pids).toContain(Number(readFileSync(join(box, 'site', 'tree', 'server.pid'), 'utf8')));
      // Beside the two stands the compiler that reads this TypeScript, which ends with its process.
      expect(pids.length).toBeGreaterThanOrEqual(2);
      child.kill(signal);
      expect(await ended).toEqual({ code: null, by });
      await expect.poll(() => pids.filter(isRunning), { timeout: 5_000 }).toEqual([]);
    } finally {
      for (const pid of [child.pid, ...pids]) if (pid !== undefined && isRunning(pid)) process.kill(pid, 'SIGKILL');
    }
  });

  it('refuses a commit that git does not have', async () => {
    const listeners = (): number[] => ['SIGINT', 'SIGTERM', 'SIGHUP'].map((signal) => process.listenerCount(signal));
    const before = listeners();
    expect(await captureCommit(inputOf({ commit: '0'.repeat(40), shots: [shot('clean')] }))).toMatchObject({ ok: false, reason: 'capture-failed' });
    expect(listeners()).toEqual(before);
  });
});
