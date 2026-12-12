// Probe: what a fetch to a TLS server with a self-signed certificate throws.
// Usage: node tls-probe.mjs <key.pem> <cert.pem>
import { readFileSync } from 'node:fs';
import { createServer } from 'node:https';

const [keyPath, certPath] = process.argv.slice(2);
const server = createServer({ key: readFileSync(keyPath), cert: readFileSync(certPath) }, (req, res) => res.end('{}'));
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const { port } = server.address();
try {
  await fetch(`https://127.0.0.1:${port}/`, { method: 'POST', body: '{}' });
  console.log('tls probe: no error');
} catch (error) {
  console.log(`tls probe: message=${error.message} name=${error.name} code=${error.code} cause.code=${error.cause?.code} cause.message=${error.cause?.message}`);
} finally {
  server.close();
}
