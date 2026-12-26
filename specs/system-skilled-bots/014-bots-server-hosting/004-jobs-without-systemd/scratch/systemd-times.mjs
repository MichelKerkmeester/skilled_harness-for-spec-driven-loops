// Ask systemd-analyze in the sw-serve-analyze Debian container for the
// next ten elapses of each fixture calendar and print calendars.json.
// Run from the repository root with node.
import { execFileSync } from 'node:child_process';

const calendars = [
  {
    id: 'bot-weekday', zone: 'Europe/Berlin', startLocal: '2026-12-27 00:00:00', start: '2026-12-26T23:00:00.000Z',
    expressions: ['Mon *-*-* 09:00:00', 'Fri *-*-* 09:30:00'],
    entries: [{ Weekday: 1, Hour: 9, Minute: 0 }, { Weekday: 5, Hour: 9, Minute: 30 }],
  },
  {
    id: 'every-five-minutes', zone: 'Europe/Berlin', startLocal: '2026-12-27 00:00:00', start: '2026-12-26T23:00:00.000Z',
    expressions: ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'].map((m) => `*-*-* *:${m}:00`),
    entries: [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((Minute) => ({ Minute })),
  },
  {
    id: 'monthly', zone: 'Europe/Berlin', startLocal: '2026-12-27 00:00:00', start: '2026-12-26T23:00:00.000Z',
    expressions: ['*-*-01 00:00:00'], entries: [{ Day: 1, Hour: 0, Minute: 0 }],
  },
  {
    id: 'both-days', zone: 'Europe/Berlin', startLocal: '2026-12-27 00:00:00', start: '2026-12-26T23:00:00.000Z',
    expressions: ['Mon *-*-* 09:00:00', '*-*-01 09:00:00'], entries: [{ Day: 1, Weekday: 1, Hour: 9, Minute: 0 }],
  },
  {
    id: 'spring-forward', zone: 'Europe/Berlin', startLocal: '2027-03-27 12:00:00', start: '2027-03-27T11:00:00.000Z',
    expressions: ['*-*-* 02:30:00'], entries: [{ Hour: 2, Minute: 30 }],
  },
  {
    id: 'fall-back', zone: 'Europe/Berlin', startLocal: '2027-10-30 12:00:00', start: '2027-10-30T10:00:00.000Z',
    expressions: ['*-*-* 02:30:00'], entries: [{ Hour: 2, Minute: 30 }],
  },
  {
    id: 'new-york-morning', zone: 'America/New_York', startLocal: '2027-03-12 12:00:00', start: '2027-03-12T17:00:00.000Z',
    expressions: ['*-*-* 09:00:00'], entries: [{ Hour: 9, Minute: 0 }],
  },
  {
    id: 'yearly', zone: 'UTC', startLocal: '2026-06-15 00:00:00', start: '2026-06-15T00:00:00.000Z',
    expressions: ['*-01-01 00:00:00'], entries: [{ Month: 1, Day: 1, Hour: 0, Minute: 0 }],
  },
];

function elapses(zone, startLocal, expression) {
  const out = execFileSync('docker', [
    'exec', '-e', `TZ=${zone}`, 'sw-serve-analyze',
    'faketime', startLocal, 'systemd-analyze', 'calendar', '--iterations=12', expression,
  ], { encoding: 'utf8' });
  const times = [];
  for (const match of out.matchAll(/\(in UTC\): \w{3} (\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2}):(\d{2}) UTC/g)) {
    times.push(`${match[1]}T${match[2]}:${match[3]}:${match[4]}.000Z`);
  }
  if (times.length === 0) {
    // A UTC calendar prints no second line, so its wall times are already UTC.
    for (const match of out.matchAll(/(?:Next elapse|Iter\. #\d+): \w{3} (\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2}):(\d{2}) UTC/g)) {
      times.push(`${match[1]}T${match[2]}:${match[3]}:${match[4]}.000Z`);
    }
  }
  if (times.length === 0) throw new Error(`no elapses for ${expression}:\n${out}`);
  return times;
}

const result = calendars.map((c) => {
  const found = [...new Set(c.expressions.flatMap((e) => elapses(c.zone, c.startLocal, e)))].sort();
  const times = found.filter((t) => t > c.start).slice(0, 10);
  if (times.length !== 10) throw new Error(`${c.id}: only ${times.length} times`);
  return { id: c.id, zone: c.zone, start: c.start, expressions: c.expressions, entries: c.entries, times };
});
console.log(JSON.stringify(result, null, 1));
