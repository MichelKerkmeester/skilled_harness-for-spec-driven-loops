// ───────────────────────────────────────────────────────────────────
// MODULE: Run Cost Budget
// ───────────────────────────────────────────────────────────────────

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import {
  AppendOnlyLedger,
  TransitionAuthorizationGateway,
  TransitionPolicyRegistry,
} from '../authorized-ledger/index.js';
import { canonicalBytes, sha256Bytes } from '../event-envelope/index.js';
import {
  BudgetReasonCodes,
  HierarchicalBudgetAuthority,
  availableBudgetVector,
  budgetEvidenceDigest,
  budgetVector,
  costBudget,
  createBudgetEventRegistry,
  iterationBudget,
  tokenBudget,
  wallTimeBudget,
} from '../hierarchical-budgets/index.js';

import type {
  AuthoritySnapshot,
  PolicyEvaluationInput,
  PolicyEvaluationResult,
} from '../authorized-ledger/index.js';
import type {
  BudgetDecision,
  BudgetEvidenceInput,
  BudgetMutationResult,
  BudgetProjection,
  BudgetReasonCode,
  BudgetReservationProjection,
  BudgetScopeProjection,
  BudgetVector,
  NormalizedBudgetReceipt,
  ReserveBudgetInput,
  SettleBudgetInput,
} from '../hierarchical-budgets/index.js';

// ───────────────────────────────────────────────────────────────────
// 2. TYPE DEFINITIONS
// ───────────────────────────────────────────────────────────────────

/** Why one iteration was or was not allowed to dispatch. */
export type RunBudgetAdmissionReason = 'granted' | 'maxCostReached' | 'costUnknown' | 'denied';

/** Outcome of one iteration admission against the run's cost cap. */
export interface RunCostBudgetAdmission {
  readonly allowed: boolean;
  readonly reason: RunBudgetAdmissionReason;
  readonly costUnknown: boolean;
  readonly requestId: string;
  readonly reservationId: string;
  readonly remainingCostUsd: number;
  readonly budgetReason: string;
  readonly isIdempotent: boolean;
}

/** Outcome of settling one iteration's provider cost against its reservation. */
export interface RunCostBudgetSettlement {
  readonly status: 'settled' | 'unknown_usage' | 'anomaly' | 'rejected';
  readonly budgetReason: string;
  readonly costUsd: number | null;
  readonly remainingCostUsd: number;
}

/** Handle over one run's cost ledger. */
export interface RunCostBudget {
  readonly artifactDir: string;
  readonly maxCostUsd: number;
  readonly generation: number;
  admitIteration: (iteration: number) => Promise<RunCostBudgetAdmission>;
  settleIteration: (iteration: number, costUsd: number | null) => Promise<RunCostBudgetSettlement>;
}

// ───────────────────────────────────────────────────────────────────
// 3. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const SCOPE_ID = 'run-cost-budget';
const POLICY_ID = 'run-cost-budget-policy';
const POLICY_VERSION = 1;
const POLICY_VERSION_LABEL = `${POLICY_ID}@${POLICY_VERSION}`;
const DOMAIN_LEDGER_ID = 'run-cost-budget';
const AUDIT_LEDGER_ID = 'run-cost-budget-authorization';
const ACTOR_ID = 'run-cost-budget';
const WRITE_CAPABILITY = 'budget-write';

// A run's ledger holds exactly one program root, so its generation never
// changes. A restarted run opens a fresh artifact directory instead.
const RUN_GENERATION = 1;
const AUTHORITY_EPOCH = 1;

const COST_SCALE = 6;
const COST_CURRENCY = 'USD';
const REPLAY_FINGERPRINT = sha256Bytes(canonicalBytes({ replay: 'run-cost-budget' }));
const PRICING_DIGEST = sha256Bytes(canonicalBytes({ pricing: 'provider-reported-usd' }));

// Only the cost dimension binds. Tokens, iterations and wall time are bounded
// by the run's own config, so their ledger limits stay above any real run.
const NON_BINDING_TOKENS = 1_000_000_000_000;
const NON_BINDING_ITERATIONS = 1_000_000;
const WALL_TIME_LIMIT_MS = 30 * 24 * 60 * 60 * 1000;
const LEASE_DURATION_MS = 24 * 60 * 60 * 1000;

const AUTHORITY: AuthoritySnapshot = Object.freeze({ state: 'shadowing', epoch: AUTHORITY_EPOCH });
const RESERVATION_ID_PATTERN = /^admit-g\d+-i(\d+)$/;
const LOG_COST_FIELD = 'total_cost_usd';

// ───────────────────────────────────────────────────────────────────
// 4. HELPERS
// ───────────────────────────────────────────────────────────────────

function isJsonRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function scopesOf(state: Readonly<BudgetProjection>): Readonly<Record<string, BudgetScopeProjection>> {
  return state.scopes as unknown as Readonly<Record<string, BudgetScopeProjection>>;
}

function reservationsOf(
  state: Readonly<BudgetProjection>,
): Readonly<Record<string, BudgetReservationProjection>> {
  return state.reservations as unknown as Readonly<Record<string, BudgetReservationProjection>>;
}

function outcomesOf(state: Readonly<BudgetProjection>): Readonly<Record<string, BudgetDecision>> {
  return state.outcomes as unknown as Readonly<Record<string, BudgetDecision>>;
}

function requireRoot(state: Readonly<BudgetProjection>): BudgetScopeProjection {
  const root = scopesOf(state)[SCOPE_ID];
  if (!root) throw new Error(`The run cost budget root ${SCOPE_ID} is missing from the ledger`);
  return root;
}

function rootLimits(scope: Readonly<BudgetScopeProjection>): BudgetVector {
  return scope.envelope.limits as unknown as BudgetVector;
}

function remainingCostMinorUnits(scope: Readonly<BudgetScopeProjection>): number {
  return availableBudgetVector(scope).cost.minorUnits;
}

function costToMinorUnits(costUsd: number): number {
  if (!Number.isFinite(costUsd) || costUsd < 0) {
    throw new RangeError(`costUsd must be a finite non-negative number, received ${costUsd}`);
  }
  const minorUnits = Math.round(costUsd * 10 ** COST_SCALE);
  if (!Number.isSafeInteger(minorUnits)) {
    throw new RangeError(`costUsd ${costUsd} exceeds the ledger's fixed-precision range`);
  }
  return minorUnits;
}

function minorUnitsToUsd(minorUnits: number): number {
  return minorUnits / 10 ** COST_SCALE;
}

function requireArtifactDir(artifactDir: string): string {
  if (typeof artifactDir !== 'string' || artifactDir.trim() === '') {
    throw new TypeError('artifactDir must be a non-empty path string');
  }
  return artifactDir;
}

function requireIteration(iteration: number): number {
  if (!Number.isSafeInteger(iteration) || iteration <= 0) {
    throw new RangeError('iteration must be a positive safe integer');
  }
  return iteration;
}

function reservationIdFor(iteration: number): string {
  return `admit-g${RUN_GENERATION}-i${iteration}`;
}

function dispatchIdFor(iteration: number): string {
  return `dispatch-g${RUN_GENERATION}-i${iteration}`;
}

function reservationIteration(reservationId: string): number | null {
  const match = RESERVATION_ID_PATTERN.exec(reservationId);
  if (!match) return null;
  const iteration = Number(match[1]);
  return Number.isSafeInteger(iteration) && iteration > 0 ? iteration : null;
}

function evidenceFor(requestId: string): BudgetEvidenceInput {
  return {
    requestId,
    mode: 'research',
    actorId: ACTOR_ID,
    capabilityId: WRITE_CAPABILITY,
    authorityEpoch: AUTHORITY_EPOCH,
    evidenceDigest: budgetEvidenceDigest({ requestId, actor: ACTOR_ID }),
    replayFingerprint: REPLAY_FINGERPRINT,
    correlationId: `correlation-${requestId}`,
    causationId: null,
  };
}

function evaluateBudgetPolicy(
  input: Readonly<PolicyEvaluationInput>,
): PolicyEvaluationResult {
  return input.capabilityId === WRITE_CAPABILITY
    ? { verdict: 'allow', reasonCode: 'allowed', matchedRuleIds: [WRITE_CAPABILITY] }
    : { verdict: 'deny', reasonCode: 'policy_denied', matchedRuleIds: [WRITE_CAPABILITY] };
}

/**
 * One attempt's provider cost from its captured stdout. Opencode logs report a
 * per-step cost that is summed; a Claude stream reports a cumulative session
 * total in its last result event, which already covers its own session.
 *
 * @param stdout - One attempt's captured stdout.
 * @returns USD total, or null when the log carries no cost record.
 */
function providerCostFromLog(stdout: string): number | null {
  let total = 0;
  let seen = false;
  let lastResultCost: number | null = null;
  for (const line of stdout.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      continue;
    }
    if (!isJsonRecord(parsed)) continue;
    const reported = parsed[LOG_COST_FIELD];
    if (parsed.type === 'result' && typeof reported === 'number' && Number.isFinite(reported)) {
      lastResultCost = reported;
      continue;
    }
    if (parsed.type !== 'step_finish' || !isJsonRecord(parsed.part)) continue;
    const stepCost = parsed.part.cost;
    if (typeof stepCost === 'number' && Number.isFinite(stepCost)) {
      total += stepCost;
      seen = true;
    }
  }
  return seen ? total : lastResultCost;
}

/**
 * USD cost of one iteration across its live and rotated logs. A non-empty log
 * that reports no cost makes the whole iteration unknown, because that
 * attempt's spend cannot be told from zero.
 *
 * @param artifactDir - The run's artifact directory.
 * @param iteration - Iteration number.
 * @returns USD total, or null when no log reports a cost.
 */
export function readIterationProviderCostUsd(
  artifactDir: string,
  iteration: number,
): number | null {
  const logDir = join(requireArtifactDir(artifactDir), 'iterations');
  const stem = `iteration-${String(requireIteration(iteration)).padStart(3, '0')}`;
  const logName = new RegExp(`^${stem}(\\.\\d+)?\\.out$`);
  let names: string[];
  try {
    names = readdirSync(logDir);
  } catch {
    return null;
  }
  let total = 0;
  let counted = 0;
  for (const name of names.filter((entry) => logName.test(entry)).sort()) {
    let text: string;
    try {
      text = readFileSync(join(logDir, name), 'utf8');
    } catch {
      return null;
    }
    if (text.trim() === '') continue;
    const cost = providerCostFromLog(text);
    if (cost === null) return null;
    total += cost;
    counted += 1;
  }
  return counted > 0 ? minorUnitsToUsd(costToMinorUnits(total)) : null;
}

function createBudgetRuntime(artifactDir: string): HierarchicalBudgetAuthority {
  const rootDirectory = join(requireArtifactDir(artifactDir), 'cost-budget-ledger');
  mkdirSync(rootDirectory, { recursive: true });
  const eventRegistry = createBudgetEventRegistry();
  const policies = new TransitionPolicyRegistry([{
    policyId: POLICY_ID,
    policyVersion: POLICY_VERSION,
    evaluatorVersion: '1',
    ruleIds: [WRITE_CAPABILITY],
    evaluate: evaluateBudgetPolicy,
  }]);
  const authorityProvider = (): AuthoritySnapshot => AUTHORITY;
  const now = (): Date => new Date();
  const ledger = new AppendOnlyLedger({
    rootDirectory,
    ledgerId: DOMAIN_LEDGER_ID,
    auditLedgerId: AUDIT_LEDGER_ID,
    authorityProvider,
    now,
    // A budget handle is its run's only writer for the handle's lifetime, so the
    // ledger may answer repeated verified reads from its own memo instead of
    // re-taking the writer lock and re-verifying every frame each time: one
    // admission reads the projection and the gateway reads the verified head on
    // the same append, and both would otherwise rescan the same frames. Every
    // append through this handle clears the memo, so a read never sees a stale
    // head.
    singleWriterReadCache: true,
  }, eventRegistry);
  const gateway = new TransitionAuthorizationGateway({
    rootDirectory,
    auditLedgerId: AUDIT_LEDGER_ID,
    authorityProvider,
    now,
    identityResolver: ({ evaluationInput }) => ({
      actorId: evaluationInput.actorId,
      capabilityId: evaluationInput.capabilityId,
      evidenceDigest: evaluationInput.evidenceDigest,
    }),
  }, ledger, policies);
  const policy = policies.resolve(POLICY_ID, POLICY_VERSION);
  return new HierarchicalBudgetAuthority({
    ledger,
    gateway,
    eventRegistry,
    policy: {
      policyId: policy.policyId,
      policyVersion: policy.policyVersion,
      policyDigest: policy.digest,
    },
    now,
    // performance.now() restarts in every CLI process, and the deadline is
    // written into the ledger by an earlier process. Wall-clock milliseconds
    // stay comparable across those process boundaries.
    monotonicNow: () => Date.now(),
  });
}

function limitsFor(capMinorUnits: number, createdAtMs: number): BudgetVector {
  return budgetVector({
    tokens: tokenBudget(NON_BINDING_TOKENS),
    cost: costBudget(capMinorUnits, COST_CURRENCY, COST_SCALE, PRICING_DIGEST),
    iterations: iterationBudget(NON_BINDING_ITERATIONS),
    wallTime: wallTimeBudget(WALL_TIME_LIMIT_MS, createdAtMs + WALL_TIME_LIMIT_MS),
  });
}

function estimateFor(limits: BudgetVector, remainingMinorUnits: number): BudgetVector {
  return budgetVector({
    tokens: tokenBudget(0),
    cost: costBudget(
      remainingMinorUnits,
      limits.cost.currency,
      limits.cost.scale,
      limits.cost.pricingDigest,
    ),
    iterations: iterationBudget(1),
    wallTime: wallTimeBudget(0, limits.wallTime.deadlineMonotonicMs),
  });
}

function usageFor(limits: BudgetVector, committedMinorUnits: number): BudgetVector {
  return budgetVector({
    tokens: tokenBudget(0),
    cost: costBudget(
      committedMinorUnits,
      limits.cost.currency,
      limits.cost.scale,
      limits.cost.pricingDigest,
    ),
    iterations: iterationBudget(1),
    wallTime: wallTimeBudget(0, limits.wallTime.deadlineMonotonicMs),
  });
}

function admissionInput(iteration: number, estimate: BudgetVector): ReserveBudgetInput {
  const requestId = reservationIdFor(iteration);
  return {
    ...evidenceFor(requestId),
    scopeId: SCOPE_ID,
    reservationId: requestId,
    dispatchId: dispatchIdFor(iteration),
    estimate,
    leaseDurationMs: LEASE_DURATION_MS,
  };
}

function settlementInput(
  iteration: number,
  receipt: NormalizedBudgetReceipt | null,
): SettleBudgetInput {
  return {
    ...evidenceFor(`settle-g${RUN_GENERATION}-i${iteration}`),
    reservationId: reservationIdFor(iteration),
    receipt,
  };
}

function reservationEstimateMinorUnits(
  reservation: Readonly<BudgetReservationProjection>,
): number {
  return (reservation.estimate as unknown as BudgetVector).cost.minorUnits;
}

function settlementStatus(result: BudgetMutationResult): RunCostBudgetSettlement['status'] {
  if (result.decision.status === 'denied') return 'rejected';
  if (result.decision.status === 'settled') return 'settled';
  return result.decision.reasonCode === BudgetReasonCodes.UNKNOWN_USAGE ? 'unknown_usage' : 'anomaly';
}

function syntheticDenial(iteration: number, reasonCode: BudgetReasonCode): BudgetMutationResult {
  const requestId = reservationIdFor(iteration);
  return {
    decision: {
      operation: 'admit',
      requestId,
      scopeId: SCOPE_ID,
      status: 'denied',
      reasonCode,
      dispatchAllowed: false,
      reservationId: requestId,
      dispatchId: dispatchIdFor(iteration),
      incomplete: false,
      converged: false,
      authority: 'shadow',
    },
    receipt: null,
    isIdempotent: false,
  };
}

function mapAdmission(
  result: BudgetMutationResult,
  spendableMinorUnits: number,
  blockedReason: string | null,
): RunCostBudgetAdmission {
  const decision = result.decision;
  const granted = decision.status === 'granted';
  const costUnknown = blockedReason === BudgetReasonCodes.UNKNOWN_USAGE;
  const reason: RunBudgetAdmissionReason = granted
    ? 'granted'
    : (costUnknown
      ? 'costUnknown'
      : (decision.reasonCode === BudgetReasonCodes.BUDGET_EXHAUSTED ? 'maxCostReached' : 'denied'));
  return {
    allowed: granted,
    reason,
    costUnknown: !granted && costUnknown,
    requestId: decision.requestId,
    reservationId: decision.reservationId ?? decision.requestId,
    // An admitted iteration holds the whole remainder as its ceiling until it
    // settles, so this is what the iteration may still spend, never the
    // remainder left over after its own hold.
    remainingCostUsd: minorUnitsToUsd(spendableMinorUnits),
    budgetReason: decision.reasonCode,
    isIdempotent: result.isIdempotent,
  };
}

// ───────────────────────────────────────────────────────────────────
// 5. RUN OPERATIONS
// ───────────────────────────────────────────────────────────────────

/** One run's ledger handle together with the root limits its budget was opened with. */
interface RunBudgetRuntime {
  readonly artifactDir: string;
  readonly authority: HierarchicalBudgetAuthority;
  readonly limits: BudgetVector;
}

async function settleAgainstState(
  runtime: RunBudgetRuntime,
  state: Readonly<BudgetProjection>,
  iteration: number,
  costUsd: number | null,
): Promise<RunCostBudgetSettlement> {
  const root = requireRoot(state);
  const remainingBeforeMinorUnits = remainingCostMinorUnits(root);
  const reservation = reservationsOf(state)[reservationIdFor(iteration)];

  // A provider that reports 0 either spent nothing or reported nothing; the two
  // cannot be told apart, so 0 settles as unknown rather than as free spend.
  const reportedMinorUnits = costUsd === null ? null : costToMinorUnits(costUsd);
  const committedMinorUnits = reportedMinorUnits === 0 ? null : reportedMinorUnits;
  const receipt: NormalizedBudgetReceipt | null = committedMinorUnits === null
    ? null
    : {
      receiptId: `receipt-g${RUN_GENERATION}-i${iteration}`,
      dispatchId: reservation?.dispatchId ?? dispatchIdFor(iteration),
      replayFingerprint: REPLAY_FINGERPRINT,
      pricingDigest: PRICING_DIGEST,
      terminalStatus: 'succeeded',
      usage: usageFor(runtime.limits, committedMinorUnits),
    };
  const result = await runtime.authority.settle(settlementInput(iteration, receipt));
  const status = settlementStatus(result);

  // A settle turns the reservation's disposal into released and committed
  // spend, so the live remainder is the pre-settle remainder plus what the
  // settle released. Every other outcome leaves the balances untouched. Reading
  // the projection again would rebuild every event for a number the disposal
  // already determines.
  const releasedMinorUnits = status === 'settled'
    && reservation !== undefined
    && committedMinorUnits !== null
    ? reservationEstimateMinorUnits(reservation) - committedMinorUnits
    : 0;
  return {
    status,
    budgetReason: result.decision.reasonCode,
    costUsd: committedMinorUnits === null ? null : minorUnitsToUsd(committedMinorUnits),
    remainingCostUsd: minorUnitsToUsd(
      Math.max(0, remainingBeforeMinorUnits + releasedMinorUnits),
    ),
  };
}

/**
 * Settle every reservation an earlier iteration left open, from the cost its
 * own logs report.
 *
 * @param runtime - The run's ledger handle and limits.
 * @param iteration - The iteration about to be admitted.
 * @returns The projection state after any stale reservations settled.
 */
async function settleEarlierReservations(
  runtime: RunBudgetRuntime,
  iteration: number,
): Promise<Readonly<BudgetProjection>> {
  const { state } = await runtime.authority.readProjection();
  const stale = Object.entries(reservationsOf(state))
    .map(([reservationId, reservation]) => ({ reservation, at: reservationIteration(reservationId) }))
    .filter((entry): entry is { reservation: BudgetReservationProjection; at: number } => (
      entry.at !== null
      && entry.at < iteration
      && (entry.reservation.status === 'reserved'
        || entry.reservation.status === 'partially-released')
    ))
    .sort((left, right) => left.at - right.at);
  if (stale.length === 0) return state;
  for (const { at } of stale) {
    const loggedCost = readIterationProviderCostUsd(runtime.artifactDir, at);
    await settleAgainstState(runtime, state, at, loggedCost);
  }
  // The stale settlements moved spend out of reservations, so the caller's next
  // decision needs the projection those settles produced.
  return (await runtime.authority.readProjection()).state;
}

async function admitRunIteration(
  runtime: RunBudgetRuntime,
  iteration: number,
): Promise<RunCostBudgetAdmission> {
  requireIteration(iteration);
  const state = await settleEarlierReservations(runtime, iteration);
  const root = requireRoot(state);
  const remainingMinorUnits = remainingCostMinorUnits(root);
  const requestId = reservationIdFor(iteration);
  const openReservation = reservationsOf(state)[requestId];

  // An existing outcome must be replayed through admit even when the open
  // reservation leaves no remaining cost, or a resumed iteration would read
  // its own hold as an exhausted cap.
  if (outcomesOf(state)[requestId]) {
    const replay = await runtime.authority.admit(
      admissionInput(iteration, estimateFor(runtime.limits, remainingMinorUnits)),
    );
    const ceiling = openReservation === undefined
      ? remainingMinorUnits
      : reservationEstimateMinorUnits(openReservation);
    return mapAdmission(replay, ceiling, root.blockedReason);
  }
  if (root.blockedReason === BudgetReasonCodes.UNKNOWN_USAGE) {
    return mapAdmission(
      syntheticDenial(iteration, BudgetReasonCodes.UNKNOWN_USAGE),
      remainingMinorUnits,
      root.blockedReason,
    );
  }
  if (remainingMinorUnits === 0) {
    return mapAdmission(
      syntheticDenial(iteration, BudgetReasonCodes.BUDGET_EXHAUSTED),
      remainingMinorUnits,
      root.blockedReason,
    );
  }

  const result = await runtime.authority.admit(
    admissionInput(iteration, estimateFor(runtime.limits, remainingMinorUnits)),
  );
  return mapAdmission(result, remainingMinorUnits, root.blockedReason);
}

// ───────────────────────────────────────────────────────────────────
// 6. PUBLIC API
// ───────────────────────────────────────────────────────────────────

/**
 * Open one run's cost budget, creating its ledger root on the first call.
 *
 * @param artifactDir - The run's artifact directory; the ledger lives below it.
 * @param maxCostUsd - The run's cost cap in USD.
 * @returns A handle that admits and settles iteration costs.
 */
export async function openRunBudget(
  artifactDir: string,
  maxCostUsd: number,
): Promise<RunCostBudget> {
  requireArtifactDir(artifactDir);
  const capMinorUnits = costToMinorUnits(maxCostUsd);
  const authority = createBudgetRuntime(artifactDir);
  const projection = await authority.readProjection();
  const root = scopesOf(projection.state)[SCOPE_ID];
  let limits: BudgetVector;

  if (!root) {
    const createdAtMs = Date.now();
    limits = limitsFor(capMinorUnits, createdAtMs);
    const created = await authority.createRoot({
      ...evidenceFor(`create-root-g${RUN_GENERATION}`),
      envelope: {
        budgetId: `run-cost-budget-g${RUN_GENERATION}`,
        scope: { kind: 'program', scopeId: SCOPE_ID, parentScopeId: null },
        parentBudgetId: null,
        policyVersion: POLICY_VERSION_LABEL,
        replayFingerprint: REPLAY_FINGERPRINT,
        createdAtMonotonicMs: createdAtMs,
        limits,
      },
    });
    if (created.decision.status !== 'created' && !created.isIdempotent) {
      throw new Error(
        `Could not open the run cost budget: ${created.decision.reasonCode}. `
        + 'Check the artifact directory and retry.',
      );
    }
  } else {
    limits = rootLimits(root);
    if (limits.cost.minorUnits !== capMinorUnits) {
      throw new Error(
        `The run cost budget was opened with maxCostUsd ${minorUnitsToUsd(limits.cost.minorUnits).toFixed(6)} `
        + `but this call passes ${maxCostUsd}. The ledger holds the first cap, so restart the run `
        + 'with a fresh artifact directory to change it.',
      );
    }
  }

  const runtime: RunBudgetRuntime = { artifactDir, authority, limits };
  return Object.freeze({
    artifactDir,
    maxCostUsd,
    generation: RUN_GENERATION,
    admitIteration: (iteration: number) => admitRunIteration(runtime, iteration),
    settleIteration: async (iteration: number, costUsd: number | null) => {
      requireIteration(iteration);
      const { state } = await authority.readProjection();
      return settleAgainstState(runtime, state, iteration, costUsd);
    },
  });
}
