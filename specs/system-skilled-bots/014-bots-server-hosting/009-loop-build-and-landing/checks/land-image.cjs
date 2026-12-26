// ───────────────────────────────────────────────────────────────────
// MODULE: Image Settings Check
// ───────────────────────────────────────────────────────────────────
// Reads the start file of the image as Docker resolves it, so a default or an override cannot hide
// a setting. Usage: node land-image.cjs, run from the project root.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const folder = path.resolve('.skilled/skills/system-skilled-bots/docker');
const read = (file) => fs.readFileSync(file, 'utf8');
const faults = [];
const need = (condition, text) => { if (!condition) faults.push(text); };

const config = JSON.parse(execFileSync(
  'docker', ['compose', '--env-file', 'versions.env', '-f', 'compose.yaml', 'config', '--format', 'json'],
  { cwd: folder, encoding: 'utf8', env: { ...process.env, TZ: 'Europe/Amsterdam' } },
));
const services = Object.entries(config.services ?? {});
need(services.length > 0, 'compose.yaml has no service');
const dockerfile = read(path.join(folder, 'Dockerfile'));
const versions = read(path.join(folder, 'versions.env'));
// Each version is followed from its one source to the build, because a version that is only written
// down fixes nothing.
const fixed = ['CLAUDE', 'CODEX', 'OPENCODE', 'PI', 'VIBE'].flatMap((tool) => {
  const [, name, value] = new RegExp(`^(${tool}\\w*VERSION)=["']?(\\d+\\.\\d+[\\w.+-]*)["']?\\s*$`, 'm').exec(versions) ?? [];
  need(name !== undefined, `versions.env has no version for ${tool}`);
  return name === undefined ? [] : [{ name, value }];
});
for (const { name } of fixed) {
  need(new RegExp(`^ARG\\s+${name}\\s*$`, 'm').test(dockerfile), `the Dockerfile has no ARG ${name}, or gives it a value of its own`);
  need(new RegExp(`\\$\\{?${name}\\b`).test(dockerfile), `the Dockerfile never uses ${name}`);
}
need(!/@latest\b/.test(dockerfile), 'the Dockerfile installs a latest version');
for (const [, from] of dockerfile.matchAll(/^FROM\s+(?:--\S+\s+)*(\S+)/gim)) {
  need(!/:latest$/.test(from), `the Dockerfile builds on ${from}`);
}
const built = new Set(services.filter(([, service]) => service.build).map(([, service]) => service.image));
const lastUser = [...dockerfile.matchAll(/^USER\s+(\S+)/gim)].at(-1)?.[1];

for (const [name, service] of services) {
  const options = (service.security_opt ?? []).map((option) => option.replace(':', '='));
  const volumes = (service.volumes ?? []).map((volume) => `${volume.source ?? ''}:${volume.target ?? ''}`).join(' ');
  const user = String(service.user ?? lastUser ?? 'root').split(':')[0];
  need(service.privileged !== true, `${name} is privileged`);
  need((service.cap_drop ?? []).includes('ALL'), `${name} does not drop all capabilities`);
  need((service.cap_add ?? []).length === 0, `${name} adds a capability`);
  need(options.some((option) => /^no-new-privileges(=true)?$/.test(option)), `${name} has no no-new-privileges`);
  const filters = options.filter((option) => option.startsWith('seccomp=')).map((option) => path.resolve(folder, option.slice(8)));
  need(filters.length === 1 && filters[0] === path.join(folder, 'seccomp.json'), `${name} does not use exactly the shipped call filter`);
  need(!options.some((option) => /unconfined|disable/.test(option)), `${name} switches a protection off`);
  need(/:[\w][\w.-]*$/.test(service.image ?? '') && !/:latest$/.test(service.image), `${name} has no fixed image tag: ${service.image}`);
  need(built.has(service.image), `${name} uses the image ${service.image}, which no service here builds`);
  if (service.build) {
    for (const { name: arg, value } of fixed) {
      need(service.build.args?.[arg] === value, `${name} is built with ${arg}=${service.build.args?.[arg]}, versions.env says ${value}`);
    }
  }
  need((service.ports ?? []).length === 0, `${name} opens a port`);
  need(service.network_mode !== 'host' && service.pid !== 'host', `${name} shares a network or process list with the host`);
  need(!volumes.includes('docker.sock'), `${name} mounts the Docker socket`);
  need(!['root', '0'].includes(user), `${name} runs as root`);
  need(['always', 'unless-stopped'].includes(service.restart), `${name} has no restart rule`);
  need(service.logging?.options?.['max-size'] !== undefined, `${name} has no limit on its logs`);
  need(service.healthcheck?.test !== undefined, `${name} has no health check`);
  need(service.stop_grace_period !== undefined, `${name} has no stop time`);
}

const workflow = read('.github/workflows/bots-image.yml');
need(/ubuntu-[\d.]+-arm/.test(workflow), 'the workflow has no ARM machine');
need(/ubuntu-(latest|[\d.]+)(?!-arm)\b(?!\S*-arm)/.test(workflow), 'the workflow has no Intel machine');
for (const [, action] of workflow.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)) {
  need(/@[0-9a-f]{40}$/.test(action), `${action} is not pinned to a commit`);
}

if (faults.length > 0) {
  process.stderr.write(`${faults.join('\n')}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write('image settings: ok\n');
}
