// ───────────────────────────────────────────────────────────────────
// MODULE: Secret Redaction
// ───────────────────────────────────────────────────────────────────
// A lineage narrative, a receipt fact, a state row and a mode event all store
// text a model produced, and a model quotes what it was handed: the key in its
// environment, the header it read, the PEM block it dumped. Three value-masking
// copies had drifted apart across the runtime, so a shape one copy knew about
// reached disk unmasked through a path another copy owned. This module holds the
// one table of shapes and the two tiers that read it.
//
// Credentials are masked wherever text is stored. URLs, email addresses and
// provider ids are masked only where a log keeps them, because a research
// narrative that loses its URLs loses the evidence its claims rest on.
//
// Every mask reads `[redacted:<class>]` and masking is idempotent, so text a
// writer masked once is left as it is by the next reader.

'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const CREDENTIAL_TIER = 'credential';
const IDENTITY_TIER = 'identity';

// The email class is masked by scanning local-part runs rather than in one
// replace, so the masker needs to recognise the row it does that for.
const EMAIL_CLASS = 'email';

// ─────────────────────────────────────────────────────────────────────────────
// 2. PATTERN TABLE
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Build one row of the pattern table.
 *
 * A row stores the pattern source and flags rather than a compiled RegExp,
 * because one shared global RegExp carries `lastIndex` between callers and the
 * second `.test()` of the same string would then answer false. Each caller
 * compiles its own copy.
 *
 * @param {string} secretClass - The name the mask carries.
 * @param {string} tier - `credential`, masked wherever text is stored, or `identity`, masked in logs.
 * @param {string} source - The pattern source, as `new RegExp` takes it.
 * @param {string} flags - The RegExp flags, with `g` for a masking copy.
 * @returns {{class: string, tier: string, source: string, flags: string}} The frozen row.
 */
function patternRule(secretClass, tier, source, flags) {
  return Object.freeze({ class: secretClass, tier, source, flags });
}

// Rows run in the order written, and the specific shapes run before the generic
// key-value rule so a mask names the credential that was found rather than the
// field that held it. The PEM block goes first of all: its body is base64 and
// its header carries no shape a later row would recognise.
const SECRET_PATTERNS = Object.freeze([
  patternRule(
    'pem-key',
    CREDENTIAL_TIER,
    '-----BEGIN [A-Z ]*PRIVATE KEY-----[\\s\\S]*?-----END [A-Z ]*PRIVATE KEY-----',
    'g',
  ),
  // A truncated dump is exactly the case where the END line never arrived, so the
  // row above matches nothing and the body, which is the key material, would reach
  // disk as it was. This row masks the header with the base64 lines under it and
  // stops at the first line holding any other character, so prose beside a header
  // stays readable and a whole terminated block still masks as one span above.
  patternRule(
    'pem-key',
    CREDENTIAL_TIER,
    '-----BEGIN [A-Z ]*PRIVATE KEY-----[^\\n]*(?:\\r?\\n[A-Za-z0-9+\\/=]+(?=[\\r\\n]|$))*',
    'g',
  ),
  patternRule(
    'github-token',
    CREDENTIAL_TIER,
    '\\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{8,}\\b|\\bgithub_pat_[A-Za-z0-9_]{8,}\\b',
    'g',
  ),
  patternRule('aws-key-id', CREDENTIAL_TIER, '\\b(?:AKIA|ASIA)[A-Z0-9]{16}\\b', 'g'),
  // HTTP auth schemes are case-insensitive, so a provider may echo `bearer` or `BEARER` too.
  patternRule('bearer', CREDENTIAL_TIER, '\\bBearer\\s+[A-Za-z0-9._~+/=-]{8,}', 'gi'),
  // A key body needs a digit or a capital, so an all-lowercase skill name such as
  // sk-create-manual-testing-playbook stays readable. The lookahead's class is the
  // key body's own class, so it cannot reach past the token to a capital elsewhere.
  patternRule(
    'provider-key',
    CREDENTIAL_TIER,
    '\\b(?:sk|rk|pk)-(?=[A-Za-z0-9_-]*[0-9A-Z])[A-Za-z0-9_-]{8,}'
      + '|\\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{6,}'
      + '|\\bxox[baprs]-(?=[A-Za-z0-9-]*[0-9])[A-Za-z0-9-]{8,}',
    'g',
  ),
  // Only the value is masked, and the key name stays readable so an operator can
  // tell which credential a child held. A value already inside a mask is left
  // alone, which is what keeps a second pass from rewriting the class name.
  patternRule(
    'key-value',
    CREDENTIAL_TIER,
    '(\\b(?:authorization|api[_-]?key|apikey|password|secret)"?\\s*[:=]\\s*"?)(?!\\[redacted:)[^\\s,;"\']+',
    'gi',
  ),
  // The closing quote is kept outside the match, so masked JSON stays parseable.
  patternRule(
    'id-field',
    IDENTITY_TIER,
    '("(?:workspace|workspace_?id|session_?id|org|org_?id|organization_?id|account_?id'
      + '|user_?id|email|uuid|request_?id)"\\s*:\\s*")[^"]*(?=")',
    'gi',
  ),
  patternRule('url', IDENTITY_TIER, '\\bhttps?:\\/\\/[^\\s"\'\\\\<>)]+', 'g'),
  patternRule('email', IDENTITY_TIER, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}', 'g'),
  patternRule('id-token', IDENTITY_TIER, '\\beyJ[A-Za-z0-9_-]{4,}(?:\\.[A-Za-z0-9_-]+){1,2}\\b', 'g'),
  patternRule(
    'provider-id',
    IDENTITY_TIER,
    '\\b(?:wrk|ws|org|acct|ses|usr|user|proj|key|sk)_[A-Za-z0-9]{6,}\\b',
    'g',
  ),
]);

const EMAIL_RULE = SECRET_PATTERNS.find((rule) => rule.class === EMAIL_CLASS);

// The two patterns the email scan runs: the sticky address pattern taken from the
// table row, and the local-part run it starts from.
const EMAIL_ADDRESS_PATTERN = new RegExp(EMAIL_RULE.source, 'y');
const EMAIL_LOCAL_RUN_PATTERN = /[A-Za-z0-9._%+-]+/g;

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Whether a value is a plain object whose entries can be walked.
 *
 * @param {unknown} value - The value to check.
 * @returns {boolean} True for an object that is neither null nor an array.
 */
function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Replace every match of one rule with that rule's class placeholder.
 *
 * A rule that captures its own prefix keeps it, so a masked password keeps the
 * key name that says which credential was found.
 *
 * @param {string} text - The text to mask.
 * @param {{class: string, source: string, flags: string}} rule - The row to apply.
 * @returns {string} The masked text.
 */
function maskRule(text, rule) {
  const pattern = new RegExp(rule.source, rule.flags);
  return text.replace(pattern, (match, prefix) => {
    const kept = typeof prefix === 'string' ? prefix : '';
    return `${kept}[redacted:${rule.class}]`;
  });
}

/**
 * Mask every email address in a string.
 *
 * A global replace tries the address pattern at every position of a run of
 * local-part characters, which is quadratic on a long run with no '@'. Every
 * position of a run ends its local part at the same '@', so only the run's first
 * position is tried and the scan stays linear on a log-sized input.
 *
 * @param {string} text - The text to mask.
 * @returns {string} The masked text.
 */
function maskEmailAddresses(text) {
  let masked = '';
  let copied = 0;
  let from = 0;
  while (from < text.length) {
    EMAIL_LOCAL_RUN_PATTERN.lastIndex = from;
    const run = EMAIL_LOCAL_RUN_PATTERN.exec(text);
    if (!run) break;
    from = run.index + run[0].length;
    if (text[from] !== '@') continue;
    EMAIL_ADDRESS_PATTERN.lastIndex = run.index;
    const address = EMAIL_ADDRESS_PATTERN.exec(text);
    if (!address) continue;
    masked += `${text.slice(copied, run.index)}[redacted:${EMAIL_CLASS}]`;
    copied = run.index + address[0].length;
    from = copied;
  }
  return masked + text.slice(copied);
}

/**
 * Mask every rule of one tier, in table order.
 *
 * @param {unknown} text - The text to mask.
 * @param {string} tier - The tier to apply.
 * @returns {unknown} The masked text, or the input unchanged when it is not a string.
 */
function maskTier(text, tier) {
  if (typeof text !== 'string' || text === '') return text;
  let masked = text;
  for (const rule of SECRET_PATTERNS) {
    if (rule.tier !== tier) continue;
    masked = rule.class === EMAIL_CLASS ? maskEmailAddresses(masked) : maskRule(masked, rule);
  }
  return masked;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. PUBLIC MASKERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Mask every credential shape in a string.
 *
 * URLs and email addresses are identity rather than credentials, so a narrative
 * keeps the links that make its claims checkable. Text that is already masked
 * comes back byte-identical.
 *
 * @param {unknown} text - The text to mask.
 * @returns {unknown} The masked text, or the input unchanged when it is not a string.
 */
function redactSecrets(text) {
  return maskTier(text, CREDENTIAL_TIER);
}

/**
 * Mask URLs, email addresses, provider ids and id tokens in a string.
 *
 * These shapes are what a lineage log echoes about the account the provider
 * billed, and no reader of a settled log keys on them, so the logs drop them.
 *
 * @param {unknown} text - The text to mask.
 * @returns {unknown} The masked text, or the input unchanged when it is not a string.
 */
function redactProviderIdentity(text) {
  return maskTier(text, IDENTITY_TIER);
}

/**
 * Copy a JSON-shaped value with every string inside it masked for credentials.
 *
 * State rows and event payloads are built as plain objects that the producer
 * still reads after it writes them, so the walk copies instead of rewriting in
 * place. Keys, numbers, booleans and null are returned as they are.
 *
 * @param {unknown} value - The value to copy.
 * @returns {unknown} The copy, with every string masked.
 */
function redactJsonStrings(value) {
  if (typeof value === 'string') return redactSecrets(value);
  if (Array.isArray(value)) return value.map((entry) => redactJsonStrings(entry));
  if (!isRecord(value)) return value;
  const masked = {};
  for (const [key, entry] of Object.entries(value)) masked[key] = redactJsonStrings(entry);
  return masked;
}

/**
 * Fresh global copies of the credential rules, one per row.
 *
 * A caller that keeps a compiled pattern across calls would otherwise carry one
 * row's `lastIndex` into another string, so every call compiles again.
 *
 * @returns {RegExp[]} One new global RegExp per credential row.
 */
function credentialPatterns() {
  return SECRET_PATTERNS
    .filter((rule) => rule.tier === CREDENTIAL_TIER)
    .map((rule) => new RegExp(rule.source, rule.flags));
}

/**
 * Whether a string carries any credential shape.
 *
 * The test runs on a copy with `g` dropped, because a global RegExp advances
 * `lastIndex` on each `.test()` and would answer false the second time the same
 * string is checked.
 *
 * @param {unknown} text - The text to check.
 * @returns {boolean} True when any credential row matches.
 */
function hasSecret(text) {
  if (typeof text !== 'string' || text === '') return false;
  return SECRET_PATTERNS.some((rule) => rule.tier === CREDENTIAL_TIER
    && new RegExp(rule.source, rule.flags.replace(/[gy]/g, '')).test(text));
}

module.exports = {
  SECRET_PATTERNS,
  credentialPatterns,
  hasSecret,
  redactJsonStrings,
  redactProviderIdentity,
  redactSecrets,
};
