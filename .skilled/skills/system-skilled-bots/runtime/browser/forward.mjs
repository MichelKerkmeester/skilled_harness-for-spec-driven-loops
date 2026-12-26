import { unlinkSync } from 'node:fs';

// Forwarders for one run browser.
//
// The browser lives in a network space of its own, so its only road
// out is a unix socket in a folder bound back into that space. The
// outer forwarder listens on that socket in the host network space
// and connects onward to the loopback proxy. The inner forwarder
// listens on loopback inside the closed space and connects back
// over the socket. Bytes pass untouched after the CONNECT head.
// The inner mode adds the proxy credentials to a CONNECT head that
// carries none. That rewrite is the one place where bytes change.
// The outer mode watches its stdin. The runtime holds that pipe
// open and a killed runtime closes it. The outer mode then drops
// open connections and removes its own socket file.
//
// The supervisor is the first process inside the closed space. It
// starts the inner forwarder and the browser daemon, reports
// readiness on its stdout, and ends everything it started when its
// stdin closes or a signal arrives. A run that is killed closes
// that pipe, so the browser ends with the run even where the
// kernel teardown of the pid space is the backstop. The supervisor
// body is a small shell script in the runtime library. A shell
// first process reaps the orphaned helpers a browser leaves
// behind.

function pipePair(left, right) {
  left.pipe(right);
  right.pipe(left);
  left.on('error', () => right.destroy());
  right.on('error', () => left.destroy());
}

function runOuter(socketPath, proxyPort) {
  import('node:net').then(({ createServer, connect }) => {
    const clients = new Set();
    let closing = false;
    const server = createServer((client) => {
      clients.add(client);
      client.once('close', () => clients.delete(client));
      pipePair(client, connect({ host: '127.0.0.1', port: proxyPort }));
    });
    const shutdown = () => {
      if (closing) return;
      closing = true;
      for (const client of clients) client.destroy();
      clients.clear();
      try { unlinkSync(socketPath); } catch { /* the socket file is already gone */ }
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 250).unref();
    };
    server.once('error', (error) => {
      process.stderr.write(`forward-out: ${error.code ?? error.message}\n`);
      process.exit(1);
    });
    process.stdin.resume();
    process.stdin.once('end', shutdown);
    process.stdin.once('close', shutdown);
    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);
    server.listen(socketPath);
  });
}

function runInner(socketPath, listenPort) {
  import('node:net').then(({ createServer, connect }) => {
    const server = createServer((client) => {
      const upstream = connect(socketPath);
      const username = process.env.BOTS_BROWSER_PROXY_USERNAME ?? process.env.AGENT_BROWSER_PROXY_USERNAME ?? '';
      const password = process.env.BOTS_BROWSER_PROXY_PASSWORD ?? process.env.AGENT_BROWSER_PROXY_PASSWORD ?? '';
      if (username === '' && password === '') {
        pipePair(client, upstream);
        return;
      }
      // Add the proxy credentials to a CONNECT head that carries none.
      // The proxy then sees the run token on the first request of a
      // fresh browser and no authentication round trip is needed.
      const credential = Buffer.from(`${username}:${password}`, 'utf8').toString('base64');
      let buffered = Buffer.alloc(0);
      let settled = false;
      const onData = (chunk) => {
        buffered = Buffer.concat([buffered, chunk]);
        const headEnd = buffered.indexOf('\r\n\r\n');
        if (headEnd === -1) {
          if (buffered.length > 65_536) {
            settled = true;
            client.off('data', onData);
            upstream.write(buffered);
            pipePair(client, upstream);
          }
          return;
        }
        settled = true;
        client.off('data', onData);
        const head = buffered.subarray(0, headEnd).toString('utf8');
        const rest = buffered.subarray(headEnd + 4);
        let outHead = head;
        if (/^CONNECT\s/i.test(head) && !/proxy-authorization:/i.test(head)) {
          outHead = `${head}\r\nProxy-Authorization: Basic ${credential}`;
        }
        upstream.write(Buffer.concat([Buffer.from(`${outHead}\r\n\r\n`, 'utf8'), rest]));
        pipePair(client, upstream);
      };
      client.on('data', onData);
      client.on('error', () => upstream.destroy());
      upstream.on('error', () => client.destroy());
      client.on('end', () => {
        if (!settled) upstream.end();
      });
    });
    server.once('error', (error) => {
      process.stderr.write(`forward-in: ${error.code ?? error.message}\n`);
      process.exit(1);
    });
    server.listen(listenPort, '127.0.0.1');
  });
}

const [mode, first, second] = process.argv.slice(2);
if (mode === 'out') runOuter(first ?? '', Number(second ?? '0'));
else if (mode === 'in') runInner(first ?? '', Number(second ?? '0'));
else {
  process.stderr.write('usage: forward.mjs out|in ...\n');
  process.exit(2);
}
