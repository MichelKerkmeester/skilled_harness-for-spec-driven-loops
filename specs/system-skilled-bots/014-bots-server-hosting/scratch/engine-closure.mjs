import { createRequire } from 'node:module';
import { globSync, statSync, readFileSync } from 'node:fs';
import path from 'node:path';
const base = process.argv[2];
const req = createRequire(path.join(base, 'package.json'));
const esbuild = createRequire(req.resolve('tsx/package.json'))('esbuild');
const run = async (label, entries) => {
  const r = await esbuild.build({ entryPoints: entries, bundle: true, platform: 'node', format: 'esm', write: false, metafile: true, packages: 'external', outdir: '/nowhere', absWorkingDir: base, logLevel: 'error',
    plugins: [{ name: 'js2ts', setup(b) { b.onResolve({ filter: /^\.\.?\/.*\.js$/ }, a => { const p = path.resolve(a.resolveDir, a.path); for (const q of [p.replace(/\.js$/, '.ts'), p]) { try { statSync(q); return { path: q }; } catch {} } }); } }] });
  const inputs = Object.keys(r.metafile.inputs).map(f => path.relative(path.resolve(base, '../..'), path.resolve(base, f)));
  const out = inputs.filter(f => !f.startsWith('system-skilled-bots/'));
  const loc = f => readFileSync(path.resolve(base, '../..', f), 'utf8').split('\n').length;
  console.log(`== ${label}: ${out.length} outside files, ${out.reduce((n, f) => n + loc(f), 0)} lines`);
  for (const f of out) console.log('  ', String(loc(f)).padStart(5), f);
};
await run('backend/lib', globSync('lib/**/*.ts', { cwd: base }).filter(f => !f.endsWith('.d.ts')).map(f => path.join(base, f)));
await run('backend/factory', globSync('factory/**/*.ts', { cwd: base }).filter(f => !f.endsWith('.d.ts')).map(f => path.join(base, f)));
