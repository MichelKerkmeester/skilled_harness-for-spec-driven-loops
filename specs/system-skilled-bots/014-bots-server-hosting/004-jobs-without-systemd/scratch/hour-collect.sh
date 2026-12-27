#!/bin/sh
# Hour collection for proof E.
# Container sw-serve4-hour started at 2026-12-26T23:38:45Z.
# Checkbot was installed with a 15 minute cron.
# Only the calendar in the installed job document was then changed.
# The changed calendar fires every five minutes.
# The runner did not refuse the first five minute fire.
# The runner reads its slot from the BOT.md cron.
# That cron still says every 15 minutes.
# Each line therefore shows the record slot and its lateness too.
# The distance used for LATE is from the five minute serve slot.
# A run is late when that distance is over 60 seconds.
# The slot is floored in UTC.
# TZ in the container is UTC.
# Set HOUR_CONTAINER to read another container.
set -eu
CONTAINER="${HOUR_CONTAINER:-sw-serve4-hour}"
docker exec -i "$CONTAINER" sh -s <<'EOS'
set -eu
cat > /tmp/collect.mjs <<'JS'
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const stateRoot = '/srv/bots/state';
const rows = [];
for (const identity of readdirSync(stateRoot)) {
  const recordsDir = join(stateRoot, identity, 'records');
  if (!existsSync(recordsDir)) continue;
  for (const name of readdirSync(recordsDir)) {
    if (!name.endsWith('.json')) continue;
    const record = JSON.parse(readFileSync(join(recordsDir, name), 'utf8'));
    const dispatchedAt = record?.dispatch?.dispatchedAt;
    if (typeof dispatchedAt !== 'string') continue;
    rows.push({
      runId: name.slice(0, -5),
      dispatchedAt,
      scheduledAt: record?.dispatch?.scheduledAt ?? null,
      latenessSeconds: record?.dispatch?.latenessSeconds ?? null,
    });
  }
}
rows.sort((a, b) => a.dispatchedAt.localeCompare(b.dispatchedAt));
let late = 0;
for (const row of rows) {
  const dispatched = Date.parse(row.dispatchedAt);
  const slot = Math.floor(dispatched / 300000) * 300000;
  const distance = Math.round((dispatched - slot) / 1000);
  if (distance > 60) late += 1;
  console.log(`${row.dispatchedAt} slot=${new Date(slot).toISOString()} distance=${distance}s recordSlot=${row.scheduledAt} recordLateness=${row.latenessSeconds}s run=${row.runId}`);
}
console.log(`RUNS ${rows.length} LATE ${late}`);
JS
node /tmp/collect.mjs
EOS
