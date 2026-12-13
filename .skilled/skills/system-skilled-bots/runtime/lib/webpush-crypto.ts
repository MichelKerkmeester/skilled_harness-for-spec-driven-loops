// ───────────────────────────────────────────────────────────────────
// MODULE: Web Push Crypto
// ───────────────────────────────────────────────────────────────────
//
// The two pieces of cryptography a web push send needs, written on
// `node:crypto` alone so the channel adds no package: the VAPID header that
// tells a push service which application server sent a message (RFC 8292),
// and the aes128gcm payload encryption only the subscribed browser can undo
// (RFC 8291 over RFC 8188). A push service relays the bytes and never reads
// them, so the encryption is what keeps a notice private on its way.
//
// Every key is passed in, never read from a store, so the module holds no
// state and a test drives it with the published vectors. The salt and the
// sender's ephemeral key are injectable for the same reason; a real send
// leaves both to the random source.

import { createECDH, createHmac, createPrivateKey, createCipheriv, createDecipheriv, randomBytes, sign } from 'node:crypto';

import type { KeyObject } from 'node:crypto';

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The curve every web push key lives on. */
const CURVE = 'prime256v1';

/** The size of an uncompressed P-256 public key: one marker byte and two 32-byte coordinates. */
export const PUBLIC_KEY_BYTES = 65;

/** The size of the authentication secret a browser hands out with its subscription. */
export const AUTH_SECRET_BYTES = 16;

/** The record size the payload header names. One record carries the whole notice. */
export const RECORD_SIZE = 4096;

/** The bytes the AES-GCM tag adds to a record. */
const TAG_BYTES = 16;

/** How long a VAPID token is valid. RFC 8292 caps it at 24 hours, and a shorter life narrows a replay. */
export const VAPID_LIFETIME_SECONDS = 12 * 60 * 60;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/** The keys one encryption derives, kept apart so a test can check each against the published steps. */
export interface DerivedKeys {
  ecdhSecret: Buffer;
  prkKey: Buffer;
  ikm: Buffer;
  prk: Buffer;
  cek: Buffer;
  nonce: Buffer;
}

/** What one encryption reads. The salt and the sender key default to fresh random values. */
export interface EncryptInput {
  plaintext: Buffer;
  /** The browser's p256dh key, uncompressed. */
  userAgentPublicKey: Buffer;
  /** The browser's auth secret. */
  authSecret: Buffer;
  /** A 16-byte salt. Only a test passes one. */
  salt?: Buffer;
  /** The sender's ephemeral private key, 32 bytes. Only a test passes one. */
  senderPrivateKey?: Buffer;
}

// ───────────────────────────────────────────────────────────────────
// 3. HELPERS
// ───────────────────────────────────────────────────────────────────

/** Encode bytes as unpadded base64url, the form every web push key and token travels in. */
export function toBase64Url(bytes: Buffer): string {
  return bytes.toString('base64url');
}

/** Decode unpadded or padded base64url. */
export function fromBase64Url(text: string): Buffer {
  return Buffer.from(text.replace(/=+$/, ''), 'base64url');
}

/** One HMAC-SHA-256, the extract and expand step of HKDF for a single output block. */
function hmac(key: Buffer, data: Buffer): Buffer {
  return createHmac('sha256', key).update(data).digest();
}

/** A private scalar left-padded to 32 bytes, because a scalar with a leading zero byte comes back short. */
function scalar32(bytes: Buffer): Buffer {
  if (bytes.length >= 32) return bytes.subarray(bytes.length - 32);
  return Buffer.concat([Buffer.alloc(32 - bytes.length), bytes]);
}

/**
 * Whether bytes are an uncompressed P-256 point, checked by loading it, so a
 * key that is the right length but not on the curve is refused too.
 */
export function isPublicKey(bytes: Buffer): boolean {
  if (bytes.length !== PUBLIC_KEY_BYTES || bytes[0] !== 0x04) return false;
  try {
    const probe = createECDH(CURVE);
    probe.generateKeys();
    probe.computeSecret(bytes);
    return true;
  } catch {
    return false;
  }
}

// ───────────────────────────────────────────────────────────────────
// 4. VAPID
// ───────────────────────────────────────────────────────────────────

/** A fresh VAPID private key, 32 bytes as base64url, the one value the host stores. */
export function generateVapidPrivateKey(): string {
  const ecdh = createECDH(CURVE);
  ecdh.generateKeys();
  return toBase64Url(scalar32(ecdh.getPrivateKey()));
}

/**
 * The public key that belongs to a stored VAPID private key, uncompressed, or
 * null when the stored value is not a usable key.
 */
export function vapidPublicKey(privateKey: string): Buffer | null {
  const bytes = fromBase64Url(privateKey.trim());
  if (bytes.length !== 32) return null;
  try {
    const ecdh = createECDH(CURVE);
    ecdh.setPrivateKey(bytes);
    return ecdh.getPublicKey();
  } catch {
    return null;
  }
}

/** The signing key object of a stored private scalar, built through a JWK so no PEM is ever assembled by hand. */
function signingKey(privateKey: Buffer, publicKey: Buffer): KeyObject {
  return createPrivateKey({
    key: {
      kty: 'EC',
      crv: 'P-256',
      d: toBase64Url(privateKey),
      x: toBase64Url(publicKey.subarray(1, 33)),
      y: toBase64Url(publicKey.subarray(33, 65)),
    },
    format: 'jwk',
  });
}

/**
 * The Authorization header value one push carries: a VAPID token signed with
 * ES256 for the push service's origin, and the public key it verifies under.
 *
 * @param input - The push endpoint, the subject that names the sender, the stored private key and the clock.
 * @returns The header value, or null when the stored key is not usable.
 */
export function vapidAuthorization(input: { endpoint: string; subject: string; privateKey: string; now: Date }): string | null {
  const publicKey = vapidPublicKey(input.privateKey);
  if (publicKey === null) return null;
  const audience = new URL(input.endpoint).origin;
  const header = toBase64Url(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = toBase64Url(Buffer.from(JSON.stringify({
    aud: audience,
    exp: Math.floor(input.now.getTime() / 1000) + VAPID_LIFETIME_SECONDS,
    sub: input.subject,
  })));
  const signingInput = `${header}.${claims}`;
  const key = signingKey(fromBase64Url(input.privateKey.trim()), publicKey);
  // JWS wants the raw r and s halves, not the DER sequence node signs with by default.
  const signature = sign('sha256', Buffer.from(signingInput), { key, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${signingInput}.${toBase64Url(signature)}, k=${toBase64Url(publicKey)}`;
}

// ───────────────────────────────────────────────────────────────────
// 5. PAYLOAD ENCRYPTION
// ───────────────────────────────────────────────────────────────────

/**
 * Derive the content key and the nonce one message is sealed with.
 *
 * The browser's auth secret and the shared ECDH secret give the input keying
 * material, bound to both public keys, and the salt then gives the key and
 * the nonce, each one HMAC block cut to length.
 */
export function deriveKeys(input: { ecdhSecret: Buffer; authSecret: Buffer; userAgentPublicKey: Buffer; senderPublicKey: Buffer; salt: Buffer }): DerivedKeys {
  const prkKey = hmac(input.authSecret, input.ecdhSecret);
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0', 'latin1'), input.userAgentPublicKey, input.senderPublicKey]);
  const ikm = hmac(prkKey, Buffer.concat([keyInfo, Buffer.from([1])]));
  const prk = hmac(input.salt, ikm);
  const cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01', 'latin1')).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01', 'latin1')).subarray(0, 12);
  return { ecdhSecret: input.ecdhSecret, prkKey, ikm, prk, cek, nonce };
}

/**
 * Encrypt one push payload as a single aes128gcm record.
 *
 * The body is the header (salt, record size, the sender's public key) and the
 * sealed record, whose plaintext ends with the last-record delimiter. A
 * payload too long for one record throws, because a notice is a title and a
 * link and never comes near the limit.
 *
 * @param input - The plaintext and the browser's two subscription keys.
 * @returns The request body a push service takes.
 */
export function encryptPushPayload(input: EncryptInput): Buffer {
  if (!isPublicKey(input.userAgentPublicKey)) throw new Error('webpush-key-invalid: the subscription key is not a P-256 point');
  if (input.authSecret.length !== AUTH_SECRET_BYTES) throw new Error('webpush-key-invalid: the auth secret is not 16 bytes');
  if (input.plaintext.length + 1 + TAG_BYTES > RECORD_SIZE) throw new Error('webpush-payload-too-long');

  const ecdh = createECDH(CURVE);
  if (input.senderPrivateKey === undefined) ecdh.generateKeys();
  else ecdh.setPrivateKey(input.senderPrivateKey);
  const senderPublicKey = ecdh.getPublicKey();
  const salt = input.salt ?? randomBytes(16);
  const keys = deriveKeys({
    ecdhSecret: ecdh.computeSecret(input.userAgentPublicKey),
    authSecret: input.authSecret,
    userAgentPublicKey: input.userAgentPublicKey,
    senderPublicKey,
    salt,
  });

  const cipher = createCipheriv('aes-128-gcm', keys.cek, keys.nonce);
  const sealed = Buffer.concat([cipher.update(Buffer.concat([input.plaintext, Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const recordSize = Buffer.alloc(4);
  recordSize.writeUInt32BE(RECORD_SIZE);
  return Buffer.concat([salt, recordSize, Buffer.from([PUBLIC_KEY_BYTES]), senderPublicKey, sealed]);
}

/**
 * Open one aes128gcm push body with the browser's private key, the inverse a
 * service worker's browser runs. The host never needs it; it is here so the
 * encryption can be checked end to end.
 *
 * @param input - The body and the browser's private key and auth secret.
 * @returns The plaintext without its delimiter.
 */
export function decryptPushPayload(input: { body: Buffer; userAgentPrivateKey: Buffer; authSecret: Buffer }): Buffer {
  const salt = input.body.subarray(0, 16);
  const idLength = input.body[20];
  const senderPublicKey = input.body.subarray(21, 21 + idLength);
  const sealed = input.body.subarray(21 + idLength);
  const ecdh = createECDH(CURVE);
  ecdh.setPrivateKey(input.userAgentPrivateKey);
  const keys = deriveKeys({
    ecdhSecret: ecdh.computeSecret(senderPublicKey),
    authSecret: input.authSecret,
    userAgentPublicKey: ecdh.getPublicKey(),
    senderPublicKey,
    salt,
  });
  const decipher = createDecipheriv('aes-128-gcm', keys.cek, keys.nonce);
  decipher.setAuthTag(sealed.subarray(sealed.length - TAG_BYTES));
  const padded = Buffer.concat([decipher.update(sealed.subarray(0, sealed.length - TAG_BYTES)), decipher.final()]);
  // The last non-zero byte is the delimiter; anything after it is padding.
  let end = padded.length - 1;
  while (end >= 0 && padded[end] === 0) end -= 1;
  if (end < 0 || padded[end] !== 2) throw new Error('webpush-payload-invalid: no last-record delimiter');
  return padded.subarray(0, end);
}
