#!/usr/bin/env node

// ───────────────────────────────────────────────────────────────────
// MODULE: Adjudicate Claims
// ───────────────────────────────────────────────────────────────────

'use strict';

// The service is TypeScript and imports its siblings through `.js` specifiers, so a
// plain Node process cannot load it. The bootstrap runs the CLI in a tsx child, exactly
// as the mode event append CLI does, and the in-process loader below covers a test
// process that calls the exported function directly.

const TSX_LOADER = require.resolve('./tsx-loader.mjs');
const isTsxLoaded = process.env.DEEP_LOOP_TSX_LOADED === '1';

function runTsxBootstrap() {
  const { spawn } = require('node:child_process');
  const child = spawn(
    process.execPath,
    ['--import', TSX_LOADER, __filename, ...process.argv.slice(2)],
    {
      cwd: process.cwd(),
      env: require('./runtime-bootstrap.cjs').tsxChildEnv({ DEEP_LOOP_TSX_LOADED: '1' }),
      stdio: [process.stdin.isTTY ? 'ignore' : 'pipe', 'pipe', 'pipe'],
    },
  );

  if (!process.stdin.isTTY && child.stdin) {
    child.stdin.on('error', () => {});
    process.stdin.pipe(child.stdin);
  }

  child.stdout?.pipe(process.stdout);
  child.stderr?.pipe(process.stderr);

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      child.kill(signal);
    });
  }

  child.on('close', (status, signal) => {
    if (status !== null) {
      process.exit(status);
    }
    process.exit(signal === 'SIGINT' ? 130 : signal === 'SIGTERM' ? 143 : 1);
  });
}

if (require.main === module && !isTsxLoaded) {
  runTsxBootstrap();
}

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const BATCH_SIZE = 20;
// Two mirrored slots plus one slot per required probe: a round costs six dispatches
// for every batch of at most twenty claims.
const DEFAULT_TIMEOUT_SECONDS = 600;
const SNAPSHOT_EVENT_TYPE = 'deep-review.claim-packet.snapshot-recorded';
const SNAPSHOT_LEDGER_ID = 'claim-packet-snapshots';
const SNAPSHOT_AUDIT_LEDGER_ID = 'claim-packet-snapshots-authorization-audit';
const SNAPSHOT_POLICY_ID = 'claim-packet-snapshot-write';
const AUTHORITY = Object.freeze({ state: 'shadowing', epoch: 1 });
const RUBRIC_TEXT = [
  'Prefer the candidate that the cited evidence most directly supports.',
  'Treat a claim as unsupported when the cited file excerpts do not establish it.',
].join(' ');
const REFERENCE_TEXT = 'The claim packet is the only evidence presented to the judge.';
const JUDGE_INSTRUCTIONS = [
  'You are the second reviewer for a set of review claims.',
  'Each claim shows two blinded candidates. Judge each claim on its own evidence.',
  'Return one JSON object and no other text:',
  '{"answers":[{"findingId":"<id>","outcome":"preference|tie|abstain","preferredOpaqueLabel":"<label or null>","rationale":"<short reason>","evidenceLocators":["<locator>"],"uncertainty":0.0,"hardVeto":false}]}',
  'Use preference with exactly one offered opaque label when one candidate is better supported.',
  'Use tie, abstain or insufficient-evidence with a null preferredOpaqueLabel when the evidence does not decide.',
].join('\n');

const SEVERITIES = new Set(['p0', 'p1']);

// ───────────────────────────────────────────────────────────────────
// 2. LIBRARY LOADING
// ───────────────────────────────────────────────────────────────────

function ensureTypeScriptLoader() {
  if (isTsxLoaded) return;
  try {
    require('tsx/esm/api').register({ tsconfig: require('./runtime-bootstrap.cjs').TSX_TSCONFIG });
  } catch {
    // The dynamic import below reports the actionable failure.
  }
}

async function loadLibraries() {
  ensureTypeScriptLoader();
  const [
    adjudication,
    authorizedLedger,
    eventEnvelope,
    locksAndFencing,
    replayFingerprint,
  ] = await Promise.all([
    import('../lib/blinded-adjudication/index.ts'),
    import('../lib/authorized-ledger/index.ts'),
    import('../lib/event-envelope/index.ts'),
    import('../lib/locks-and-fencing/index.ts'),
    import('../lib/replay-fingerprint/index.ts'),
  ]);
  return {
    adjudication,
    authorizedLedger,
    eventEnvelope,
    locksAndFencing,
    replayFingerprint,
  };
}

// ───────────────────────────────────────────────────────────────────
// 3. INPUT NORMALIZATION
// ───────────────────────────────────────────────────────────────────

function sha256(value) {
  return createHash('sha256').update(String(value)).digest('hex');
}

function shortHash(value) {
  return sha256(value).slice(0, 16);
}

function sanitizeIdentity(value, fallback) {
  const raw = typeof value === 'string' ? value.trim() : '';
  const cleaned = raw
    .replace(/[^A-Za-z0-9._:@/-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[^A-Za-z0-9]+/, '')
    .replace(/[^A-Za-z0-9]+$/, '');
  const bounded = cleaned.slice(0, 200);
  return bounded || fallback;
}

function normalizeIdentity(value, fallback) {
  if (!value || typeof value !== 'object') {
    return { executor: fallback, model: null };
  }
  return {
    executor: sanitizeIdentity(value.executor, fallback),
    model: typeof value.model === 'string' && value.model.trim() !== ''
      ? value.model
      : null,
  };
}

function toTextList(value) {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) return value.map((entry) => toText(entry)).filter(Boolean);
  const single = toText(value);
  return single ? [single] : [];
}

function toText(value) {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return '';
    }
  }
  return String(value);
}

function normalizeExcerpts(value) {
  if (!Array.isArray(value)) return toTextList(value);
  return value.map((entry) => {
    if (typeof entry === 'string') return entry.trim();
    if (!entry || typeof entry !== 'object') return toText(entry);
    const location = [entry.path ?? entry.file, entry.lines ?? entry.line]
      .filter((part) => part !== undefined && part !== null && part !== '')
      .join(':');
    const body = toText(entry.excerpt ?? entry.text ?? entry.content);
    return [location, body].filter(Boolean).join('\n');
  }).filter(Boolean);
}

function normalizeClaims(value) {
  const entries = Array.isArray(value)
    ? value
    : (value && typeof value === 'object' && Array.isArray(value.claims) ? value.claims : null);
  if (!entries) {
    throw new Error('Claims input must be an array or an object holding a claims array');
  }
  return entries
    .filter((entry) => entry && typeof entry === 'object')
    .map((entry, index) => ({
      findingId: typeof entry.findingId === 'string' && entry.findingId.trim() !== ''
        ? entry.findingId.trim()
        : `finding-${index + 1}`,
      severity: String(entry.severity ?? entry.finalSeverity ?? '').toLowerCase(),
      title: toText(entry.title ?? entry.summary ?? entry.claim),
      evidenceRefs: toTextList(entry.evidenceRefs ?? entry.evidence_refs),
      counterevidenceSought: toTextList(
        entry.counterevidenceSought ?? entry.counterevidence_sought,
      ),
      alternativeExplanation: toTextList(
        entry.alternativeExplanation ?? entry.alternative_explanation,
      ),
      citedExcerpts: normalizeExcerpts(entry.citedExcerpts ?? entry.cited_excerpts),
      packet: entry,
    }))
    .filter((entry) => SEVERITIES.has(entry.severity));
}

// ───────────────────────────────────────────────────────────────────
// 4. CANDIDATES AND JUDGE PAYLOAD
// ───────────────────────────────────────────────────────────────────

function candidateContent(claim, stance) {
  const lines = [];
  lines.push(stance === 'holds'
    ? 'CANDIDATE A: the claim holds as stated.'
    : 'CANDIDATE B: the claim does not hold.');
  if (claim.title) {
    lines.push(`CLAIM: ${claim.title}`);
  }
  lines.push('EVIDENCE REFS:');
  if (claim.evidenceRefs.length === 0) {
    lines.push('- none recorded');
  } else {
    claim.evidenceRefs.forEach((reference) => lines.push(`- ${reference}`));
  }
  lines.push('CITED EXCERPTS:');
  if (claim.citedExcerpts.length === 0) {
    lines.push('none recorded');
  } else {
    claim.citedExcerpts.forEach((excerpt) => {
      lines.push(excerpt);
      lines.push('');
    });
  }
  lines.push('COUNTEREVIDENCE SOUGHT:');
  if (claim.counterevidenceSought.length === 0) {
    lines.push('- none recorded');
  } else {
    claim.counterevidenceSought.forEach((entry) => lines.push(`- ${entry}`));
  }
  lines.push('ALTERNATIVE EXPLANATION:');
  if (claim.alternativeExplanation.length === 0) {
    lines.push('none recorded');
  } else {
    claim.alternativeExplanation.forEach((entry) => lines.push(entry));
  }
  return lines.join('\n');
}

function buildClaimCandidates(adjudication, claim, producer) {
  const holdsContent = candidateContent(claim, 'holds');
  const notHoldsContent = candidateContent(claim, 'not-holds');
  const producerId = sanitizeIdentity(`producer-${producer.executor}`, 'producer');
  const providerId = sanitizeIdentity(`producer-provider-${producer.executor}`, 'producer-provider');
  const authorId = sanitizeIdentity(`producer-author-${producer.executor}`, 'producer-author');
  const holdsDigest = adjudication.digestCandidateContent(holdsContent);
  const notHoldsDigest = adjudication.digestCandidateContent(notHoldsContent);
  const candidates = [
    {
      candidateDigest: holdsDigest,
      content: holdsContent,
      producerId,
      equivalentProducerIds: [],
      providerId,
      authorId,
      originalPosition: 1,
      declaredConfidence: null,
    },
    {
      candidateDigest: notHoldsDigest,
      content: notHoldsContent,
      producerId,
      equivalentProducerIds: [],
      providerId,
      authorId,
      originalPosition: 2,
      declaredConfidence: null,
    },
  ];
  return { candidates, holdsDigest, notHoldsDigest };
}

function buildJudgeProfile(claim, verifier) {
  const model = verifier.model ?? 'unspecified';
  const judgeId = sanitizeIdentity(
    `verifier-${verifier.executor}-${model}`,
    `verifier-${verifier.executor}`,
  );
  return {
    judgeId,
    equivalentIdentityIds: [],
    modelFamily: sanitizeIdentity(model, 'unspecified-model'),
    providerFamily: sanitizeIdentity(verifier.executor, 'unspecified-provider'),
    reasoningMethod: 'paired-claim-adjudication',
    evidenceProvenanceDigests: [sha256(`claim-packet-${claim.findingId}`)],
    residualErrorGroup: 'cross-executor-review',
    competenceEstimate: null,
  };
}

function buildJudgePrompt(slotIndex, slotKind, claims) {
  const payload = {
    task: 'adjudicate-review-claims',
    slot: slotIndex,
    slotKind,
    claims: claims.map((claim) => ({
      findingId: claim.findingId,
      candidates: claim.assignment.candidates,
      contextCue: claim.assignment.contextCue,
      rubricDigest: claim.assignment.rubricDigest,
      referenceDigest: claim.assignment.referenceDigest,
    })),
  };
  return `${JSON.stringify(payload, null, 2)}\n\n${JUDGE_INSTRUCTIONS}`;
}

// ───────────────────────────────────────────────────────────────────
// 5. JUDGE ANSWER PARSING
// ───────────────────────────────────────────────────────────────────

function findAnswers(value) {
  if (typeof value === 'string') {
    const start = value.indexOf('{');
    const end = value.lastIndexOf('}');
    if (start === -1 || end <= start) return null;
    try {
      return findAnswers(JSON.parse(value.slice(start, end + 1)));
    } catch {
      return null;
    }
  }
  if (Array.isArray(value)) {
    if (value.every((entry) => entry
      && typeof entry === 'object'
      && Object.prototype.hasOwnProperty.call(entry, 'findingId'))) {
      return value;
    }
    for (const entry of value) {
      const nested = findAnswers(entry);
      if (nested) return nested;
    }
    return null;
  }
  if (!value || typeof value !== 'object') return null;
  if (Array.isArray(value.answers)) return value.answers;
  for (const key of ['result', 'content', 'text', 'message', 'part', 'parts', 'response']) {
    if (Object.prototype.hasOwnProperty.call(value, key)) {
      const nested = findAnswers(value[key]);
      if (nested) return nested;
    }
  }
  return null;
}

function parseJudgeAnswers(output) {
  const text = typeof output === 'string' ? output : '';
  const candidates = [];
  const trimmed = text.trim();
  if (trimmed !== '') candidates.push(trimmed);
  for (const line of text.split(/\r?\n/)) {
    const entry = line.trim();
    if (entry.startsWith('{') || entry.startsWith('[')) candidates.push(entry);
  }
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(text.slice(firstBrace, lastBrace + 1));
  }
  for (const candidate of candidates) {
    try {
      const answers = findAnswers(JSON.parse(candidate));
      if (answers) return answers;
    } catch {
      // Try the next candidate; a stream wrapper may hold the JSON on another line.
    }
  }
  throw new Error('Judge answer payload is not a JSON answers object');
}

async function resolveJudgeAnswers(result) {
  if (Array.isArray(result)) return result;
  if (result && typeof result === 'object' && Array.isArray(result.answers)) {
    return result.answers;
  }
  if (typeof result === 'string') return parseJudgeAnswers(result);
  throw new Error('Judge function returned no parseable answers');
}

function answerFor(answers, findingId) {
  if (!Array.isArray(answers)) return null;
  return answers.find((entry) =>
    entry && typeof entry === 'object' && String(entry.findingId) === findingId) ?? null;
}

function judgeSubmission(adjudication, session, slotIndex, answer, assignment) {
  if (!answer || typeof answer !== 'object') {
    throw new Error('Judge gave no answer for a claim');
  }
  const offered = assignment.candidates.map((candidate) => candidate.opaqueLabel);
  const preferred = answer.preferredOpaqueLabel;
  if (preferred !== undefined && preferred !== null && !offered.includes(String(preferred))) {
    throw new Error('Judge preferred an opaque label outside the assignment');
  }
  const requestedOutcome = typeof answer.outcome === 'string' ? answer.outcome : '';
  const allowed = new Set(Object.values(adjudication.JudgmentOutcomes));
  if (!allowed.has(requestedOutcome)) {
    // An unrecognised outcome is a malformed answer: a label alone never states a
    // judgment, and guessing one would let a broken answer confirm or refute a claim.
    throw new Error('Judge gave an outcome outside the known judgment outcomes');
  }
  const outcome = requestedOutcome;
  const isPreference = outcome === adjudication.JudgmentOutcomes.PREFERENCE;
  if (isPreference && (preferred === undefined || preferred === null)) {
    throw new Error('A preference answer must name one opaque label');
  }
  if (!isPreference && preferred !== undefined && preferred !== null) {
    throw new Error('A non-preference answer must not name an opaque label');
  }
  const evidenceLocators = Array.isArray(answer.evidenceLocators)
    ? answer.evidenceLocators.map((entry) => toText(entry)).filter(Boolean)
    : [];
  const rationale = toText(answer.rationale);
  return {
    judgmentId: sanitizeIdentity(
      `judgment-${session.adjudicationId}-${slotIndex}`,
      `judgment-${slotIndex}`,
    ),
    outcome,
    preferredOpaqueLabel: isPreference ? String(preferred) : null,
    rationale: rationale.slice(0, 4_000) || 'judged from the cited claim evidence',
    evidenceLocators: evidenceLocators.length > 0
      ? evidenceLocators
      : [`evidence-${shortHash(session.claim.findingId)}-${slotIndex}`],
    uncertainty: typeof answer.uncertainty === 'number'
      && Number.isFinite(answer.uncertainty)
      && answer.uncertainty >= 0
      && answer.uncertainty <= 1
      ? answer.uncertainty
      : 0.5,
    hardVeto: answer.hardVeto === true,
  };
}

// ───────────────────────────────────────────────────────────────────
// 6. SCRIPT-OWNED SNAPSHOT LEDGER
// ───────────────────────────────────────────────────────────────────

function snapshotEventDefinition() {
  return {
    eventType: SNAPSHOT_EVENT_TYPE,
    currentVersion: 1,
    versions: [{
      version: 1,
      payload: {
        requiredFields: ['findingId', 'snapshot'],
        validate: (payload) => typeof payload.findingId === 'string'
          && payload.findingId.length > 0
          && typeof payload.snapshot === 'object'
          && payload.snapshot !== null
          && !Array.isArray(payload.snapshot),
      },
    }],
    upcasters: [],
  };
}

async function authorizeSnapshotAppend(ledger, gateway, policyRegistry, event) {
  const head = await ledger.getVerifiedHead();
  const policy = policyRegistry.resolve(SNAPSHOT_POLICY_ID, 1);
  const authorization = await gateway.authorize({
    requestId: `authorize-${event.envelope.event_id}`,
    mode: 'blinded-adjudication-shadow',
    event,
    priorHead: head,
    priorStateVersion: 'claim-packet-snapshot@1',
    priorStateFingerprint: head.recordHash,
    actorId: 'claim-adjudication-writer',
    capabilityId: 'write',
    authorityEpoch: AUTHORITY.epoch,
    policy: {
      policyId: policy.policyId,
      policyVersion: policy.policyVersion,
      policyDigest: policy.digest,
    },
    evidenceDigest: event.canonicalDigest,
  });
  if (authorization.verdict !== 'allow') {
    throw new Error(`Snapshot append was denied: ${authorization.reasonCode}`);
  }
  return authorization.proof;
}

async function createVerifiedSnapshotReplay(libraries, options) {
  const { authorizedLedger, eventEnvelope, locksAndFencing, replayFingerprint } = libraries;
  const findingHash = shortHash(options.claim.findingId);
  const runId = `claim-snapshot-${findingHash}`;
  const rootDirectory = path.join(options.artifactDir, 'adjudication-claims', findingHash, 'snapshot-ledger');
  const timestamp = options.now().toISOString();
  const registry = new eventEnvelope.EventTypeRegistry([
    snapshotEventDefinition(),
    replayFingerprint.replayFingerprintAttestationEventDefinition(),
  ]);
  const authorityProvider = () => AUTHORITY;
  const ledger = new authorizedLedger.AppendOnlyLedger({
    rootDirectory,
    ledgerId: SNAPSHOT_LEDGER_ID,
    auditLedgerId: SNAPSHOT_AUDIT_LEDGER_ID,
    authorityProvider,
    now: options.now,
  }, registry);
  const policyRegistry = new authorizedLedger.TransitionPolicyRegistry([{
    policyId: SNAPSHOT_POLICY_ID,
    policyVersion: 1,
    evaluatorVersion: '1',
    ruleIds: ['snapshot-write'],
    capturedAuthorizationState: AUTHORITY,
    evaluate: () => ({
      verdict: 'allow',
      reasonCode: 'allowed',
      matchedRuleIds: ['snapshot-write'],
    }),
  }]);
  const gateway = new authorizedLedger.TransitionAuthorizationGateway({
    rootDirectory,
    auditLedgerId: SNAPSHOT_AUDIT_LEDGER_ID,
    authorityProvider,
    now: options.now,
    identityResolver: ({ evaluationInput }) => ({
      actorId: evaluationInput.actorId,
      capabilityId: evaluationInput.capabilityId,
      evidenceDigest: evaluationInput.evidenceDigest,
    }),
  }, ledger, policyRegistry);

  const snapshotEvent = eventEnvelope.prepareEventWrite({
    envelope_version: eventEnvelope.CURRENT_ENVELOPE_VERSION,
    event_id: `claim-packet-snapshot-${findingHash}`,
    event_type: SNAPSHOT_EVENT_TYPE,
    event_version: 1,
    stream_id: `claim-packet-${findingHash}`,
    stream_sequence: 1,
    occurred_at: timestamp,
    recorded_at: timestamp,
    producer: { name: 'adjudicate-claims', version: '1' },
    authority_epoch: AUTHORITY.epoch,
    correlation_id: runId,
    causation_id: null,
    idempotency_key: `claim-packet-snapshot-${findingHash}`,
    payload: {
      findingId: options.claim.findingId,
      snapshot: options.claim.packet,
    },
  }, registry);
  // A retry reuses the snapshot this finding already recorded. The ledger binds one
  // event identity to one digest, and a second authorization for that identity is
  // refused, so appending again would read as an unavailable check. Reusing the
  // recorded bytes also keeps the replay fingerprint stable across runs.
  const existingEvents = await ledger.readVerifiedEvents();
  const recordedSnapshot = existingEvents.find(
    (verified) => verified.event.effective.envelope.event_id === snapshotEvent.envelope.event_id,
  );
  if (recordedSnapshot) {
    const recordedPacketDigest = eventEnvelope.sha256Bytes(eventEnvelope.canonicalBytes(
      recordedSnapshot.event.effective.envelope.payload.snapshot,
    ));
    const currentPacketDigest = eventEnvelope.sha256Bytes(
      eventEnvelope.canonicalBytes(options.claim.packet),
    );
    if (recordedPacketDigest !== currentPacketDigest) {
      throw new Error('The snapshot ledger already holds a different claim packet for this finding');
    }
  } else {
    const snapshotProof = await authorizeSnapshotAppend(
      ledger,
      gateway,
      policyRegistry,
      snapshotEvent,
    );
    await locksAndFencing.appendAuthorizedThroughFence(ledger, snapshotEvent, snapshotProof);
  }

  const projection = { findingIds: [] };
  const componentRegistry = new replayFingerprint.ReplayComponentRegistry([{
    reducerId: 'claim-packet-snapshots',
    reducerVersion: '1',
    projectionSchemaVersion: '1',
    requiredReplayInputKeys: ['initial_state'],
    reducerRegistry: new authorizedLedger.TypedReducerRegistry([{
      eventType: SNAPSHOT_EVENT_TYPE,
      reducerVersion: '1',
      reduce: (state, event) => ({
        findingIds: [
          ...state.findingIds,
          String(event.effective.envelope.payload.findingId),
        ],
      }),
    }]),
  }]);
  const replay = {
    reducerId: 'claim-packet-snapshots',
    reducerVersion: '1',
    projectionSchemaVersion: '1',
    initialState: projection,
    replayInputDigests: {
      initial_state: eventEnvelope.sha256Bytes(eventEnvelope.canonicalBytes(projection)),
    },
  };
  const versionRegistry = replayFingerprint.createReplayFingerprintVersionRegistry();
  const derived = await replayFingerprint.deriveReplayFingerprint({
    ledger,
    eventRegistry: registry,
    versionRegistry,
    componentRegistry,
    runId,
    rangeStartSequence: 1,
    rangeEndSequence: 1,
    replay,
  });
  const attestationEventId = `claim-packet-attestation-${findingHash}`;
  // The attestation is bound to the same prior head, so a retry skips its
  // authorization too and lets the verification below read the recorded one.
  const recordedAttestation = existingEvents.some(
    (verified) => verified.event.effective.envelope.event_id === attestationEventId,
  );
  if (!recordedAttestation) {
    const attestation = replayFingerprint.prepareReplayFingerprintAttestation(
      derived,
      registry,
      versionRegistry,
      {
        eventId: attestationEventId,
        streamId: `claim-packet-attestation-${findingHash}`,
        streamSequence: 2,
        occurredAt: timestamp,
        recordedAt: timestamp,
        producer: { name: 'adjudicate-claims', version: '1' },
        authorityEpoch: AUTHORITY.epoch,
        correlationId: runId,
        causationId: snapshotEvent.envelope.event_id,
        idempotencyKey: `claim-packet-attestation-${findingHash}`,
      },
    );
    const attestationProof = await authorizeSnapshotAppend(
      ledger,
      gateway,
      policyRegistry,
      attestation,
    );
    await replayFingerprint.recordReplayFingerprintAttestation(
      ledger,
      attestation,
      attestationProof,
      derived,
      versionRegistry,
    );
  }
  const verification = await replayFingerprint.verifyReplayFingerprint({
    ledger,
    eventRegistry: registry,
    versionRegistry,
    componentRegistry,
    consumer: 'whole-system-replay',
    fingerprintVersion: 1,
    runId,
    rangeStartSequence: 1,
    rangeEndSequence: 1,
    replay,
  });
  if (!verification.ok) {
    throw new Error(`Replay fingerprint did not verify: ${verification.failure.code}`);
  }
  return verification.verified;
}

// ───────────────────────────────────────────────────────────────────
// 7. JUDGE DISPATCH
// ───────────────────────────────────────────────────────────────────

async function dispatchJudgeToVerifier(context) {
  const { buildLineageCommand } = require('./fanout-run.cjs');
  const { runAuditedExecutorCommand } = await import('../lib/deep-loop/executor-audit.ts');
  const lineage = {
    kind: context.verifier.executor,
    model: context.verifier.model ?? undefined,
    reasoningEffort: 'medium',
    serviceTier: null,
    label: 'review-verifier',
  };
  const built = buildLineageCommand(
    lineage,
    context.prompt,
    'workspace-write',
    'acceptEdits',
    { env: process.env, directoryRoot: process.cwd() },
  );
  const stateLogPath = path.join(
    context.artifactDir,
    'adjudication-claims',
    'dispatch-failures.jsonl',
  );
  fs.mkdirSync(path.dirname(stateLogPath), { recursive: true });
  let stdout = '';
  const status = runAuditedExecutorCommand({
    command: built.command,
    args: built.args,
    cwd: built.cwd ?? process.cwd(),
    timeoutSeconds: context.timeoutSeconds,
    stateLogPath,
    executor: { kind: context.verifier.executor, model: context.verifier.model ?? undefined },
    iteration: 0,
    input: built.input,
    echoStdout: false,
    onStdout: (text) => {
      stdout = text;
    },
  });
  if (status !== 0) {
    throw new Error(`The verifier dispatch was refused with status ${status}`);
  }
  return stdout;
}

// ───────────────────────────────────────────────────────────────────
// 8. VERDICT MAPPING
// ───────────────────────────────────────────────────────────────────

function mapVerdictToCheckStatus(adjudication, adaptedVerdict, session) {
  if (session.judgeAbstained) {
    return { checkStatus: 'abstained', reason: 'judge-abstained' };
  }
  if (adaptedVerdict.status === adjudication.AdjudicationStatuses.STABLE) {
    if (adaptedVerdict.preferredCandidateDigest === session.holdsDigest) {
      return { checkStatus: 'confirmed', reason: 'stable-preference-for-claim' };
    }
    if (adaptedVerdict.preferredCandidateDigest === session.notHoldsDigest) {
      return { checkStatus: 'refuted', reason: 'stable-preference-against-claim' };
    }
    return { checkStatus: 'abstained', reason: 'stable-without-preference' };
  }
  if (adaptedVerdict.status === adjudication.AdjudicationStatuses.UNSTABLE) {
    return { checkStatus: 'abstained', reason: 'unstable' };
  }
  return { checkStatus: 'abstained', reason: 'inconclusive' };
}

// ───────────────────────────────────────────────────────────────────
// 9. CLAIM SESSION
// ───────────────────────────────────────────────────────────────────

async function createClaimSession(libraries, options) {
  const { adjudication } = libraries;
  const findingHash = shortHash(options.claim.findingId);
  const verifiedReplay = await createVerifiedSnapshotReplay(libraries, options);
  const built = buildClaimCandidates(adjudication, options.claim, options.producer);
  const request = adjudication.createDeepReviewAdjudicationRequest({
    candidateDigests: built.candidates.map((candidate) => candidate.candidateDigest),
    rubricDigest: sha256(RUBRIC_TEXT),
    referenceDigest: sha256(REFERENCE_TEXT),
    judgePolicyVersion: 'deep-review-adjudication@1',
    counterfactualPolicyVersion: 'deep-review-counterfactual@1',
    quorum: 1,
    minimumEffectiveIndependence: 1,
    replayFingerprint: verifiedReplay.descriptor.final_digest,
  });
  const serviceRoot = path.join(
    options.artifactDir,
    'adjudication-claims',
    findingHash,
    'service',
  );
  fs.mkdirSync(serviceRoot, { recursive: true });
  const service = new adjudication.BlindedAdjudicationService({
    rootDirectory: serviceRoot,
    authorityProvider: () => AUTHORITY,
    deblindingAuthorizer: () => null,
    now: options.now,
  });
  // A re-adjudication is a new session: the service ledger refuses a second request
  // event under an identity it already holds, so the suffix grows with the events the
  // ledger has already recorded.
  const attemptSequence = (await service.ledger.getVerifiedHead()).sequence;
  const adjudicationId = sanitizeIdentity(
    `adjudication-${findingHash}-${attemptSequence}`,
    `adjudication-${findingHash}-${attemptSequence}`,
  );
  await service.acceptRequest(adjudicationId, request, built.candidates, verifiedReplay);
  const judgeProfile = buildJudgeProfile(options.claim, options.verifier);
  const mirrored = await service.planMirroredAssignments(adjudicationId, [judgeProfile]);
  if (mirrored.length !== 2) {
    throw new Error('The service did not plan the two mirrored assignments');
  }
  const slots = [
    { kind: 'mirrored-forward', assignment: mirrored[0] },
    { kind: 'mirrored-reverse', assignment: mirrored[1] },
  ];
  const required = adjudication.REQUIRED_COUNTERFACTUALS_BY_DECISION_KIND[
    adjudication.AdjudicationDecisionKinds.DEEP_REVIEW
  ];
  for (const kind of required) {
    const token = kind === adjudication.CounterfactualKinds.IDENTITY_LABEL
      || kind === adjudication.CounterfactualKinds.ORDER
      ? undefined
      : `cue-${kind}`;
    const assignment = await service.planCounterfactualAssignment(
      adjudicationId,
      mirrored[0],
      kind,
      judgeProfile,
      token,
    );
    slots.push({ kind, assignment });
  }
  return {
    claim: options.claim,
    service,
    adjudicationId,
    judgeProfile,
    slots,
    judgments: [],
    holdsDigest: built.holdsDigest,
    notHoldsDigest: built.notHoldsDigest,
    judgeAbstained: false,
    error: null,
  };
}

function rowFor(claim, checkStatus, reason, producer, verifier, verifierRelation, evidenceId) {
  return {
    findingId: claim.findingId,
    checkStatus,
    producer: { executor: producer.executor, model: producer.model },
    verifier: { executor: verifier.executor, model: verifier.model },
    verifierRelation,
    adjudicationEvidenceId: evidenceId,
    reason,
  };
}

// A service or dispatch failure is not a second opinion. The row names the producer as
// its own verifier so the workflow runs the same-model referee, rather than claiming a
// cross-executor check that never concluded.
function unavailableRow(claim, producer) {
  return rowFor(
    claim,
    'abstained',
    'adjudication-unavailable',
    producer,
    producer,
    'same-model',
    null,
  );
}

// ───────────────────────────────────────────────────────────────────
// 10. BATCHED ROUND
// ───────────────────────────────────────────────────────────────────

async function runBatch(libraries, options) {
  const { adjudication } = libraries;
  const sessions = [];
  for (const claim of options.claims) {
    try {
      sessions.push(await createClaimSession(libraries, {
        claim,
        artifactDir: options.artifactDir,
        producer: options.producer,
        verifier: options.verifier,
        now: options.now,
      }));
    } catch {
      sessions.push({ claim, service: null, error: 'adjudication-unavailable' });
    }
  }

  let active = sessions.filter((session) => session.service);
  let dispatchCount = 0;

  for (let slotIndex = 0; active.length > 0; slotIndex += 1) {
    if (slotIndex >= active[0].slots.length) break;
    const slotClaims = active.map((session) => ({
      findingId: session.claim.findingId,
      assignment: session.slots[slotIndex].assignment,
    }));
    const slotKind = active[0].slots[slotIndex].kind;
    const prompt = buildJudgePrompt(slotIndex, slotKind, slotClaims);
    let answers;
    try {
      answers = await resolveJudgeAnswers(await options.judge({
        prompt,
        slot: slotIndex,
        slotKind,
        claims: slotClaims,
        verifier: options.verifier,
        artifactDir: options.artifactDir,
        timeoutSeconds: options.timeoutSeconds,
      }));
      dispatchCount += 1;
    } catch {
      active.forEach((session) => {
        session.error = 'adjudication-unavailable';
      });
      break;
    }
    for (const session of active) {
      try {
        const answer = answerFor(answers, session.claim.findingId);
        const submission = judgeSubmission(
          adjudication,
          session,
          slotIndex,
          answer,
          session.slots[slotIndex].assignment,
        );
        const judgment = await session.service.recordJudgment(
          session.adjudicationId,
          session.slots[slotIndex].assignment,
          session.judgeProfile,
          submission,
        );
        session.judgments.push({ slotIndex, judgment, outcome: submission.outcome });
        if (submission.outcome === adjudication.JudgmentOutcomes.ABSTAIN) {
          session.judgeAbstained = true;
        }
      } catch {
        session.error = 'adjudication-unavailable';
      }
    }
    active = active.filter((session) => !session.error);
  }

  const rows = [];
  for (const session of sessions) {
    if (session.error || !session.service) {
      rows.push(unavailableRow(session.claim, options.producer));
      continue;
    }
    try {
      const baseline = session.judgments.find((entry) => entry.slotIndex === 0);
      if (!baseline) throw new Error('The baseline judgment is missing');
      for (let index = 2; index < session.slots.length; index += 1) {
        const intervention = session.judgments.find((entry) => entry.slotIndex === index);
        if (!intervention) throw new Error('A counterfactual judgment is missing');
        const kind = session.slots[index].kind;
        await session.service.recordCounterfactualResult(
          session.adjudicationId,
          `probe-${session.adjudicationId}-${kind}`,
          kind,
          baseline.judgment.judgmentId,
          intervention.judgment.judgmentId,
        );
      }
      const verdict = await session.service.finalize(session.adjudicationId);
      const adapted = adjudication.adaptDeepReviewVerdict(verdict);
      const mapped = mapVerdictToCheckStatus(adjudication, adapted, session);
      rows.push(rowFor(
        session.claim,
        mapped.checkStatus,
        mapped.reason,
        options.producer,
        options.verifier,
        'cross-executor',
        verdict.verdictEvidenceId,
      ));
    } catch {
      rows.push(unavailableRow(session.claim, options.producer));
    }
  }
  return { rows, dispatchCount };
}

// ───────────────────────────────────────────────────────────────────
// 11. PUBLIC ENTRY
// ───────────────────────────────────────────────────────────────────

function chunk(entries, size) {
  const batches = [];
  for (let index = 0; index < entries.length; index += size) {
    batches.push(entries.slice(index, index + size));
  }
  return batches;
}

/**
 * Adjudicate the active P0 and P1 claims through the blinded service.
 *
 * `libraries` and `judge` are injectable so a test can run the real protocol in-process
 * without the CLI bootstrap and without spending a verifier token.
 */
async function adjudicateClaims(options = {}) {
  const claims = normalizeClaims(options.claims ?? []);
  const producer = normalizeIdentity(options.producer, 'producer');
  const verifier = normalizeIdentity(options.verifier, 'verifier');
  const artifactDir = typeof options.artifactDir === 'string' && options.artifactDir !== ''
    ? options.artifactDir
    : path.join(os.tmpdir(), 'adjudicate-claims');
  const now = typeof options.now === 'function' ? options.now : () => new Date();
  const timeoutSeconds = Number.isFinite(options.timeoutSeconds)
    ? options.timeoutSeconds
    : DEFAULT_TIMEOUT_SECONDS;

  if (claims.length === 0) {
    return { findings: [], dispatchCount: 0 };
  }

  if (verifier.executor === producer.executor) {
    return {
      findings: claims.map((claim) => rowFor(
        claim,
        'abstained',
        'same-model-verifier',
        producer,
        verifier,
        'same-model',
        null,
      )),
      dispatchCount: 0,
    };
  }

  const libraries = options.libraries ?? await loadLibraries();
  const judge = typeof options.judge === 'function'
    ? options.judge
    : (context) => dispatchJudgeToVerifier({ ...context, timeoutSeconds });

  const rows = [];
  let dispatchCount = 0;
  for (const batch of chunk(claims, BATCH_SIZE)) {
    const round = await runBatch(libraries, {
      claims: batch,
      producer,
      verifier,
      artifactDir,
      judge,
      now,
      timeoutSeconds,
    });
    rows.push(...round.rows);
    dispatchCount += round.dispatchCount;
  }
  return { findings: rows, dispatchCount };
}

// ───────────────────────────────────────────────────────────────────
// 12. CLI
// ───────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const knownFlags = [
    'claims',
    'artifactDir',
    'producerExecutor',
    'producerModel',
    'verifierExecutor',
    'verifierModel',
    'timeoutSeconds',
  ];
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith('--')) {
      throw new Error(`Unexpected positional argument: ${token}`);
    }
    const key = token.slice(2).replace(/-([a-z])/g, (_, character) => character.toUpperCase());
    if (!knownFlags.includes(key)) {
      throw new Error(`Unknown option: ${token}`);
    }
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`Option ${token} needs a value`);
    }
    args[key] = value;
    index += 1;
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const claimsPath = args.claims;
  if (!claimsPath) {
    throw new Error('--claims is required');
  }
  const raw = JSON.parse(fs.readFileSync(claimsPath, 'utf8'));
  const claims = Array.isArray(raw) ? raw : raw.claims;
  if (!Array.isArray(claims)) {
    throw new Error('The claims file must hold an array or an object with a claims array');
  }
  const result = await adjudicateClaims({
    claims,
    artifactDir: args.artifactDir,
    producer: {
      executor: args.producerExecutor ?? 'native',
      model: args.producerModel ?? null,
    },
    verifier: {
      executor: args.verifierExecutor ?? 'native',
      model: args.verifierModel ?? null,
    },
    timeoutSeconds: args.timeoutSeconds === undefined
      ? DEFAULT_TIMEOUT_SECONDS
      : Number(args.timeoutSeconds),
  });
  for (const finding of result.findings) {
    process.stdout.write(`${JSON.stringify(finding)}\n`);
  }
}

if (require.main === module && isTsxLoaded) {
  main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  });
}

// ───────────────────────────────────────────────────────────────────
// 13. EXPORTS
// ───────────────────────────────────────────────────────────────────

module.exports = {
  adjudicateClaims,
};
