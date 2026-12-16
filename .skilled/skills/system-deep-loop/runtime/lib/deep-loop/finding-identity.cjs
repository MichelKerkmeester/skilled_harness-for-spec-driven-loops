// ───────────────────────────────────────────────────────────────────
// MODULE: Finding Identity
// ───────────────────────────────────────────────────────────────────
// Lineages mint their own finding ids, so one defect reported by four
// reviewers arrives as four rows with four ids and four wordings of one
// title. Counting those rows reads a repeated finding as four, and a
// review-until-clean loop that compares counts between rounds then sees no
// progress where there was some. This module groups rows that name the same
// file with largely the same title words and gives each group one stable key,
// so callers can count distinct findings beside the raw rows.

'use strict';

const crypto = require('node:crypto');

// Filler words removed before titles are compared, so the overlap keys on the
// words that tell one finding from another.
const TITLE_STOPWORDS = new Set([
  'a', 'an', 'the', 'in', 'on', 'at', 'to', 'of', 'for', 'and', 'or', 'with', 'without',
  'is', 'are', 'was', 'were', 'be', 'no', 'not', 'so', 'that', 'this', 'it', 'its', 'as',
  'by', 'from', 'into', 'after', 'before', 'when', 'where', 'which', 'has', 'have',
  'still', 'while', 'than', 'but',
]);

// Two titles on one file that share at least half their content words name one
// defect. Rewordings of one finding measured 0.83 to 0.91 on the audited run,
// and distinct findings on the same file shared one word or none.
const IDENTITY_TITLE_OVERLAP = 0.5;

// Clustering answers a different question than identity: not whether two
// reviewers filed one defect, but whether two lineages described one gap in
// their own words. A restatement keeps fewer exact words, so overlap joins only
// beside a shared line anchor, and the 5-character floor keeps short filler
// from carrying what is left.
const CLUSTER_TOKEN_OVERLAP = 0.15;
const CLUSTER_MIN_TOKEN_LENGTH = 5;
const CLUSTER_CANDIDATE_LIMIT = 50;
const CLUSTER_CONTENT_FIELDS = ['title', 'summary', 'text', 'finding', 'description'];

const SEVERITY_ORDER = ['P0', 'P1', 'P2'];

/**
 * Normalize a finding's file reference so the same path written with a leading
 * "./", backslashes or a trailing ":line" compares equal.
 *
 * @param {unknown} value - The finding's file, filePath or location field.
 * @returns {string} The normalized path, or '' when none is given.
 */
function normalizeFindingPath(value) {
  if (typeof value !== 'string') return '';
  return value
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/:\d+(?:-\d+)?$/, '');
}

/**
 * Read the path a finding points at, whichever field its producer used.
 *
 * @param {Record<string, unknown>} finding - One finding record.
 * @returns {string} The normalized path, or ''.
 */
function findingPath(finding) {
  return normalizeFindingPath(finding.file ?? finding.filePath ?? finding.location ?? '');
}

/**
 * Split a finding title into its content words.
 *
 * @param {unknown} title - The finding title.
 * @returns {Set<string>} Lowercase content tokens.
 */
function titleTokens(title) {
  const raw = typeof title === 'string' ? title.toLowerCase() : '';
  return new Set(raw.split(/[^a-z0-9]+/).filter((token) => token && !TITLE_STOPWORDS.has(token)));
}

/**
 * Jaccard overlap of two token sets. Two empty sets share nothing to compare,
 * so they do not count as the same finding.
 *
 * @param {Set<string>} left - First token set.
 * @param {Set<string>} right - Second token set.
 * @returns {number} Overlap from 0 to 1.
 */
function tokenOverlap(left, right) {
  if (left.size === 0 || right.size === 0) return 0;
  let shared = 0;
  for (const token of left) if (right.has(token)) shared += 1;
  return shared / (left.size + right.size - shared);
}

function compareText(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}

/**
 * Read the text a cluster compares: the first present content field, with
 * inline source tags removed because they cite the same lines the anchors
 * already carry.
 *
 * @param {Record<string, unknown>} record - One finding record.
 * @returns {string} The content text, or ''.
 */
function clusterContentText(record) {
  for (const field of CLUSTER_CONTENT_FIELDS) {
    const value = record[field];
    if (typeof value === 'string' && value.trim()) return value;
  }
  return '';
}

/**
 * Split a finding's content text into the tokens the cluster rule compares.
 *
 * @param {Record<string, unknown>} record - One finding record.
 * @returns {Set<string>} Lowercase content tokens of five or more characters.
 */
function clusterTokens(record) {
  return new Set(
    clusterContentText(record)
      .replace(/\[source:[^\]]*\]/gi, ' ')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length >= CLUSTER_MIN_TOKEN_LENGTH),
  );
}

/**
 * Normalize one citation into a `file:line` anchor. An entry that is not a
 * line cite is no anchor, and a file-level cite ending in :1 is dropped because
 * a hub file's first line is cited by unrelated findings.
 *
 * @param {unknown} value - A sources entry or a joined file and line.
 * @returns {string} The normalized anchor, or ''.
 */
function normalizeClusterAnchor(value) {
  if (typeof value !== 'string') return '';
  const anchor = value.trim().replace(/\\/g, '/').replace(/^\.\//, '');
  if (!/:\d+$/.test(anchor) || anchor.endsWith(':1')) return '';
  return anchor;
}

/**
 * Collect the anchors one finding cites: its sources entries plus, for a review
 * row, its file and line as one file:line anchor.
 *
 * @param {Record<string, unknown>} record - One finding record.
 * @returns {Set<string>} Normalized anchors.
 */
function clusterAnchors(record) {
  const anchors = new Set();
  const sources = Array.isArray(record.sources) ? record.sources : [];
  for (const source of sources) {
    const anchor = normalizeClusterAnchor(source);
    if (anchor) anchors.add(anchor);
  }
  if (typeof record.file === 'string' && record.line !== undefined && record.line !== null) {
    const anchor = normalizeClusterAnchor(record.file + ':' + record.line);
    if (anchor) anchors.add(anchor);
  }
  return anchors;
}

function severityRank(severity) {
  const index = SEVERITY_ORDER.indexOf(severity);
  return index < 0 ? SEVERITY_ORDER.length : index;
}

/**
 * Group findings into identities: two findings share one when they name the
 * same file and their titles overlap at or above the threshold, and the
 * grouping is transitive. Each group's key hashes its file and the sorted
 * title words of its first member in title order, so the key does not depend
 * on the order the rows arrived in.
 *
 * @param {Array<Record<string, unknown>>} findings - Finding records.
 * @param {{ threshold?: number }} [options] - Overlap threshold override.
 * @returns {Array<{ identityKey: string, file: string, severity: string, findingIds: string[], members: number[] }>} One entry per identity, in key order.
 */
function groupFindingIdentities(findings, options = {}) {
  const threshold = typeof options.threshold === 'number' ? options.threshold : IDENTITY_TITLE_OVERLAP;
  const rows = findings.map((finding, index) => ({
    index,
    file: findingPath(finding),
    tokens: titleTokens(finding.title),
    title: typeof finding.title === 'string' ? finding.title.trim().toLowerCase() : '',
    id: String(finding.findingId ?? finding.id ?? ''),
    severity: String(finding.severity ?? ''),
  }));

  const parent = rows.map((row) => row.index);
  const find = (index) => {
    let root = index;
    while (parent[root] !== root) root = parent[root];
    while (parent[index] !== root) {
      const next = parent[index];
      parent[index] = root;
      index = next;
    }
    return root;
  };

  for (let i = 0; i < rows.length; i += 1) {
    for (let j = i + 1; j < rows.length; j += 1) {
      if (rows[i].file !== rows[j].file) continue;
      if (tokenOverlap(rows[i].tokens, rows[j].tokens) < threshold) continue;
      parent[find(j)] = find(i);
    }
  }

  const groups = new Map();
  for (const row of rows) {
    const root = find(row.index);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(row);
  }

  const identities = [...groups.values()].map((members) => {
    const ordered = [...members].sort((a, b) => (a.title < b.title ? -1 : a.title > b.title ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const canonical = ordered[0];
    const keySource = canonical.file + '\u0001' + [...canonical.tokens].sort().join(' ');
    const severity = [...members].sort((a, b) => severityRank(a.severity) - severityRank(b.severity))[0].severity;
    return {
      identityKey: 'fid-' + crypto.createHash('sha256').update(keySource).digest('hex').slice(0, 12),
      file: canonical.file,
      severity,
      findingIds: ordered.map((row) => row.id).filter(Boolean),
      members: members.map((row) => row.index).sort((a, b) => a - b),
    };
  });

  return identities.sort((a, b) => (a.identityKey < b.identityKey ? -1 : a.identityKey > b.identityKey ? 1 : 0));
}

/**
 * Group findings across lineages into clusters. Rows carrying one finding key are
 * the same merged finding reported by several lineages, so they join whether or
 * not the finding cites a usable anchor. Any other two rows join when the Jaccard
 * overlap of their content tokens is at or above the threshold and they cite one
 * common anchor, and the grouping is transitive. Each cluster's key hashes its
 * sorted member keys, so it is independent of arrival order and never shares the
 * identity key namespace. A cross-lineage pair that meets exactly one signal is
 * returned as a candidate for synthesis: one signal alone was too weak to join,
 * and the first fifty cover the near misses worth a later read.
 *
 * @param {Array<{ key?: unknown, lineage?: unknown, record?: Record<string, unknown> }>} findings - Keyed finding rows with their lineage label.
 * @param {{ threshold?: number }} [options] - Overlap threshold override.
 * @returns {{ clusters: Array<{ clusterKey: string, lineageCount: number, lineages: string[], findingKeys: string[], members: number[] }>, candidates: Array<{ findingKeys: string[], lineages: string[], overlap: number, sharedAnchors: string[] }> }} Clusters in lineage-count order and the first candidate pairs.
 */
function groupFindingClusters(findings, options = {}) {
  const threshold = typeof options.threshold === 'number' ? options.threshold : CLUSTER_TOKEN_OVERLAP;
  const rows = findings.map((finding, index) => {
    const record = finding && typeof finding.record === 'object' && finding.record !== null ? finding.record : {};
    return {
      index,
      key: String(finding?.key ?? ''),
      lineage: String(finding?.lineage ?? ''),
      tokens: clusterTokens(record),
      anchors: clusterAnchors(record),
    };
  });

  const parent = rows.map((row) => row.index);
  const find = (index) => {
    let root = index;
    while (parent[root] !== root) root = parent[root];
    while (parent[index] !== root) {
      const next = parent[index];
      parent[index] = root;
      index = next;
    }
    return root;
  };

  const candidates = [];
  for (let i = 0; i < rows.length; i += 1) {
    for (let j = i + 1; j < rows.length; j += 1) {
      // One merged finding arrives as one row per lineage under one key, so those
      // rows are known to be the same finding and never a near miss for each
      // other. A blank key names no finding, so it still needs both signals.
      if (rows[i].key !== '' && rows[i].key === rows[j].key) {
        parent[find(j)] = find(i);
        continue;
      }
      const overlap = tokenOverlap(rows[i].tokens, rows[j].tokens);
      const sharedAnchors = [...rows[i].anchors].filter((anchor) => rows[j].anchors.has(anchor)).sort(compareText);
      const textSignal = overlap >= threshold;
      const anchorSignal = sharedAnchors.length > 0;
      if (textSignal && anchorSignal) {
        parent[find(j)] = find(i);
        continue;
      }
      if ((!textSignal && !anchorSignal) || rows[i].lineage === rows[j].lineage) continue;
      const leftFirst = compareText(rows[i].key, rows[j].key) <= 0;
      candidates.push({
        findingKeys: leftFirst ? [rows[i].key, rows[j].key] : [rows[j].key, rows[i].key],
        lineages: leftFirst ? [rows[i].lineage, rows[j].lineage] : [rows[j].lineage, rows[i].lineage],
        overlap,
        sharedAnchors,
      });
    }
  }

  const groups = new Map();
  for (const row of rows) {
    const root = find(row.index);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(row);
  }

  const clusters = [...groups.values()].map((members) => {
    const ordered = [...members].sort((a, b) => compareText(a.key, b.key) || compareText(a.lineage, b.lineage));
    const lineages = [...new Set(ordered.map((row) => row.lineage))].sort(compareText);
    const keySource = ordered.map((row) => row.lineage + '\u0001' + row.key).join('\u0002');
    return {
      clusterKey: 'fcl-' + crypto.createHash('sha256').update(keySource).digest('hex').slice(0, 12),
      lineageCount: lineages.length,
      lineages,
      findingKeys: [...new Set(ordered.map((row) => row.key))],
      members: members.map((row) => row.index).sort((a, b) => a - b),
    };
  });

  clusters.sort((a, b) => b.lineageCount - a.lineageCount || compareText(a.clusterKey, b.clusterKey));

  const orderedCandidates = candidates.sort((a, b) =>
    b.overlap - a.overlap
    || compareText(a.findingKeys[0], b.findingKeys[0])
    || compareText(a.findingKeys[1], b.findingKeys[1])
    || compareText(a.lineages[0], b.lineages[0])
    || compareText(a.lineages[1], b.lineages[1]));

  return { clusters, candidates: orderedCandidates.slice(0, CLUSTER_CANDIDATE_LIMIT) };
}

/**
 * Count distinct identities per severity. An identity takes the highest
 * severity any of its rows carries, matching the merge's strongest-restriction
 * rule, so a repeated P1 that one reviewer rated P0 counts once, as P0.
 *
 * @param {Array<Record<string, unknown>>} findings - Active finding records.
 * @param {{ threshold?: number }} [options] - Overlap threshold override.
 * @returns {{ P0: number, P1: number, P2: number, identities: ReturnType<typeof groupFindingIdentities> }} Distinct counts and the identities behind them.
 */
function countDistinctFindings(findings, options = {}) {
  const identities = groupFindingIdentities(findings, options);
  const counts = { P0: 0, P1: 0, P2: 0 };
  for (const identity of identities) {
    if (Object.prototype.hasOwnProperty.call(counts, identity.severity)) counts[identity.severity] += 1;
  }
  return { ...counts, identities };
}

module.exports = {
  IDENTITY_TITLE_OVERLAP,
  normalizeFindingPath,
  titleTokens,
  tokenOverlap,
  groupFindingIdentities,
  groupFindingClusters,
  countDistinctFindings,
};
