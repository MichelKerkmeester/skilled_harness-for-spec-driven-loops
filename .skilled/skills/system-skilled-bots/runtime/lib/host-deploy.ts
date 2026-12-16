// ───────────────────────────────────────────────────────────────────
// MODULE: Host Deploy Routine
// ───────────────────────────────────────────────────────────────────
//
// An unattended run trusts only the definition, config, skill bodies and
// skill references an operator approved, so a pull leaves every bot it
// touched refused until it is installed again. This module lists the bots
// whose approval or skill pins no longer match the checkout and reinstalls
// exactly those, through the same transaction install and enable use.

import { readdirSync, readFileSync } from 'node:fs';

import { checkApproval, digestOf } from './approval.js';
import { definitionPath, parseDefinition } from './definition.js';
import { INSTALL_STEP_FAILED, installSchedule, readInstallRecord, runChecker } from './installer.js';
import { loadSkills } from './skills.js';
import { identityStatePaths, isSafeSegment } from './state-root.js';

import type { InstallerSeams } from './installer.js';
import type { Result } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────────

/** The state a deploy listing or reinstall reads against. */
export interface DriftInput {
  checkoutRoot: string;
  skilledTree: string;
  stateRoot: string;
  identity: string;
}

/** One installed bot whose approved bytes or skill pins no longer match the checkout. */
export interface DriftedBot {
  botId: string;
  reason: string;
  detail: string | null;
}

/** The input redeploy runs with: the listing state plus the installer's environment and seams. */
export interface RedeployInput extends DriftInput {
  env?: NodeJS.ProcessEnv;
  seams?: Partial<InstallerSeams>;
  dryRun?: boolean;
}

/** Why one reinstall was refused. */
export interface RedeployRefusal {
  reason: string;
  detail: string | null;
}

/** One line of a redeploy run: the drift it found and whether the reinstall succeeded. */
export interface RedeployRow extends DriftedBot {
  ok: boolean;
  refusal: RedeployRefusal | null;
  /** What a failed transaction left behind, when it stopped after booting out the previous job. */
  leftState?: string;
  /** The install command an operator runs to restore a half-installed bot. */
  restoreCommand?: string;
}

/** What one redeploy run reports. */
export interface RedeployReport {
  dryRun: boolean;
  bots: RedeployRow[];
}

// ───────────────────────────────────────────────────────────────────
// 2. DRIFT LISTING
// ───────────────────────────────────────────────────────────────────

/**
 * List every installed bot of one identity whose definition approval or
 * skill pins no longer match the checkout. Reads only; writes nothing.
 */
export function listDriftedBots(input: DriftInput): DriftedBot[] {
  const installs = identityStatePaths(input.stateRoot, input.identity).installs;
  let names: string[];
  try {
    names = readdirSync(installs).filter((name) => name.endsWith('.json')).sort();
  } catch {
    return [];
  }
  const drifted: DriftedBot[] = [];
  for (const name of names) {
    const key = name.slice(0, -'.json'.length);
    if (!isSafeSegment(key)) continue;
    const record = readInstallRecord(input.stateRoot, input.identity, key);
    if (record === null || record.agent !== 'bot') continue;
    const botId = typeof record.botId === 'string' && isSafeSegment(record.botId) ? record.botId : key;
    const path = definitionPath(input.checkoutRoot, botId);
    let bytes: Buffer;
    try {
      bytes = readFileSync(path);
    } catch {
      drifted.push({ botId, reason: 'definition-missing', detail: path });
      continue;
    }
    const parsed = parseDefinition(bytes.toString('utf8'));
    const approval = checkApproval({
      stateRoot: input.stateRoot,
      identity: input.identity,
      checkoutRoot: input.checkoutRoot,
      skilledTree: input.skilledTree,
      botId,
      definitionDigest: digestOf(bytes),
      listedReferences: parsed.ok ? parsed.value.skillReferences : null,
    });
    if (approval !== null) {
      drifted.push({ botId, reason: approval.cause, detail: approval.detail });
      continue;
    }
    if (!parsed.ok) {
      drifted.push({ botId, reason: 'definition-malformed', detail: parsed.reason });
      continue;
    }
    if (parsed.value.skills.length === 0) continue;
    const skills = loadSkills({
      skilledTree: input.skilledTree,
      names: parsed.value.skills,
      pins: { source: 'install', digests: record.skillDigests ?? {} },
    });
    if (!skills.ok) drifted.push({ botId, reason: skills.reason, detail: skills.detail ?? null });
  }
  return drifted;
}

// ───────────────────────────────────────────────────────────────────
// 3. REINSTALL
// ───────────────────────────────────────────────────────────────────

/** What a failed transaction left behind when it stopped after booting out the old job. */
function leftStateOf(result: Result<unknown>): string | null {
  if (result.ok || result.reason !== INSTALL_STEP_FAILED) return null;
  const detail = result.detail ?? '';
  if (detail.includes('the old job is booted out') || detail.includes('the job file is in place')) {
    return 'old job stopped, new job not loaded';
  }
  return null;
}

/**
 * Reinstall every drifted bot, re-approving its definition and re-pinning its
 * skills, unless `dryRun`. A refused reinstall is reported and the remaining
 * bots still reinstall.
 */
export function redeploy(input: RedeployInput): Result<RedeployReport> {
  const drifted = listDriftedBots(input);
  if (input.dryRun === true) {
    return { ok: true, value: { dryRun: true, bots: drifted.map((bot) => ({ ...bot, ok: true, refusal: null })) } };
  }
  const bots: RedeployRow[] = [];
  for (const bot of drifted) {
    const previous = readInstallRecord(input.stateRoot, input.identity, bot.botId);
    const baseChecker = input.seams?.checker ?? runChecker;
    const seams: Partial<InstallerSeams> = {
      ...(input.seams ?? {}),
      checker: (checkoutRoot, env) => baseChecker(checkoutRoot, env, bot.botId),
    };
    let result: Result<unknown>;
    try {
      result = installSchedule({
        checkoutRoot: input.checkoutRoot,
        skilledTree: input.skilledTree,
        botId: bot.botId,
        ...(previous?.fullAccess === true ? { fullAccess: true } : {}),
        ...(previous?.metered === true ? { metered: true } : {}),
        ...(input.env === undefined ? {} : { env: input.env }),
        seams,
      });
    } catch (error: unknown) {
      result = { ok: false, reason: 'install-error', detail: error instanceof Error ? error.message : String(error) };
    }
    if (result.ok) {
      bots.push({ ...bot, ok: true, refusal: null });
    } else {
      const leftState = previous !== null && previous.labels.length > 0 ? leftStateOf(result) : null;
      bots.push({
        ...bot,
        ok: false,
        refusal: { reason: result.reason, detail: result.detail ?? null },
        ...(leftState === null ? {} : { leftState, restoreCommand: `bots schedule install ${bot.botId}` }),
      });
    }
  }
  return { ok: true, value: { dryRun: false, bots } };
}
