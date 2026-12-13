'use strict';

// Weak network barrier for Node children, used when no OS-level sandbox is
// available. Every socket that is not loopback and every DNS lookup that does
// not resolve to a loopback address is refused before it can open.

const net = require('node:net');
const dns = require('node:dns');

const LOOPBACK_NAMES = new Set(['localhost', 'localhost.localdomain', 'ip6-localhost', '::1', '0:0:0:0:0:0:0:1']);
const LOOPBACK_V4 = /^127\./;
const MAPPED_LOOPBACK_V4 = /^::ffff:127\./i;

function normalise(host) {
  return String(host == null ? '' : host)
    .trim()
    .toLowerCase()
    .replace(/^\[/, '')
    .replace(/\]$/, '');
}

function isLoopbackHost(host) {
  const value = normalise(host);
  if (value === '') return true;
  return LOOPBACK_NAMES.has(value) || LOOPBACK_V4.test(value) || MAPPED_LOOPBACK_V4.test(value);
}

function refusal(what) {
  const error = new Error(`network denied: ${what}`);
  error.code = 'ERR_NETWORK_DENIED';
  return error;
}

function describeTarget(value) {
  if (!value || typeof value !== 'object') return null;
  if (value.path) return { kind: 'unix', host: null };
  return { kind: 'net', host: value.host };
}

function hostFromArgs(args) {
  const first = args[0];
  // net.connect normalises its arguments once and hands the socket an array
  // of them, so the shape that reaches this method is [{ host, port }].
  if (Array.isArray(first)) {
    return describeTarget(first[0]) || { kind: 'net', host: undefined };
  }
  const direct = describeTarget(first);
  if (direct) return direct;
  if (typeof first === 'number') {
    return { kind: 'net', host: args[1] };
  }
  if (typeof first === 'string' && Number.isFinite(Number(first))) {
    return { kind: 'net', host: args[1] };
  }
  if (typeof first === 'string') return { kind: 'unix', host: null };
  return { kind: 'net', host: undefined };
}

const originalConnect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function guardedConnect(...args) {
  const target = hostFromArgs(args);
  if (target.kind === 'net' && !isLoopbackHost(target.host)) {
    throw refusal(`connect ${target.host}`);
  }
  return originalConnect.apply(this, args);
};

function guardCallbackLookup(fn) {
  return function guardedLookup(hostname, ...rest) {
    if (!isLoopbackHost(hostname)) {
      const callback = rest[rest.length - 1];
      const error = refusal(`lookup ${hostname}`);
      if (typeof callback === 'function') {
        process.nextTick(() => callback(error));
        return {};
      }
      throw error;
    }
    return fn.call(this, hostname, ...rest);
  };
}

function guardPromiseLookup(fn) {
  return function guardedLookup(hostname, ...rest) {
    if (!isLoopbackHost(hostname)) {
      return Promise.reject(refusal(`lookup ${hostname}`));
    }
    return fn.call(this, hostname, ...rest);
  };
}

dns.lookup = guardCallbackLookup(dns.lookup);
if (dns.promises && dns.promises.lookup) {
  dns.promises.lookup = guardPromiseLookup(dns.promises.lookup);
}

module.exports = { isLoopbackHost };
