// Fixture generator for the ten serve job documents.
// Run from the repository root with the runtime tsx binary.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const lib = (name) => pathToFileURL(join(root, '.skilled/skills/system-skilled-bots/runtime/lib', name)).href;
const plist = await import(lib('plist-render.ts'));
const bridge = await import(lib('bridge.ts'));

const out = join(root, '.skilled/skills/system-skilled-bots/runtime/tests/fixtures/serve');
mkdirSync(out, { recursive: true });

const FIXED = {
  interpreter: '/usr/bin/node',
  runnerPath: '/home/ada/skilled/.skilled/bin/bots.cjs',
  checkoutRoot: '/home/ada/repo',
  skilledTree: '/home/ada/skilled',
  logPath: '/home/ada/.local/state/skilled-bots/acme-tool/logs/job.log',
  stateHome: '/home/ada/.local/state',
  pinned: { stateRoot: '/home/ada/.local/state/skilled-bots', identity: 'acme/tool', operator: 'ada', fullAccess: false },
};
const prefix = 'com.skilled.bots.acme-tool';
function must(result) {
  if (!result.ok) throw new Error(`${result.reason}: ${result.detail ?? ''}`);
  return result.value;
}
const docs = {
  'bot.plist': must(plist.renderBotPlist({
    ...FIXED, label: `${prefix}.digest.0`, botId: 'digest', scheduleIndex: 0,
    translation: { kind: 'calendar', entries: [{ Weekday: 1, Hour: 9, Minute: 0 }, { Weekday: 5, Hour: 9, Minute: 30 }] },
  })),
  'drain.plist': must(plist.renderDrainPlist({
    ...FIXED, label: `${prefix}.drain`, inboxPath: '/home/ada/.local/state/skilled-bots/acme-tool/requests/inbox', throttleSeconds: 60,
  })),
  'gateway.plist': must(plist.renderGatewayPlist({ ...FIXED, label: `${prefix}.gateway`, throttleSeconds: 60 })),
  'bridge.plist': must(bridge.renderBridgePlist({ ...FIXED, label: `${prefix}.bridge`, throttleSeconds: 60 })),
  'listen.plist': must(plist.renderListenPlist({ ...FIXED, label: `${prefix}.listen-telegram`, channel: 'telegram', throttleSeconds: 60 })),
  'daemon.plist': must(plist.renderDaemonPlist({
    label: `${prefix}.daemon-signal`, toolPath: '/usr/bin/signal-cli', checkoutRoot: FIXED.checkoutRoot,
    logPath: FIXED.logPath, throttleSeconds: 60, stateHome: FIXED.stateHome, pinned: FIXED.pinned,
  })),
  'tunnel-whatsapp.plist': must(plist.renderTunnelPlist({
    label: `${prefix}.tunnel-whatsapp`, toolPath: '/usr/bin/cloudflared', checkoutRoot: FIXED.checkoutRoot,
    logPath: FIXED.logPath, throttleSeconds: 60, stateHome: FIXED.stateHome, pinned: FIXED.pinned,
    tunnel: { kind: 'named', name: plist.TUNNEL_NAME },
  })),
  'tunnel-intake.plist': must(plist.renderTunnelPlist({
    label: `${prefix}.tunnel-intake`, toolPath: '/usr/bin/cloudflared', checkoutRoot: FIXED.checkoutRoot,
    logPath: FIXED.logPath, throttleSeconds: 60, stateHome: FIXED.stateHome, pinned: FIXED.pinned,
    tunnel: { kind: 'named', name: 'skilled-bots-intake' }, originPort: 47800,
  })),
  'intake.plist': must(plist.renderIntakePlist({
    ...FIXED, label: `${prefix}.intake-github`, provider: 'github', port: 47800, team: null, throttleSeconds: 60,
  })),
  'factory.plist': must(plist.renderFactoryPlist({
    label: `${prefix}.factory`, interpreter: FIXED.interpreter, factoryPath: '/home/ada/skilled/.skilled/skills/system-skilled-bots/scripts/factory.cjs',
    checkoutRoot: FIXED.checkoutRoot, path: '/usr/bin:/bin:/opt/homebrew/bin', logPath: FIXED.logPath,
    throttleSeconds: 60, stateHome: FIXED.stateHome, pinned: FIXED.pinned,
  })),
};
for (const [name, text] of Object.entries(docs)) writeFileSync(join(out, name), text);
console.log(Object.keys(docs).join('\n'));
