#!/usr/bin/env node
'use strict';
// ───────────────────────────────────────────────────────────────────
// MODULE: Cloud Fake Docker
// ───────────────────────────────────────────────────────────────────
//
// A stand-in for docker in the end to end cloud test. It reads the
// exec line the ssh stand-in hands it and runs the command after the
// container name right here, with the environment it inherited. The
// server program therefore runs through node -e with its text as one
// argument, exactly as the field transport sends it, and an
// interpreter line or a main module check in that text fails here
// instead of in the container.
//
// Usage: copy this file onto PATH as docker. Exit follows the command.

const { spawnSync } = require('node:child_process');

const args = process.argv.slice(2);
const nodeAt = args.indexOf('node');
if (args[0] !== 'exec' || nodeAt < 0) {
  process.stderr.write('fake docker only answers an exec line\n');
  process.exit(1);
}
// The container home is the server home, while the ssh side of this
// stand-in runs under the Mac home the test set for the CLI.
const containerEnv = { ...process.env, HOME: process.env.SKILLED_BOTS_CLOUD_HOME || process.env.HOME };
const run = spawnSync('node', args.slice(nodeAt + 1), { stdio: 'inherit', env: containerEnv });
if (run.error) {
  process.stderr.write(`${run.error.message}\n`);
  process.exit(1);
}
process.exit(run.status ?? 1);
