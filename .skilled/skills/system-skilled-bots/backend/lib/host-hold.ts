// ───────────────────────────────────────────────────────────────────
// MODULE: Host Hold
// ───────────────────────────────────────────────────────────────────
//
// A backup of a running host has to stand the host down and up again, and
// it can die at any moment in between. So it first writes a mark into the
// state root that names itself and the role to return to. The serve process
// starts no job while the backup behind a mark lives, and it gives the role
// back when that backup is gone, also at its first look after a restart.
//
// The mark is itself a whole host file that holds the old role. Giving the
// role back is one rename of the mark onto the host file, so no moment exists
// in which one of the two steps is done and the other is not. Setting the role
// by hand removes the mark first, and then there is nothing left to rename.
//
// Lowering the role is one rename as well. The standby host file is written
// beside the mark at the start, and setting the role by hand removes it before
// the mark. So a role that is set in the moment of the lowering either takes
// that file away, or comes after the rename and stands.

import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, fsyncSync, linkSync, openSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';

import { ownerAlive, processStartToken } from '../engine/loop-lock.js';
import { HOST_HOLD_NAME_PATTERN, hostFile, hostHoldLowerFile, readHostResult, STATE_FILE_MODE } from './state-root.js';

import type { HostRecord, HostRole } from './state-root.js';
import type { Result } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The start of the folder in the temp folder where a streamed backup is encrypted before it leaves. */
export const BACKUP_SPOOL_PREFIX = 'bots-backup-spool-';

/** One mark: the backup that holds the host and the role it has to return to. */
export interface HostHold {
  id: string;
  file: string;
  /** The role before the backup. It is null when the mark cannot be read. */
  role: HostRole | null;
  pid: number;
  startToken: string | null;
  /** The folder with the encrypted file of a streamed backup, or null. */
  spool: string | null;
}

// ───────────────────────────────────────────────────────────────────
// 2. READ
// ───────────────────────────────────────────────────────────────────

function readHold(stateRoot: string, name: string, id: string): HostHold | null {
  const file = join(stateRoot, name);
  const unread: HostHold = { id, file, role: null, pid: 0, startToken: null, spool: null };
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error: unknown) {
    return (error as NodeJS.ErrnoException | null)?.code === 'ENOENT' ? null : unread;
  }
  try {
    const parsed = JSON.parse(text) as { role?: unknown; hold?: { pid?: unknown; startToken?: unknown; spool?: unknown } };
    const pid = parsed.hold?.pid;
    if ((parsed.role !== 'active' && parsed.role !== 'standby') || typeof pid !== 'number') return unread;
    return {
      id,
      file,
      role: parsed.role,
      pid,
      startToken: typeof parsed.hold?.startToken === 'string' ? parsed.hold.startToken : null,
      spool: typeof parsed.hold?.spool === 'string' ? parsed.hold.spool : null,
    };
  } catch {
    return unread;
  }
}

/** Every mark in a state root. */
export function readHostHolds(stateRoot: string): HostHold[] {
  let names: string[];
  try {
    names = readdirSync(stateRoot).sort();
  } catch {
    return [];
  }
  return names.flatMap((name) => {
    const id = HOST_HOLD_NAME_PATTERN.exec(name)?.[1];
    const hold = id === undefined ? null : readHold(stateRoot, name, id);
    return hold === null ? [] : [hold];
  });
}

/** Whether the backup behind a mark still runs. */
export function isHostHoldLive(hold: HostHold): boolean {
  return hold.pid > 0 && ownerAlive(hold.pid, hold.startToken);
}

/** The living process ids that hold a run lease in any identity of a state root. */
export function leaseOwnerPids(stateRoot: string): Set<number> {
  const owners = new Set<number>();
  let entries;
  try {
    entries = readdirSync(stateRoot, { withFileTypes: true });
  } catch {
    return owners;
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const leases = join(stateRoot, entry.name, 'leases');
    let names: string[];
    try {
      names = readdirSync(leases);
    } catch {
      continue;
    }
    for (const name of names) {
      if (!name.endsWith('.lock')) continue;
      try {
        const lease = JSON.parse(readFileSync(join(leases, name), 'utf8')) as { owner_pid?: unknown; owner_start_token?: unknown };
        const token = typeof lease.owner_start_token === 'string' ? lease.owner_start_token : null;
        if (typeof lease.owner_pid === 'number' && ownerAlive(lease.owner_pid, token)) owners.add(lease.owner_pid);
      } catch {
        // A lease that is being written or removed names no owner yet.
      }
    }
  }
  return owners;
}

// ───────────────────────────────────────────────────────────────────
// 3. START, LOWER AND END
// ───────────────────────────────────────────────────────────────────

/** Write a new file whose words are on the disk before it gets its name, or a power cut could leave an empty host file. */
function writeSynced(file: string, data: unknown): void {
  const fd = openSync(file, 'wx', STATE_FILE_MODE);
  try {
    writeFileSync(fd, `${JSON.stringify(data, null, 2)}\n`);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

/** The host file of a host that one backup put on standby. */
function loweredRecord(host: HostRecord, id: string): Record<string, unknown> {
  return { ...host, role: 'standby', loweredBy: id };
}

/**
 * Write the mark of this process. Two backups each write first and look second, so at least one sees the other.
 *
 * @param spool - The folder a stopped backup leaves behind, which whoever ends the mark removes.
 * @returns The mark, or `backup-already-running`, or the refusal of a host file that does not read.
 */
export function startHostHold(stateRoot: string, spool: string | null): Result<HostHold> {
  endDeadHostHolds(stateRoot);
  const host = readHostResult(stateRoot);
  if (!host.ok) return host;
  const id = randomBytes(6).toString('hex');
  const file = join(stateRoot, `host-backup.${id}.lock`);
  const temp = `${file}.tmp`;
  const hold: HostHold = { id, file, role: host.value.role, pid: process.pid, startToken: processStartToken(process.pid), spool };
  try {
    const record = { ...host.value, hold: { id, pid: hold.pid, startToken: hold.startToken, startedAt: new Date().toISOString(), spool } };
    writeSynced(temp, record);
    linkSync(temp, file);
    // This comes after the mark, so a backup that dies in between leaves nothing that no mark names.
    if (hold.role === 'active') {
      try {
        writeSynced(hostHoldLowerFile(file), loweredRecord(host.value, id));
      } catch (error: unknown) {
        rmSync(hostHoldLowerFile(file), { force: true });
        rmSync(file, { force: true });
        throw error;
      }
    }
  } finally {
    rmSync(temp, { force: true });
  }
  const other = readHostHolds(stateRoot).find((entry) => entry.id !== id && isHostHoldLive(entry));
  const now = readHostResult(stateRoot);
  // The role was read before the mark stood, so another backup or a person may have changed it in between.
  if (other !== undefined || !now.ok || now.value.role !== hold.role) {
    rmSync(hostHoldLowerFile(file), { force: true });
    rmSync(file, { force: true });
    return { ok: false, reason: 'backup-already-running', detail: 'another backup or a role change is at work on this host; try again when it is done' };
  }
  return { ok: true, value: hold };
}

/**
 * Put the host on standby for a mark. The host file then names the backup that did it.
 *
 * `bots host role` cannot slip in between the look at the mark and the rename, because it removes the
 * file that is renamed here. What is left is a hand that edits the host file or deletes the mark in the
 * few microseconds between the look and the rename, since no call renames a file only while another one
 * stands. An edit is lost then. For a deleted mark {@link endHostHold} still raises the role, unless the
 * backup dies before it gets there.
 *
 * @returns `backup-role-changed` when the mark is gone or the host file is no longer the one the mark holds.
 */
export function lowerForHostHold(stateRoot: string, hold: HostHold): Result<null> {
  const changed = { ok: false as const, reason: 'backup-role-changed', detail: 'somebody changed the role or the host file while the backup waited, so it stopped and left them alone' };
  const lowered = hostHoldLowerFile(hold.file);
  const host = readHostResult(stateRoot);
  if (!host.ok) return host;
  if (host.value.role === 'standby') return existsSync(hold.file) ? { ok: true, value: null } : changed;
  try {
    const prepared: unknown = JSON.parse(readFileSync(lowered, 'utf8'));
    if (JSON.stringify(prepared) !== JSON.stringify(loweredRecord(host.value, hold.id)) || !existsSync(hold.file)) return changed;
    renameSync(lowered, hostFile(stateRoot));
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return changed;
    throw error;
  }
  return { ok: true, value: null };
}

/** The backup a standby host file names as the one that lowered it, or null. */
function loweredBy(stateRoot: string): string | null {
  try {
    const parsed = JSON.parse(readFileSync(hostFile(stateRoot), 'utf8')) as { role?: unknown; loweredBy?: unknown };
    return parsed.role === 'standby' && typeof parsed.loweredBy === 'string' ? parsed.loweredBy : null;
  } catch {
    return null;
  }
}

function removeSpool(spool: string | null): void {
  // The path comes out of a file, so only a folder that a backup can have made is ever removed.
  if (spool === null || dirname(spool) !== tmpdir() || !basename(spool).startsWith(BACKUP_SPOOL_PREFIX)) return;
  try {
    rmSync(spool, { recursive: true, force: true });
  } catch {
    // The file in it is encrypted, so a folder that stays is only waste. The role must come back all the same.
  }
}

/**
 * Raise a standby that names a backup whose mark is gone.
 *
 * The role that is set by hand is written whole, after the marks are removed. It wins when it comes after
 * the rename here, and it is seen when it comes before the second look. Only one that lands between that
 * look and the rename is lost, which are two calls in a row.
 */
function raiseWithoutMark(stateRoot: string, hold: HostHold): void {
  const host = readHostResult(stateRoot);
  if (!host.ok) return;
  const temp = `${hold.file}.tmp`;
  try {
    writeSynced(temp, { ...host.value, role: 'active' });
    if (loweredBy(stateRoot) === hold.id) renameSync(temp, hostFile(stateRoot));
  } finally {
    rmSync(temp, { force: true });
  }
}

/**
 * End a mark and give the role back. Only a standby that this same backup made is raised. A host that
 * was on standby before, or that somebody lowered by hand or in the file since, stays as it is.
 *
 * @returns The role the host holds now.
 */
export function endHostHold(stateRoot: string, hold: HostHold): HostRole | 'unknown' {
  removeSpool(hold.spool);
  if (hold.role === 'active' && loweredBy(stateRoot) === hold.id) {
    try {
      renameSync(hold.file, hostFile(stateRoot));
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException | null)?.code !== 'ENOENT') throw error;
      // The host file still names this backup, so no role was set by hand and only the mark was lost.
      raiseWithoutMark(stateRoot, hold);
    }
  } else {
    // The mark goes last, so whoever finds it after a crash still finds the file beside it.
    rmSync(hostHoldLowerFile(hold.file), { force: true });
    rmSync(hold.file, { force: true });
  }
  const host = readHostResult(stateRoot);
  return host.ok ? host.value.role : 'unknown';
}

/** End every mark whose backup no longer runs, and name each one with the role the host holds after it. */
export function endDeadHostHolds(stateRoot: string): Array<{ id: string; role: HostRole | 'unknown' }> {
  return readHostHolds(stateRoot)
    .filter((hold) => !isHostHoldLive(hold))
    .map((hold) => ({ id: hold.id, role: endHostHold(stateRoot, hold) }));
}
