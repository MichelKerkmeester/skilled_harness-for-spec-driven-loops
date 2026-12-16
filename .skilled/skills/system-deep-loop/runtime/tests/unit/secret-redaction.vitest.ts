// ───────────────────────────────────────────────────────────────────
// MODULE: Secret Redaction Tests
// ───────────────────────────────────────────────────────────────────

import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

type SecretRule = {
  readonly class: string;
  readonly tier: string;
  readonly source: string;
  readonly flags: string;
};

type Redaction = {
  SECRET_PATTERNS: readonly SecretRule[];
  credentialPatterns: () => RegExp[];
  hasSecret: (text: unknown) => boolean;
  redactJsonStrings: (value: unknown) => unknown;
  redactProviderIdentity: (text: unknown) => unknown;
  redactSecrets: (text: unknown) => unknown;
};

const requireCjs = createRequire(import.meta.url);
const redaction = requireCjs('../../lib/deep-loop/secret-redaction.cjs') as Redaction;

// Fixtures are assembled from parts, the way the suite already builds a planted token, so
// no credential-shaped literal sits in this file for a secret scanner to read.
function plantedToken(...parts: string[]): string {
  return parts.join('');
}

const BEARER_TOKEN = 'abcdef1234567890';
const GITHUB_TOKEN = plantedToken('ghp_', '0123456789abcdef0123456789abcdef0123');
const GITHUB_PAT = plantedToken('github_pat_', '11ABCDEFG0123456789_abcdefghij');
const SLACK_TOKEN = plantedToken('xoxb-', '123456789012-abcdefghij');
const AWS_KEY_ID = plantedToken('AKIA', 'IOSFODNN7EXAMPLE');
const AWS_SESSION_KEY_ID = plantedToken('ASIA', 'IOSFODNN7EXAMPLE');
const PEM_BLOCK = plantedToken(
  '-----BEGIN RSA PRIVATE ',
  'KEY-----\nMIIEowIBAAKCAQEA\n',
  '-----END RSA PRIVATE ',
  'KEY-----',
);
const TRUNCATED_PEM_BLOCK = plantedToken(
  '-----BEGIN RSA PRIVATE ',
  'KEY-----\nMIIEowIBAAKCAQEA1234abcdEFGH\n',
);
const PEM_HEADER_ONLY = plantedToken('-----BEGIN OPENSSH PRIVATE ', 'KEY-----');

type CredentialCase = {
  readonly name: string;
  readonly rule: string;
  readonly input: string;
  readonly masked: string;
};

const CREDENTIAL_CASES: CredentialCase[] = [
  {
    name: 'a bearer token',
    rule: 'bearer',
    input: `curl -H "Authorization: Bearer ${BEARER_TOKEN}"`,
    masked: 'curl -H "Authorization: [redacted:bearer]"',
  },
  {
    name: 'an sk- provider key',
    rule: 'provider-key',
    input: 'provider key sk-live-9f8e7d6c5b4a3210',
    masked: 'provider key [redacted:provider-key]',
  },
  {
    name: 'an sk-ant- provider key',
    rule: 'provider-key',
    input: 'claude key sk-ant-api03-AbCdEf1234567890',
    masked: 'claude key [redacted:provider-key]',
  },
  {
    name: 'a slack workspace token',
    rule: 'provider-key',
    input: `slack token ${SLACK_TOKEN}`,
    masked: 'slack token [redacted:provider-key]',
  },
  {
    name: 'a github personal access token',
    rule: 'github-token',
    input: `cloned with ${GITHUB_TOKEN}`,
    masked: 'cloned with [redacted:github-token]',
  },
  {
    name: 'a github fine-grained token',
    rule: 'github-token',
    input: `fine-grained ${GITHUB_PAT}`,
    masked: 'fine-grained [redacted:github-token]',
  },
  {
    name: 'an aws key id',
    rule: 'aws-key-id',
    input: `aws key ${AWS_KEY_ID}`,
    masked: 'aws key [redacted:aws-key-id]',
  },
  {
    name: 'an aws session key id',
    rule: 'aws-key-id',
    input: `assumed role ${AWS_SESSION_KEY_ID}`,
    masked: 'assumed role [redacted:aws-key-id]',
  },
  { name: 'a pem private key block', rule: 'pem-key', input: PEM_BLOCK, masked: '[redacted:pem-key]' },
  {
    name: 'a pem block whose end line never arrived',
    rule: 'pem-key',
    input: TRUNCATED_PEM_BLOCK,
    masked: '[redacted:pem-key]\n',
  },
  {
    name: 'a pem header with no body under it',
    rule: 'pem-key',
    input: PEM_HEADER_ONLY,
    masked: '[redacted:pem-key]',
  },
  {
    name: 'an authorization value',
    rule: 'key-value',
    input: 'authorization: AbCdEf123456',
    masked: 'authorization: [redacted:key-value]',
  },
  {
    name: 'an api_key value',
    rule: 'key-value',
    input: 'api_key=AbCdEf123456',
    masked: 'api_key=[redacted:key-value]',
  },
  {
    name: 'an api-key value in json',
    rule: 'key-value',
    input: '"api-key": "AbCdEf123456"',
    masked: '"api-key": "[redacted:key-value]"',
  },
  {
    name: 'an apikey value',
    rule: 'key-value',
    input: 'apikey=AbCdEf123456',
    masked: 'apikey=[redacted:key-value]',
  },
  {
    name: 'a password value',
    rule: 'key-value',
    input: 'password: hunter2hunter2',
    masked: 'password: [redacted:key-value]',
  },
  {
    name: 'a secret value',
    rule: 'key-value',
    input: 'secret=AbCdEf123456',
    masked: 'secret=[redacted:key-value]',
  },
];

type IdentityCase = {
  readonly name: string;
  readonly input: string;
  readonly masked: string;
};

const IDENTITY_CASES: IdentityCase[] = [
  { name: 'a url', input: 'https://api.example.com/v1/items?id=7', masked: '[redacted:url]' },
  { name: 'an email address', input: 'ops@example.com', masked: '[redacted:email]' },
  {
    name: 'a provider id field',
    input: '{"workspace":"acme-prod"}',
    masked: '{"workspace":"[redacted:id-field]"}',
  },
  {
    name: 'an id token',
    input: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl',
    masked: '[redacted:id-token]',
  },
  { name: 'a provider id token', input: 'session ses_9f8e7d6c5b4a', masked: 'session [redacted:provider-id]' },
];

const READABLE_SKILL_NAME = 'sk-create-manual-testing-playbook';

describe('redactSecrets — every credential shape', () => {
  for (const testCase of CREDENTIAL_CASES) {
    it(`masks ${testCase.name} as [redacted:${testCase.rule}]`, () => {
      expect(redaction.redactSecrets(testCase.input)).toBe(testCase.masked);
    });

    it(`leaves its own mask of ${testCase.name} unchanged`, () => {
      expect(redaction.redactSecrets(testCase.masked)).toBe(testCase.masked);
    });
  }

  it('covers every credential row the table carries', () => {
    const covered = new Set(CREDENTIAL_CASES.map((testCase) => testCase.rule));
    const rows = redaction.SECRET_PATTERNS.filter((rule) => rule.tier === 'credential');
    expect(rows.length).toBeGreaterThan(0);
    for (const rule of rows) expect(covered).toContain(rule.class);
  });
});

describe('redactSecrets — an unterminated pem block', () => {
  it('stops masking at the first line that is not base64', () => {
    const narrative = `${TRUNCATED_PEM_BLOCK}the review loop converged`;
    expect(redaction.redactSecrets(narrative)).toBe('[redacted:pem-key]\nthe review loop converged');
  });

  it('leaves a whole block masked as one span, with its end line gone', () => {
    const masked = redaction.redactSecrets(PEM_BLOCK) as string;
    expect(masked).toBe('[redacted:pem-key]');
    expect(masked).not.toContain('MIIEowIBAAKCAQEA');
  });
});

describe('redactSecrets — the two tiers', () => {
  const text = 'read https://example.com/report?id=7 or write to ops@example.com';

  it('keeps a url and an email address readable', () => {
    expect(redaction.redactSecrets(text)).toBe(text);
  });

  it('masks the same url and email address under the identity tier', () => {
    expect(redaction.redactProviderIdentity(text)).toBe(
      'read [redacted:url] or write to [redacted:email]',
    );
  });

  it('leaves a credential alone when only identity is masked', () => {
    const credential = `token ${GITHUB_TOKEN}`;
    expect(redaction.redactProviderIdentity(credential)).toBe(credential);
  });
});

describe('redactProviderIdentity — every identity shape', () => {
  for (const testCase of IDENTITY_CASES) {
    it(`masks ${testCase.name}`, () => {
      expect(redaction.redactProviderIdentity(testCase.input)).toBe(testCase.masked);
      expect(redaction.redactProviderIdentity(testCase.masked)).toBe(testCase.masked);
    });
  }

  it('keeps the quotes of a masked id field so the json parses', () => {
    const masked = redaction.redactProviderIdentity(
      '{"workspace":"acme-prod","uuid":"abc-123","at":"2026-01-01T00:00:00Z"}',
    ) as string;
    expect(JSON.parse(masked)).toEqual({
      workspace: '[redacted:id-field]',
      uuid: '[redacted:id-field]',
      at: '2026-01-01T00:00:00Z',
    });
  });
});

describe('redactSecrets — idempotence and pass-through', () => {
  it('changes nothing when it runs over its own output', () => {
    const text = `Authorization: Bearer ${BEARER_TOKEN} key sk-live-9f8e7d6c5b4a3210 `
      + `password: hunter2hunter2 ${GITHUB_TOKEN}`;
    const once = redaction.redactSecrets(text) as string;
    expect(redaction.redactSecrets(once)).toBe(once);
    expect(once).not.toContain('hunter2hunter2');
    expect(once).not.toContain('ghp_');
    expect(once).toContain('[redacted:bearer]');
    expect(once).toContain('[redacted:provider-key]');
    expect(once).toContain('[redacted:key-value]');
    expect(once).toContain('[redacted:github-token]');
  });

  it('leaves a string that is already masked unchanged', () => {
    for (const mask of ['[redacted:bearer]', '[redacted:key-value]', '[redacted:pem-key]']) {
      expect(redaction.redactSecrets(mask)).toBe(mask);
      expect(redaction.redactSecrets(`token ${mask}`)).toBe(`token ${mask}`);
    }
  });

  it('returns non-string input as it is', () => {
    const value = { token: 'x' };
    expect(redaction.redactSecrets(null)).toBeNull();
    expect(redaction.redactSecrets(undefined)).toBeUndefined();
    expect(redaction.redactSecrets(42)).toBe(42);
    expect(redaction.redactSecrets(value)).toBe(value);
  });

  it('masks a token inside a json-escaped string', () => {
    const escaped = `{\\"note\\":\\"leaked ${GITHUB_TOKEN}\\"}`;
    expect(redaction.redactSecrets(escaped)).toBe('{\\"note\\":\\"leaked [redacted:github-token]\\"}');
  });

  it('leaves a readable skill name alone', () => {
    expect(redaction.redactSecrets(READABLE_SKILL_NAME)).toBe(READABLE_SKILL_NAME);
    expect(redaction.redactSecrets(`see ${READABLE_SKILL_NAME} for the checklist`))
      .toBe(`see ${READABLE_SKILL_NAME} for the checklist`);
  });
});

describe('hasSecret', () => {
  it('answers true both times it is asked about the same string', () => {
    const text = `Authorization: Bearer ${BEARER_TOKEN}`;
    expect(redaction.hasSecret(text)).toBe(true);
    expect(redaction.hasSecret(text)).toBe(true);
  });

  it('answers true for each credential shape', () => {
    for (const testCase of CREDENTIAL_CASES) expect(redaction.hasSecret(testCase.input)).toBe(true);
  });

  it('answers false for a readable skill name, plain prose and non-strings', () => {
    expect(redaction.hasSecret(READABLE_SKILL_NAME)).toBe(false);
    expect(redaction.hasSecret('the review loop converged after four passes')).toBe(false);
    expect(redaction.hasSecret('https://example.com/report?id=7')).toBe(false);
    expect(redaction.hasSecret(null)).toBe(false);
    expect(redaction.hasSecret(undefined)).toBe(false);
  });
});

describe('redactJsonStrings', () => {
  it('masks every string in an object and in an array', () => {
    const input = {
      token: GITHUB_TOKEN,
      nested: { header: `Authorization: Bearer ${BEARER_TOKEN}` },
      list: ['password: hunter2hunter2', 7, null, true],
      count: 3,
    };
    const masked = redaction.redactJsonStrings(input) as typeof input;
    expect(masked.token).toBe('[redacted:github-token]');
    expect(masked.nested.header).toBe('Authorization: [redacted:bearer]');
    expect(masked.list).toEqual(['password: [redacted:key-value]', 7, null, true]);
    expect(masked.count).toBe(3);
  });

  it('does not touch the value it was handed', () => {
    const input = { token: GITHUB_TOKEN, nested: { header: `Bearer ${BEARER_TOKEN}` } };
    redaction.redactJsonStrings(input);
    expect(input.token).toBe(GITHUB_TOKEN);
    expect(input.nested.header).toBe(`Bearer ${BEARER_TOKEN}`);
  });

  it('returns non-string leaves unchanged', () => {
    expect(redaction.redactJsonStrings(null)).toBeNull();
    expect(redaction.redactJsonStrings(12)).toBe(12);
    expect(redaction.redactJsonStrings(true)).toBe(true);
    expect(redaction.redactJsonStrings('plain text')).toBe('plain text');
  });
});

describe('SECRET_PATTERNS', () => {
  it('freezes the table and every row', () => {
    expect(Object.isFrozen(redaction.SECRET_PATTERNS)).toBe(true);
    for (const rule of redaction.SECRET_PATTERNS) expect(Object.isFrozen(rule)).toBe(true);
  });

  it('names a class, a tier, a source and flags on every row', () => {
    for (const rule of redaction.SECRET_PATTERNS) {
      expect(rule.class).not.toBe('');
      expect(['credential', 'identity']).toContain(rule.tier);
      expect(typeof rule.source).toBe('string');
      expect(() => new RegExp(rule.source, rule.flags)).not.toThrow();
    }
  });

  it('carries both tiers', () => {
    const tiers = new Set(redaction.SECRET_PATTERNS.map((rule) => rule.tier));
    expect(tiers).toEqual(new Set(['credential', 'identity']));
  });

  it('hands out fresh global credential patterns on every call', () => {
    const first = redaction.credentialPatterns();
    const second = redaction.credentialPatterns();
    expect(first.length).toBeGreaterThan(0);
    for (const pattern of first) expect(pattern.global).toBe(true);
    expect(first[0]).not.toBe(second[0]);
  });
});
