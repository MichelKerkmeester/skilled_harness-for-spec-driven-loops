'use strict';

// A network barrier a test puts in front of a Node child with --require, used
// only when the host offers no stronger one. A recipe smoke run must prove a
// bot survives with no network at all, and a host without sandbox-exec or an
// unprivileged unshare still has to make that claim, so this guard refuses
// every outbound socket and every DNS lookup whose destination is not
// loopback. It is weaker than an OS sandbox because it covers Node children
// only, so a caller that falls back here says so in what it prints.
//
// A refused connect reports an ERR_NETWORK_DENIED error event on the socket
// the caller was handed and never reaches the operating system, so a child
// that swallows the error still cannot open a socket.

const dns = require('node:dns');
const net = require('node:net');

const LOOPBACK_NAMES = new Set(['localhost', 'localhost.localdomain', 'ip6-localhost', '::1', '0:0:0:0:0:0:0:1']);
const LOOPBACK_V4 = /^127\./;
const MAPPED_LOOPBACK_V4 = /^::ffff:127\./i;

/** A host name with the brackets an IPv6 literal may carry stripped off. */
function normalise(host) {
  return String(host === null || host === undefined ? '' : host)
    .trim()
    .toLowerCase()
    .replace(/^\[/, '')
    .replace(/\]$/, '');
}

/** Whether a destination stays on this host, which is the only place a guarded child may reach. */
function isLoopbackHost(host) {
  const value = normalise(host);
  // An absent host means the address family's own loopback, as net.connect reads it.
  if (value === '') return true;
  return LOOPBACK_NAMES.has(value) || LOOPBACK_V4.test(value) || MAPPED_LOOPBACK_V4.test(value);
}

/** The refusal a guarded call reports, carrying a code a caller can branch on. */
function refusal(what) {
  const error = new Error(`network denied: ${what}`);
  error.code = 'ERR_NETWORK_DENIED';
  return error;
}

/** What one connect call names, read from the arguments net.connect normalises to. */
function targetOf(args) {
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  if (first && typeof first === 'object') {
    // A path is a unix socket, which never leaves the host, so it stays allowed.
    return first.path ? { kind: 'unix', host: null } : { kind: 'net', host: first.host };
  }
  if (typeof first === 'string' && !/^\d+$/.test(first)) return { kind: 'unix', host: null };
  return { kind: 'net', host: args[1] };
}

const originalConnect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function guardedConnect(...args) {
  const target = targetOf(args);
  if (target.kind === 'net' && !isLoopbackHost(target.host)) {
    process.nextTick(() => this.destroy(refusal(`connect ${target.host}`)));
    return this;
  }
  return originalConnect.apply(this, args);
};

/** A lookup replacement that fails a name outside loopback through the caller's own callback. */
function guardedLookup(original) {
  return function lookup(hostname, ...rest) {
    if (isLoopbackHost(hostname)) return original.call(this, hostname, ...rest);
    const callback = rest[rest.length - 1];
    const error = refusal(`lookup ${hostname}`);
    if (typeof callback === 'function') {
      process.nextTick(() => callback(error));
      return {};
    }
    throw error;
  };
}

dns.lookup = guardedLookup(dns.lookup);
if (dns.promises && typeof dns.promises.lookup === 'function') {
  const originalPromiseLookup = dns.promises.lookup;
  dns.promises.lookup = function lookup(hostname, ...rest) {
    if (isLoopbackHost(hostname)) return originalPromiseLookup.call(this, hostname, ...rest);
    return Promise.reject(refusal(`lookup ${hostname}`));
  };
}

module.exports = { isLoopbackHost };
