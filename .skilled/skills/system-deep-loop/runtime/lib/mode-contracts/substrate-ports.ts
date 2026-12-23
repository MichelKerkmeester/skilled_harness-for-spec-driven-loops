// ───────────────────────────────────────────────────────────────────
// MODULE: Mode Contract Substrate Ports
// ───────────────────────────────────────────────────────────────────

import type {
  AppendOnlyLedger,
  TransitionAuthorizationGateway,
} from '../authorized-ledger/index.js';
import type { BlindedAdjudicationService } from '../blinded-adjudication/index.js';
import type { HierarchicalBudgetAuthority } from '../hierarchical-budgets/index.js';
import type {
  BudgetEnvelope,
  BudgetVector,
} from '../hierarchical-budgets/budget-types.js';
import type { ContinuityIdentityService } from '../deep-loop/continuity-identity/index.js';
import type {
  EventProducer,
  EventTypeRegistry,
} from '../event-envelope/index.js';
import type { FencedLeaseCoordinator } from '../locks-and-fencing/index.js';
import type {
  AuthorizedEvidenceWriter,
  BoundaryReceiptIssuer,
  EffectRecoveryGateway,
} from '../receipts-and-effect-recovery/index.js';
import type { SealedArtifactStore } from '../sealed-reference-artifacts/index.js';

// ───────────────────────────────────────────────────────────────────
// 1. PORT TYPES
// ───────────────────────────────────────────────────────────────────

/**
 * A service handle supplied by the host runtime.
 * Opaque on purpose: no mode reads through these ports, and restating their
 * operations here would describe modules this tree does not ship.
 */
export type HostServicePort = object;

/** Existing runtime services consumed by every mode implementation. */
export interface ModeSubstratePorts {
  readonly eventEnvelope: {
    readonly registry: EventTypeRegistry;
    readonly producer: EventProducer;
  };
  readonly authorizedLedger: {
    readonly ledger: AppendOnlyLedger;
    readonly authorizationGateway: TransitionAuthorizationGateway;
  };
  readonly replayFingerprint: {
    readonly derive: typeof import('../replay-fingerprint/index.js').deriveReplayFingerprint;
    readonly verify: typeof import('../replay-fingerprint/index.js').verifyReplayFingerprint;
  };
  readonly receiptsAndEffectRecovery: {
    readonly evidenceWriter: AuthorizedEvidenceWriter;
    readonly receiptIssuer: BoundaryReceiptIssuer;
    readonly effectRecovery: EffectRecoveryGateway;
  };
  readonly sealedReferenceArtifacts: SealedArtifactStore;
  readonly blindedAdjudication: BlindedAdjudicationService;
  readonly hierarchicalBudgets: {
    readonly authority: HierarchicalBudgetAuthority;
    readonly envelope: BudgetEnvelope;
    readonly remaining: BudgetVector;
  };
  readonly streamFoldGauges: HostServicePort;
  readonly locksAndFencing: FencedLeaseCoordinator;
  readonly continuityIdentity: ContinuityIdentityService;
  readonly dispatchReceipts: HostServicePort;
  readonly resultEnvelopes: HostServicePort;
  readonly branchLeasesAndWaves: HostServicePort;
  readonly conditionalFanIn: HostServicePort;
  readonly partialFailurePolicy: HostServicePort;
  readonly provenanceReduction: HostServicePort;
  readonly pathCoverageTermination: HostServicePort;
  readonly cycleDetection: HostServicePort;
  readonly stoppingClocks: HostServicePort;
  readonly valueOfComputation: HostServicePort;
  readonly healthDegeneration: HostServicePort;
}

// ───────────────────────────────────────────────────────────────────
// 2. CLOSED PORT SET
// ───────────────────────────────────────────────────────────────────

export const ModeSubstratePortSet = Object.freeze({
  eventEnvelope: true,
  authorizedLedger: true,
  replayFingerprint: true,
  receiptsAndEffectRecovery: true,
  sealedReferenceArtifacts: true,
  blindedAdjudication: true,
  hierarchicalBudgets: true,
  streamFoldGauges: true,
  locksAndFencing: true,
  continuityIdentity: true,
  dispatchReceipts: true,
  resultEnvelopes: true,
  branchLeasesAndWaves: true,
  conditionalFanIn: true,
  partialFailurePolicy: true,
  provenanceReduction: true,
  pathCoverageTermination: true,
  cycleDetection: true,
  stoppingClocks: true,
  valueOfComputation: true,
  healthDegeneration: true,
} as const satisfies Readonly<Record<keyof ModeSubstratePorts, true>>);

export type ModeSubstratePortName = keyof typeof ModeSubstratePortSet;

/** Exact port inventory used by conformance checks. */
export const REQUIRED_MODE_SUBSTRATE_PORTS = Object.freeze(
  Object.keys(ModeSubstratePortSet) as ModeSubstratePortName[],
);
