// ───────────────────────────────────────────────────────────────────
// MODULE: Finding Identity
// ───────────────────────────────────────────────────────────────────

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';

import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);

type Finding = { findingId?: string; title?: string; file?: string; severity?: string };
type Identity = { identityKey: string; file: string; severity: string; findingIds: string[]; members: number[] };
type ClusterRecord = {
  title?: string;
  summary?: string;
  text?: string;
  finding?: string;
  description?: string;
  file?: string;
  line?: number;
  sources?: string[];
};
type ClusterFinding = { key: string; lineage: string; record: ClusterRecord };
type FindingCluster = {
  clusterKey: string;
  lineageCount: number;
  lineages: string[];
  findingKeys: string[];
  members: number[];
};
type ClusterCandidate = {
  findingKeys: string[];
  lineages: string[];
  overlap: number;
  sharedAnchors: string[];
};
type ClusterResult = { clusters: FindingCluster[]; candidates: ClusterCandidate[] };
type FixtureFinding = { id: string; text: string; sources: string[]; _lineages: string[] };

const { groupFindingClusters, groupFindingIdentities, countDistinctFindings, normalizeFindingPath } = require('../../lib/deep-loop/finding-identity.cjs') as {
  groupFindingIdentities: (findings: Finding[], options?: { threshold?: number }) => Identity[];
  groupFindingClusters: (findings: ClusterFinding[], options?: { threshold?: number }) => ClusterResult;
  countDistinctFindings: (findings: Finding[]) => { P0: number; P1: number; P2: number; identities: Identity[] };
  normalizeFindingPath: (value: unknown) => string;
};

const AC = 'specs/demo/acceptance-criteria.md';
const CLUSTER_FIXTURE = resolve(import.meta.dirname, '../fixtures/finding-clusters/findings.json');

// The fixture holds real findings rather than invented titles, so the rule is
// measured on the wordings and citations a research run actually produced.
function loadClusterFixture(): ClusterFinding[] {
  const findings = JSON.parse(readFileSync(CLUSTER_FIXTURE, 'utf8')) as FixtureFinding[];
  return findings.map((finding) => ({
    key: finding.id,
    lineage: finding._lineages[0],
    record: { text: finding.text, sources: finding.sources },
  }));
}

function fixtureKey(rows: ClusterFinding[], prefix: string): string {
  const row = rows.find((candidate) => candidate.key.startsWith(prefix));
  if (!row) throw new Error(`cluster fixture has no finding with the ${prefix} prefix`);
  return row.key;
}

function joinedCrossLineagePairs(rows: ClusterFinding[], result: ClusterResult): string[] {
  return result.clusters
    .flatMap((cluster) => cluster.members.flatMap((left, offset) => cluster.members
      .slice(offset + 1)
      .filter((right) => rows[left].lineage !== rows[right].lineage)
      .map((right) => [rows[left].key, rows[right].key].sort().join(' | '))))
    .sort();
}

// The four rows four lineages filed for one defect in the audited round 14.
const REPEATED_AC_003: Finding[] = [
  { findingId: 'R3-P1-001', severity: 'P1', file: AC, title: 'AC-003 certifies a 167-scenario validator run where the package holds 170' },
  { findingId: 'R14-P1-002', severity: 'P1', file: AC, title: 'AC-003 certifies a 167-scenario validator run while the package holds 170' },
  { findingId: 'V2-P1-002', severity: 'P1', file: AC, title: 'AC-003 certifies a 167-scenario validator run while the package holds 170 leaves' },
  { findingId: 'R14-P1-001', severity: 'P1', file: AC, title: 'AC-003 certifies a 167-scenario validator run while the package holds 170 scenarios' },
];

describe('finding identity', () => {
  it('counts four rewordings of one finding on one file once', () => {
    const counts = countDistinctFindings(REPEATED_AC_003);

    expect(counts.P1).toBe(1);
    expect(counts.identities).toHaveLength(1);
    expect(counts.identities[0].findingIds).toHaveLength(4);
  });

  it('keeps distinct findings on the same file apart', () => {
    const counts = countDistinctFindings([
      ...REPEATED_AC_003,
      { findingId: 'V3-P1-001', severity: 'P1', file: AC, title: 'AC-006 says round fourteen is eight lineages across vibe, pi and opencode' },
    ]);

    expect(counts.P1).toBe(2);
  });

  it('keeps the same title on two files apart', () => {
    const counts = countDistinctFindings([
      { findingId: 'A', severity: 'P1', file: 'a.md', title: 'The facts line still ends with the arrow' },
      { findingId: 'B', severity: 'P1', file: 'b.md', title: 'The facts line still ends with the arrow' },
    ]);

    expect(counts.P1).toBe(2);
  });

  it('gives an identity the highest severity of its rows', () => {
    const counts = countDistinctFindings([
      { findingId: 'A', severity: 'P1', file: AC, title: 'The rollback sentence undercounts the commit' },
      { findingId: 'B', severity: 'P0', file: AC, title: 'The rollback sentence undercounts what the commit holds' },
    ]);

    expect(counts.P0).toBe(1);
    expect(counts.P1).toBe(0);
  });

  it('keys an identity the same whatever order its rows arrive in', () => {
    const forward = groupFindingIdentities(REPEATED_AC_003);
    const reversed = groupFindingIdentities([...REPEATED_AC_003].reverse());

    expect(reversed[0].identityKey).toBe(forward[0].identityKey);
    expect(forward[0].identityKey).toMatch(/^fid-[0-9a-f]{12}$/);
  });

  it('does not join untitled rows and normalizes path spellings', () => {
    const counts = countDistinctFindings([
      { findingId: 'A', severity: 'P1', file: AC },
      { findingId: 'B', severity: 'P1', file: AC },
    ]);

    expect(counts.P1).toBe(2);
    expect(normalizeFindingPath('./specs\\demo\\spec.md:12')).toBe('specs/demo/spec.md');
    expect(countDistinctFindings([]).identities).toEqual([]);
  });

  it('joins two lineages that restate one gap and share an anchor', () => {
    const result = groupFindingClusters([
      {
        key: 'R1-P1-001',
        lineage: 'alpha',
        record: {
          title: 'The merge counts a repeated finding from four reviewers as four',
          sources: ['./specs/demo/report.md:42'],
        },
      },
      {
        key: 'R14-P1-002',
        lineage: 'beta',
        record: {
          title: 'The merge counts a repeated finding from four reviewers as one',
          sources: ['specs\\demo\\report.md:42'],
        },
      },
    ]);

    expect(result.clusters).toHaveLength(1);
    expect(result.clusters[0].lineageCount).toBe(2);
    expect(result.clusters[0].lineages).toEqual(['alpha', 'beta']);
    expect(result.clusters[0].clusterKey).toMatch(/^fcl-[0-9a-f]{12}$/);
    expect(result.candidates).toEqual([]);
  });

  it('keeps a low-overlap pair apart on a shared hub anchor and lists it as a candidate', () => {
    const result = groupFindingClusters([
      {
        key: 'A-1',
        lineage: 'alpha',
        record: {
          title: 'The pool reports a peak slot count from one worker',
          sources: ['specs/demo/hub.md:9'],
        },
      },
      {
        key: 'B-1',
        lineage: 'beta',
        record: {
          title: 'A sentinel file is removed before the resumed dispatch',
          sources: ['specs/demo/hub.md:9'],
        },
      },
    ]);

    expect(result.clusters).toHaveLength(2);
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0].overlap).toBeLessThan(0.15);
    expect(result.candidates[0].sharedAnchors).toEqual(['specs/demo/hub.md:9']);
  });

  it('keeps the same words apart when no line anchor is shared', () => {
    const result = groupFindingClusters([
      {
        key: 'A-2',
        lineage: 'alpha',
        record: {
          summary: 'An unsealed citation escapes the evidence check',
          sources: ['specs/demo/report.md:1'],
        },
      },
      {
        key: 'B-2',
        lineage: 'beta',
        record: {
          summary: 'An unsealed citation escapes the evidence check',
          sources: ['specs/demo/report.md:1'],
        },
      },
    ]);

    expect(result.clusters).toHaveLength(2);
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0].overlap).toBe(1);
    expect(result.candidates[0].sharedAnchors).toEqual([]);
  });

  it('joins one merged finding filed by two lineages even when it cites no anchor', () => {
    // A range cite is no anchor, and the merge hands every lineage the one merged
    // record, so the two rows hold the same identity without a shared line.
    const record: ClusterRecord = {
      title: 'The merge cannot see two lineages naming one gap',
      sources: ['specs/demo/report.md:10-12'],
    };
    const result = groupFindingClusters([
      { key: 'F1', lineage: 'alpha', record },
      { key: 'F1', lineage: 'beta', record },
    ]);

    expect(result.clusters).toHaveLength(1);
    expect(result.clusters[0].lineageCount).toBe(2);
    expect(result.clusters[0].lineages).toEqual(['alpha', 'beta']);
    expect(result.clusters[0].findingKeys).toEqual(['F1']);
    expect(result.candidates).toEqual([]);
  });

  it('returns the same cluster keys and first 50 candidates for two arrival orders', () => {
    const candidateText = (index: number) => {
      const suffix = String(index).padStart(2, '0');
      return `concept${suffix} signal${suffix} marker${suffix} topic${suffix}`;
    };
    const buildOrder = (): ClusterFinding[] => {
      const rows: ClusterFinding[] = [
        {
          key: 'CL-1',
          lineage: 'alpha',
          record: {
            title: 'Two lineages restate one merge defect with a shared anchor',
            sources: ['specs/demo/report.md:77'],
          },
        },
        {
          key: 'CL-2',
          lineage: 'beta',
          record: {
            title: 'Two lineages restate a single merge defect with one shared anchor',
            sources: ['./specs/demo/report.md:77'],
          },
        },
      ];
      for (let index = 0; index < 60; index += 1) {
        const suffix = String(index).padStart(2, '0');
        rows.push({ key: `A-${suffix}`, lineage: 'alpha', record: { title: candidateText(index) } });
        rows.push({ key: `B-${suffix}`, lineage: 'beta', record: { title: candidateText(index) } });
      }
      return rows;
    };

    const forward = groupFindingClusters(buildOrder());
    const reversed = groupFindingClusters(buildOrder().reverse());

    expect(forward.clusters).toHaveLength(121);
    expect(reversed.clusters.map((cluster) => cluster.clusterKey)).toEqual(
      forward.clusters.map((cluster) => cluster.clusterKey),
    );
    expect(forward.candidates).toHaveLength(50);
    expect(reversed.candidates).toEqual(forward.candidates);
  });

  it('joins exactly three cross-lineage duplicates in the recorded research fixture', () => {
    const rows = loadClusterFixture();
    const result = groupFindingClusters(rows);
    const pair = (left: string, right: string) => [left, right].sort().join(' | ');

    expect(rows).toHaveLength(8);
    expect(joinedCrossLineagePairs(rows, result)).toEqual([
      pair(fixtureKey(rows, 'finding-4-1-p1'), fixtureKey(rows, 'finding-4-3-p2')),
      pair(fixtureKey(rows, 'finding-4-2-p1'), fixtureKey(rows, 'finding-4-2-p2')),
      pair(fixtureKey(rows, 'finding-4-2-p2'), fixtureKey(rows, 'finding-4-4-p2')),
    ].sort());
    expect(result.clusters.map((cluster) => cluster.members.length).sort()).toEqual([1, 1, 1, 2, 3]);

    for (const prefix of ['finding-4-3-p1', 'finding-4-5-p2', 'finding-4-6-parity']) {
      const key = fixtureKey(rows, prefix);
      const cluster = result.clusters.find((candidate) => candidate.findingKeys.includes(key));
      expect(cluster?.findingKeys).toEqual([key]);
    }
  });

  it('clusters 500 findings in under one second', () => {
    const findings: ClusterFinding[] = [];
    for (let index = 0; index < 250; index += 1) {
      const suffix = String(index).padStart(3, '0');
      const title = `perf${suffix} cluster${suffix} signal${suffix} marker${suffix}`;
      const anchor = `specs/demo/perf.md:${100 + index}`;
      findings.push({ key: `A-${suffix}`, lineage: 'alpha', record: { title, sources: [anchor] } });
      findings.push({ key: `B-${suffix}`, lineage: 'beta', record: { title, sources: [anchor] } });
    }

    const startedAt = performance.now();
    const result = groupFindingClusters(findings);
    const elapsedMs = performance.now() - startedAt;

    expect(result.clusters).toHaveLength(250);
    expect(elapsedMs).toBeLessThan(1000);
  });
});
