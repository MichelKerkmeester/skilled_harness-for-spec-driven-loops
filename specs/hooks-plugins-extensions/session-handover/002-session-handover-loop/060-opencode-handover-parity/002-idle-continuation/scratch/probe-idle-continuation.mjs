// Replays an OpenCode 2.5.1 turn whose last step crosses the handover threshold: the host goes
// idle before that step's usage event reaches the plugin, and no further request follows. Prints
// how many continuations the plugin admits across two idles.
// Run from the repository root: node <this file>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'probe-idle-continuation-'));
process.env.XDG_RUNTIME_DIR = root;
process.env.HOOK_FLAGS_CONFIG = path.join(root, 'hook-flags.env');
process.env.SESSION_HANDOVER_REPO_ROOT = root;
process.env.SYSTEM_SESSION_HANDOVER_ENABLED = '1';
process.env.SESSION_HANDOVER_THRESHOLD = '0.8';
process.env.SESSION_HANDOVER_WINDOW_TOKENS = '100';
for (const key of ['SKILLED_LOOP_ID', 'SYSTEM_SPEC_FOLDER', 'SESSION_HANDOVER_MAX_TOKENS', 'AI_SESSION_CHILD']) {
  delete process.env[key];
}

const pluginPath = path.resolve('.opencode/plugins/session-handover.js');
const hooks = (await import(pathToFileURL(pluginPath).href)).default.factory({ directory: root });
const sessionID = 'ses_probe_idle_continuation';
const model = { limit: { context: 200000 } };
const continuations = [];

await hooks.event({ event: {
  type: 'message.updated',
  properties: { sessionID, info: { id: 'msg_user_1', role: 'user' } },
} });
// The only request of the turn runs below the threshold, then its step crosses it.
await hooks['experimental.chat.system.transform'](
  { sessionID, model, readLatestUsage: async () => null },
  { system: [] },
);

const idleHook = hooks['experimental.session.idle'];
console.log(`idle hook: ${typeof idleHook === 'function' ? 'present' : 'absent'}`);
for (const label of ['idle 1', 'idle 2']) {
  if (typeof idleHook === 'function') {
    await idleHook({
      sessionID,
      background: [],
      readLatestUsage: async () => ({ messageId: 'msg_step_1', tokens: { input: 90 } }),
      continueSession: async (request) => { continuations.push(request); },
    });
  }
  console.log(`${label} (last step crossed 90/100): ${continuations.length} continuations`);
}
fs.rmSync(root, { recursive: true, force: true });
