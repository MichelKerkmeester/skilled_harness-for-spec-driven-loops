// Replays the OpenCode 2.5.1 order in which the next request's context hook runs before the
// step's usage event reaches the plugin, and prints how many system entries each request gets.
// Run from the repository root: node <this file>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'probe-request-order-'));
process.env.XDG_RUNTIME_DIR = root;
process.env.HOOK_FLAGS_CONFIG = path.join(root, 'hook-flags.env');
process.env.SESSION_HANDOVER_REPO_ROOT = root;
process.env.SYSTEM_SESSION_HANDOVER_ENABLED = '1';
process.env.SESSION_HANDOVER_THRESHOLD = '0.8';
process.env.SESSION_HANDOVER_WINDOW_TOKENS = '100';
for (const key of ['SKILLED_LOOP_ID', 'SYSTEM_SPEC_FOLDER', 'SESSION_HANDOVER_MAX_TOKENS']) {
  delete process.env[key];
}

const pluginPath = path.resolve('.opencode/plugins/session-handover.js');
const hooks = (await import(pathToFileURL(pluginPath).href)).default.factory({ directory: root });
const sessionID = 'ses_probe_request_order';
const model = { limit: { context: 200000 } };

// With --latest-usage, request 1 carries the step's stored usage the way the bridge passes it.
const passLatestUsage = process.argv.includes('--latest-usage');
let requestCount = 0;

async function request(label) {
  requestCount += 1;
  const output = { system: [] };
  const input = { sessionID, model };
  if (passLatestUsage && requestCount === 1) {
    input.readLatestUsage = async () => ({ messageId: 'msg_step_1', tokens: { input: 90 } });
  }
  await hooks['experimental.chat.system.transform'](input, output);
  console.log(`${label}: ${output.system.length} system entries`);
}

await hooks.event({ event: {
  type: 'message.updated',
  properties: { sessionID, info: { id: 'msg_user_1', role: 'user' } },
} });
await request('request 1 (step 1 crossed 90/100, its usage event not yet delivered)');
await hooks.event({ event: {
  type: 'message.updated',
  properties: {
    sessionID,
    info: { id: 'msg_step_1', role: 'assistant', time: { completed: 1 }, tokens: { input: 90 } },
  },
} });
await request('request 2 (after the usage event)');
fs.rmSync(root, { recursive: true, force: true });
