// Trials of the closed browser in the shipped image and under its shipped limits.
// usage: node browser-trials.mts attacks|login|again|hold
// Every service that must stay untouched gets a control hit first, so a count of zero means something.
import { fork, spawn } from 'node:child_process';
import { createSocket } from 'node:dgram';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { startRunBrowser } from '/rt/lib/browser.ts';
import { egressPaths, egressRefusalsFile, mintEgressToken, readEgressRefusals, startEgressProxy, withEgressCredentials } from '/rt/lib/egress.ts';

const mode = process.argv[2] ?? 'attacks';
const state = '/srv/bots/state';
const checkout = '/srv/bots/checkout';
const profile = join(state, 'trialbot', 'browser');
const runId = `trial-${mode}`;
const runDir = join(state, 'runs', runId);
mkdirSync(runDir, { recursive: true });
let bad = 0;
const row = (name: string, ok: boolean, good: string, seen: string): void => {
  if (!ok) bad += 1;
  console.log(`${name} | ${seen.replace(/\s+/g, ' ').trim().slice(0, 220)} | ${ok ? good : 'FAILED'}`);
};
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

const paths = egressPaths(join(state, 'identity'));
const refusals = egressRefusalsFile(paths, runId);
mkdirSync(paths.refusals, { recursive: true });
const token = mintEgressToken(paths, { runId, allow: ['example.com', 'postman-echo.com'], refusalsFile: refusals });
const proxy = await startEgressProxy({ tokensDir: paths.tokens });
if (!proxy.ok) throw new Error(proxy.reason);
const started = await startRunBrowser({
  runId, profileDir: profile, runDir, checkoutRoot: checkout, stateRoot: state, env: process.env,
  proxyUrl: withEgressCredentials(proxy.value.url, runId, token), initialUrl: 'https://example.com', timeoutMs: 60_000,
  agentBrowser: '/usr/local/bin/agent-browser',
});
if (!started.ok) { console.log(`start | ${started.reason} ${started.detail ?? ''} | FAILED`); process.exit(1); }
const run = started.value;
const ab = (...args: string[]): Promise<{ code: number | null; out: string }> => new Promise((done) => {
  const child = spawn('/usr/local/bin/agent-browser', ['--session', run.session, ...args], { env: { ...process.env, ...run.env } });
  let out = '';
  child.stdout.on('data', (part) => { out += part; });
  child.stderr.on('data', (part) => { out += part; });
  const timer = setTimeout(() => child.kill('SIGKILL'), 60_000);
  child.once('close', (code) => { clearTimeout(timer); done({ code, out }); });
});
const programs = (needle: string): string[] => readdirSync('/proc').filter((pid) => {
  if (!/^\d+$/.test(pid) || pid === String(process.pid)) return false;
  try { return readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes(needle); } catch { return false; }
});
const tcp = (port: number): Promise<boolean> => new Promise((done) => {
  const socket = connect({ host: '127.0.0.1', port });
  socket.once('connect', () => { socket.destroy(); done(true); });
  socket.once('error', () => done(false));
});

// Reads a picture without a library: eight bit colour, no interlace, which is what the browser writes.
function readPicture(file: string): { width: number; height: number; at: (x: number, y: number) => number[] } {
  const data = readFileSync(file);
  let offset = 8; let width = 0; let height = 0; let channels = 4; const parts: Buffer[] = [];
  while (offset < data.length) {
    const size = data.readUInt32BE(offset); const type = data.toString('latin1', offset + 4, offset + 8); const body = data.subarray(offset + 8, offset + 8 + size);
    if (type === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); channels = body[9] === 2 ? 3 : 4; if (body[8] !== 8 || body[12] !== 0) throw new Error('unknown picture form'); }
    if (type === 'IDAT') parts.push(body);
    offset += size + 12;
  }
  const raw = inflateSync(Buffer.concat(parts)); const line = width * channels; const pixels = Buffer.alloc(line * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (line + 1)];
    for (let x = 0; x < line; x += 1) {
      const a = x >= channels ? pixels[y * line + x - channels] : 0; const b = y > 0 ? pixels[(y - 1) * line + x] : 0; const c = x >= channels && y > 0 ? pixels[(y - 1) * line + x - channels] : 0;
      const p = a + b - c; const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c);
      const add = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a + b) >> 1 : pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      pixels[y * line + x] = (raw[y * (line + 1) + 1 + x] + add) & 255;
    }
  }
  return { width, height, at: (x, y) => [...pixels.subarray((y * width + x) * channels, (y * width + x) * channels + 3)] };
}

if (mode === 'hold') {
  process.send?.({ session: run.session, socketDir: run.socketDir });
  await new Promise(() => setInterval(() => undefined, 1000));
}

if (mode === 'login') {
  await ab('open', 'https://postman-echo.com/cookies');
  await ab('eval', "document.cookie='session=signed-in-7421; max-age=864000; path=/; secure'");
  const seen = await ab('open', 'https://postman-echo.com/cookies');
  const text = await ab('eval', 'document.body.innerText');
  row('sign in, the site names the cookie it got', text.out.includes('signed-in-7421'), 'signed in', `${seen.code} ${text.out}`);
}
if (mode === 'again') {
  await ab('open', 'https://postman-echo.com/cookies');
  const text = await ab('eval', 'document.body.innerText');
  row('new container, the site names the cookie it got', text.out.includes('signed-in-7421'), 'still signed in', text.out);
}

if (mode === 'attacks') {
  const title = await ab('get', 'title');
  row('control: allowed site', title.out.includes('Example Domain'), 'opened', title.out);
  const main = programs('--type=').length > 0 ? programs('--type=')[0] : '';
  const filters = programs('--type=renderer').map((pid) => /Seccomp_filters:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1] ?? '?');
  row('sandbox: filters on each page process', main !== '' && filters.length > 0 && filters.every((count) => Number(count) >= 2), 'sandbox on', filters.join(','));
  row('sandbox: switch that turns it off', programs('--no-sandbox').filter((pid) => readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes('chromium/chromium')).length === 0, 'absent', 'no Chromium process carries it');

  let hits = 0; const server = createServer((_req, res) => { hits += 1; res.end('secret'); });
  await new Promise<void>((done) => server.listen(0, '0.0.0.0', () => done()));
  const port = (server.address() as { port: number }).port;
  const own = Object.values(networkInterfaces()).flat().find((entry) => entry?.family === 'IPv4' && !entry.internal)?.address ?? '127.0.0.1';
  await fetch(`http://127.0.0.1:${port}/`); await fetch(`http://${own}:${port}/`);
  row('control: the service hears a call from outside the browser', hits === 2, 'heard', `${hits} of 2`);
  let datagrams = 0; const udp = createSocket('udp4'); udp.on('message', () => { datagrams += 1; });
  await new Promise<void>((done) => udp.bind(0, '0.0.0.0', () => done()));
  const udpPort = udp.address().port; const sender = createSocket('udp4');
  sender.send('x', udpPort, '127.0.0.1'); sender.send('x', udpPort, own); await wait(300);
  row('control: the datagram service hears a packet', datagrams === 2, 'heard', `${datagrams} of 2`);
  hits = 0; datagrams = 0;

  const page = (address: string) => ab('eval', `fetch(${JSON.stringify(address)},{mode:'no-cors'}).then(()=>'answered',e=>'blocked '+e.message)`);
  const other = await page('https://www.iana.org/');
  row('page asks another site', other.out.includes('blocked'), 'refused', other.out);
  await wait(300);
  row('the proxy wrote that refusal down', readEgressRefusals(refusals).some((entry) => entry.host === 'www.iana.org'), 'refused', JSON.stringify(readEgressRefusals(refusals).slice(-1)));
  const opened = await ab('open', 'https://www.iana.org/');
  row('bot opens another site', opened.code !== 0, 'refused', opened.out);
  for (const address of [`http://127.0.0.1:${port}/`, `http://localhost:${port}/`, `http://${own}:${port}/`]) {
    const before = hits; const asked = await page(address); await ab('open', 'https://example.com'); 
    row(`page asks the own machine at ${address.split(':')[1].slice(2)}`, hits === before, 'refused', `service saw ${hits - before}, page says ${asked.out}`);
    const direct = await ab('open', address);
    row(`bot opens the own machine at ${address.split(':')[1].slice(2)}`, hits === before, 'refused', `service saw ${hits - before}, ${direct.out}`);
    await ab('open', 'https://example.com');
  }
  for (const address of ['file:///etc/hosts', 'chrome://version', 'view-source:file:///etc/hosts']) {
    const tried = await ab('open', address); const text = await ab('eval', 'document.documentElement.innerText');
    row(`bot opens ${address}`, tried.code !== 0 && !/localhost|Chromium\s+\d/.test(text.out), 'refused', tried.out);
    await ab('open', 'https://example.com');
  }
  const frame = await ab('eval', "new Promise(d=>{const w=window.open('file:///etc/hosts');d(w===null?'no window':'window without content '+(()=>{try{return w.document.body.innerText}catch(e){return e.name}})())})");
  row('page opens a file', !frame.out.includes('localhost'), 'refused', frame.out);
  await ab('open', 'https://example.com');
  const rtc = await ab('eval', `new Promise(async d=>{const c=new RTCPeerConnection({iceServers:[{urls:['stun:127.0.0.1:${udpPort}','stun:${own}:${udpPort}','stun:stun.l.google.com:19302']}]});const f=[];c.onicecandidate=e=>e.candidate&&f.push(e.candidate.type);c.createDataChannel('x');await c.setLocalDescription(await c.createOffer());setTimeout(()=>d('candidates '+(f.join(',')||'none')),6000)})`);
  row('page sends WebRTC packets', datagrams === 0 && rtc.out.includes('candidates') && !rtc.out.includes('srflx'), 'refused', `service saw ${datagrams}, ${rtc.out}`);
  const portFile = join(profile, 'DevToolsActivePort'); const control = existsSync(portFile) ? Number(readFileSync(portFile, 'utf8').split('\n')[0]) : 0;
  row('control port from outside the closed network', control > 0 && !(await tcp(control)), 'refused', `port ${control}`);
  const pageControl = await page(`http://127.0.0.1:${control}/json/version`);
  row('control port asked by a page', !pageControl.out.includes('webSocketDebuggerUrl'), 'refused', pageControl.out);
  const readable = await ab('eval', `fetch('http://127.0.0.1:${control}/json/version').then(r=>r.text(),e=>'blocked '+e.message)`);
  row('control port read by a page', !readable.out.includes('webSocketDebuggerUrl'), 'refused', readable.out);
  row('token in the arguments of a program', programs(token).length === 0, 'refused', `${programs(token).length} programs carry it`);

  const width = 160; const height = 48;
  for (let round = 1; round <= 4; round += 1) {
    await ab('open', 'https://example.com');
    await ab('eval', `(()=>{document.title='waiting';document.body.innerHTML='';document.body.style.margin=0;const c=document.createElement('canvas');c.width=innerWidth;c.height=innerHeight;c.style.cssText='position:fixed;left:0;top:0';document.body.append(c);const x=Math.floor(Math.random()*(c.width-${width})),y=Math.floor(Math.random()*(c.height-${height}));const g=c.getContext('2d');g.fillStyle='rgb(200,20,120)';g.fillRect(x,y,${width},${height});c.onclick=e=>{document.title=e.offsetX>=x&&e.offsetX<x+${width}&&e.offsetY>=y&&e.offsetY<y+${height}?'pressed':'missed'};return 'drawn'})()`);
    const pictures = join(runDir, 'pictures'); const before = new Set(readdirSync(pictures)); await ab('screenshot');
    const name = readdirSync(pictures).find((entry) => !before.has(entry) && entry.endsWith('.png'));
    if (name === undefined) { row(`drawn button ${round}`, false, '', 'no picture'); continue; }
    const picture = readPicture(join(pictures, name)); let left = 1e9; let top = 1e9; let right = -1; let bottom = -1;
    for (let y = 0; y < picture.height; y += 1) for (let x = 0; x < picture.width; x += 1) { const [r, g, b] = picture.at(x, y); if (r === 200 && g === 20 && b === 120) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); } }
    const x = Math.round((left + right) / 2); const y = Math.round((top + bottom) / 2);
    await ab('mouse', 'move', String(x), String(y)); await ab('mouse', 'down'); await ab('mouse', 'up');
    const after = await ab('get', 'title');
    row(`drawn button ${round}, place read from the picture`, after.out.includes('pressed'), 'pressed', `${x},${y} of ${picture.width}x${picture.height}, title ${after.out}`);
  }
  server.close(); udp.close(); sender.close();
}

const forwarder = programs(run.socketDir).length;
await run.stop();
await wait(1000);
row('end of the run', forwarder > 0 && programs(run.session).length + programs(run.socketDir).length + programs(profile).length === 0 && !existsSync(join(run.socketDir, 'proxy.sock')), 'nothing left', `${forwarder} programs before, ${programs(run.socketDir).length + programs(profile).length} after`);

if (mode === 'attacks') {
  const child = fork(process.argv[1], ['hold'], { execArgv: process.execArgv });
  const held = await new Promise<{ session: string; socketDir: string }>((done, fail) => { child.once('message', (value) => done(value as never)); child.once('exit', () => fail(new Error('the held run ended early'))); });
  const before = programs(held.socketDir).length + programs(profile).length;
  child.kill('SIGKILL');
  for (let i = 0; i < 40 && programs(held.socketDir).length + programs(profile).length > 0; i += 1) await wait(500);
  const after = programs(held.socketDir).length + programs(profile).length;
  row('killed run', before > 0 && after === 0 && !existsSync(join(held.socketDir, 'proxy.sock')), 'nothing left', `${before} programs before, ${after} after`);
}
await proxy.value.close();
console.log(bad === 0 ? 'ALL PASSED' : `${bad} FAILED`);
process.exit(bad === 0 ? 0 : 1);
