// ───────────────────────────────────────────────────────────────────
// MODULE: compare-variants
// ───────────────────────────────────────────────────────────────────
// A hub change is only worth adopting when a challenger beats an incumbent on
// the same held-out scenarios, not when one run happened to score higher. This
// tool pairs the two runs by scenario and sample, compares the family's primary
// metric and asks the Wilson bound whether the win count clears a coin flip, so
// a small or noisy sample reads as neither a win nor a loss.
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const path = require('node:path');

const { wilsonInterval } = require('../../deep-loop/scripts/trial-stats.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const RESULT_SUFFIX = '.result.json';
const DEFAULT_SAMPLE_INDEX = 1;
const DEFAULT_MIN_PAIRS = 12;
const DEFAULT_Z = 1.96;
const DEFAULT_MAX_REGRESSIONS = 0;
// The sign test asks whether a challenger wins more often than a coin flip, so
// one half is the null proportion both interval bounds are read against.
const NULL_PROPORTION = 0.5;
const ADOPT = 'adopt';
const REJECT = 'reject';
const INCONCLUSIVE = 'inconclusive';
const EXIT_OK = 0;
const EXIT_FAILURE = 1;
const EXIT_REFUSED = 2;
const FAMILY_PRIMARY_METRICS = {
  review: 'recall',
  research: 'recall',
  loop: 'gainFraction',
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// The runner writes one aggregate beside its per-sample results; an aggregate
// carries the requested count, which no single result or sample ever does.
function isAggregate(row) {
  return isPlainObject(row) && Object.prototype.hasOwnProperty.call(row, 'samplesRequested');
}

// A single-sample result carries no index, so it pairs as the first sample.
function sampleIndexOf(row) {
  return Number.isInteger(row.sampleIndex) ? row.sampleIndex : DEFAULT_SAMPLE_INDEX;
}

// Pairing needs a stable identity; a row without a scenario id can never match.
// The leg stays out of the key because the two sides of a comparison run
// different legs, so a directory that holds one leg per scenario needs no leg in
// the key and a directory that holds two is refused by duplicateKeys.
function pairKey(row) {
  if (!isPlainObject(row) || typeof row.scenarioId !== 'string' || row.scenarioId.length === 0) {
    return null;
  }
  return row.scenarioId + '#' + sampleIndexOf(row);
}

// One directory is one leg's run, so two rows claiming the same scenario and
// sample leave no rule for which row belongs on this side of the comparison.
// Picking the first would silently compare one leg with another leg's score.
function duplicateKeys(rows) {
  const seen = new Map();
  const duplicates = [];

  for (const row of rows) {
    const key = pairKey(row);
    if (key === null) {
      continue;
    }
    const first = seen.get(key);
    if (first === undefined) {
      seen.set(key, row);
      continue;
    }
    duplicates.push({
      scenarioId: row.scenarioId,
      sampleIndex: sampleIndexOf(row),
      legs: [first.leg, row.leg],
    });
  }
  return duplicates;
}

// Only a graded, held-out, executed row measured the same question as a live
// run, so anything else would compare a miss or a partial state with a score.
function meetsComparisonFilter(row) {
  return (
    isPlainObject(row.provenance) &&
    row.provenance.executionState === 'executed' &&
    isPlainObject(row.outcome) &&
    row.outcome.status === 'graded' &&
    row.outcome.split === 'heldout'
  );
}

function differingIdentityFields(incumbent, challenger) {
  const fields = [];
  if (incumbent.provenance.scenarioSha256 !== challenger.provenance.scenarioSha256) {
    fields.push('scenarioSha256');
  }
  if (incumbent.outcome.keyId !== challenger.outcome.keyId) {
    fields.push('keyId');
  }
  if (incumbent.outcome.keyVersion !== challenger.outcome.keyVersion) {
    fields.push('keyVersion');
  }
  return fields;
}

function parseIntegerFlag(flag, raw, minimum) {
  if (!/^\d+$/.test(String(raw === undefined ? '' : raw))) {
    return { error: flag + ' must be an integer of at least ' + minimum };
  }
  const value = Number.parseInt(raw, 10);
  if (value < minimum) {
    return { error: flag + ' must be an integer of at least ' + minimum };
  }
  return { value };
}

function parseArgs(argv) {
  const out = {
    minPairs: DEFAULT_MIN_PAIRS,
    z: DEFAULT_Z,
    maxRegressions: DEFAULT_MAX_REGRESSIONS,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const raw = argv[i + 1];

    if (flag === '--incumbent' || flag === '--challenger') {
      if (raw === undefined || raw.startsWith('--')) {
        return { error: flag + ' requires a directory' };
      }
      out[flag === '--incumbent' ? 'incumbent' : 'challenger'] = raw;
      i += 1;
      continue;
    }

    if (flag === '--min-pairs' || flag === '--max-regressions') {
      const parsed = parseIntegerFlag(flag, raw, flag === '--min-pairs' ? 1 : 0);
      if (parsed.error !== undefined) {
        return parsed;
      }
      out[flag === '--min-pairs' ? 'minPairs' : 'maxRegressions'] = parsed.value;
      i += 1;
      continue;
    }

    if (flag === '--z') {
      const value = Number.parseFloat(raw);
      if (!Number.isFinite(value) || value <= 0) {
        return { error: '--z must be a positive number' };
      }
      out.z = value;
      i += 1;
      continue;
    }

    return { error: 'unknown flag: ' + flag };
  }

  if (out.incumbent === undefined || out.challenger === undefined) {
    return { error: '--incumbent and --challenger are required' };
  }
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. LOADING
// ─────────────────────────────────────────────────────────────────────────────

// A result file that parses to anything but an object cannot be a result, so it
// fails closed with its own path rather than surfacing as an unnamed error.
function readResultFile(resultPath) {
  let row;
  try {
    row = JSON.parse(fs.readFileSync(resultPath, 'utf8'));
    if (!isPlainObject(row)) {
      throw new Error('the file does not hold a JSON object');
    }
  } catch (error) {
    throw new Error('cannot read result file ' + resultPath + ': ' + error.message);
  }
  return row;
}

/**
 * Read a result directory's top-level result files.
 *
 * Only `*.result.json` files are read, so a case folder such as
 * `<scenario>-<leg>-artifacts/` that holds copied JSON cannot enter a
 * comparison, and the aggregates beside the per-sample results are skipped
 * because their entries are already counted one by one.
 *
 * @param {string} dir - Folder a benchmark run wrote its results into.
 * @returns {Object[]} The parsed single-result records, ordered by file name.
 * @throws {Error} When the folder or one of its result files cannot be read.
 */
function loadResults(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (error) {
    throw new Error('cannot read result directory ' + dir + ': ' + error.message);
  }

  const names = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(RESULT_SUFFIX))
    .map((entry) => entry.name)
    .sort();

  const results = [];
  for (const name of names) {
    const row = readResultFile(path.join(dir, name));
    if (isAggregate(row)) {
      continue;
    }
    results.push(row);
  }
  return results;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. PAIRING
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Match two runs scenario by scenario and sample by sample.
 *
 * A pair survives only when both sides were graded on the held-out split and
 * executed; every other pair and every row without a counterpart is set aside
 * and counted, so the verdict never rests on a silently smaller sample. An
 * identity difference is kept apart from the drops because the two runs then
 * measured different bytes or different keys, which no verdict may paper over.
 * A directory holding two legs of one scenario is reported too, because the
 * counterpart of such a row is ambiguous rather than merely dropped.
 *
 * @param {Object[]} incumbent - Results from the current hub version.
 * @param {Object[]} challenger - Results from the candidate hub version.
 * @returns {{pairs: Object[], mismatches: Object[], duplicates: Object[],
 *   dropped: number}} The comparable pairs, the identity refusals, the
 *   ambiguous scenario and sample keys, and the number of pairs and rows that
 *   did not enter the comparison.
 */
function pairResults(incumbent, challenger) {
  const duplicates = duplicateKeys(incumbent).concat(duplicateKeys(challenger));
  const challengerByKey = new Map();
  let dropped = 0;

  for (const row of challenger) {
    const key = pairKey(row);
    if (key === null || challengerByKey.has(key)) {
      dropped += 1;
      continue;
    }
    challengerByKey.set(key, row);
  }

  const matched = new Set();
  const pairs = [];
  const mismatches = [];

  for (const row of incumbent) {
    const key = pairKey(row);
    if (key === null || matched.has(key) || !challengerByKey.has(key)) {
      dropped += 1;
      continue;
    }

    matched.add(key);
    const counterpart = challengerByKey.get(key);
    if (!meetsComparisonFilter(row) || !meetsComparisonFilter(counterpart)) {
      dropped += 1;
      continue;
    }

    const fields = differingIdentityFields(row, counterpart);
    if (fields.length > 0) {
      mismatches.push({
        scenarioId: row.scenarioId,
        sampleIndex: sampleIndexOf(row),
        fields,
      });
      continue;
    }

    pairs.push({
      scenarioId: row.scenarioId,
      sampleIndex: sampleIndexOf(row),
      incumbent: row,
      challenger: counterpart,
    });
  }

  dropped += challengerByKey.size - matched.size;
  return { pairs, mismatches, duplicates, dropped };
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. METRIC AND COUNTS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Read the metric a family's outcome was designed to be compared on.
 *
 * Review and research outcomes score by how much of the sealed answer the run
 * found, so recall is the comparable number. A loop outcome scores by how far
 * its held-out check moved over the key's baseline, so its gain fraction is.
 *
 * @param {Object} outcome - The result's outcome record.
 * @returns {number} The family's primary metric value.
 * @throws {Error} On an unknown family or a metric that is not a finite number,
 *   so a malformed result fails closed instead of counting as a tie.
 */
function primaryMetric(outcome) {
  if (!isPlainObject(outcome) || !isPlainObject(outcome.metrics)) {
    throw new Error('outcome.metrics is required to compare a pair');
  }

  const metricName = FAMILY_PRIMARY_METRICS[outcome.family];
  if (metricName === undefined) {
    throw new Error('unsupported outcome family "' + String(outcome.family) + '"');
  }

  const value = outcome.metrics[metricName];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error('outcome.metrics.' + metricName + ' must be a finite number');
  }
  return value;
}

// A tie still enters the pair count because it was a compared pair, but it
// carries no evidence for either side in the sign test.
function scorePairs(pairs) {
  const counts = { pairs: pairs.length, b: 0, c: 0, ties: 0 };

  for (const pair of pairs) {
    const incumbentScore = primaryMetric(pair.incumbent.outcome);
    const challengerScore = primaryMetric(pair.challenger.outcome);
    if (challengerScore > incumbentScore) {
      counts.b += 1;
    } else if (challengerScore < incumbentScore) {
      counts.c += 1;
    } else {
      counts.ties += 1;
    }
  }
  return counts;
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. VERDICT
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Decide whether a challenger's win record justifies adopting it.
 *
 * A sample under the minimum pair count is inconclusive before either decisive
 * branch, so an adopt and a reject rest on the same amount of evidence. Above
 * it, adopt requires a Wilson lower bound above one half and no more
 * regressions than the cap, and reject requires the upper bound below one half,
 * or regressions over the cap while the challenger won nothing. Everything else
 * is inconclusive, which is a real answer: the sample did not settle the
 * question.
 *
 * @param {{pairs: number, b: number, c: number, ties: number}} counts - Pair counts.
 * @param {Object} [opts] - Decision thresholds.
 * @param {number} [opts.minPairs=12] - Fewest compared pairs a verdict may rest on.
 * @param {number} [opts.z=1.96] - Normal quantile for the interval.
 * @param {number} [opts.maxRegressions=0] - Most pairs the challenger may lose.
 * @returns {string} "adopt", "reject" or "inconclusive".
 */
function verdict(counts, opts = {}) {
  const minPairs = opts.minPairs === undefined ? DEFAULT_MIN_PAIRS : opts.minPairs;
  const z = opts.z === undefined ? DEFAULT_Z : opts.z;
  const maxRegressions = opts.maxRegressions === undefined
    ? DEFAULT_MAX_REGRESSIONS
    : opts.maxRegressions;

  if (counts.pairs < minPairs) {
    return INCONCLUSIVE;
  }

  const interval = wilsonInterval(counts.b, counts.b + counts.c, z);
  if (interval.lower > NULL_PROPORTION && counts.c <= maxRegressions) {
    return ADOPT;
  }
  if (interval.upper < NULL_PROPORTION || (counts.b === 0 && counts.c > maxRegressions)) {
    return REJECT;
  }
  return INCONCLUSIVE;
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. CLI
// ─────────────────────────────────────────────────────────────────────────────

function runCli(argv) {
  const args = parseArgs(argv);
  if (args.error !== undefined) {
    console.error('[compare-variants] ' + args.error);
    return EXIT_REFUSED;
  }

  let incumbent;
  let challenger;
  try {
    incumbent = loadResults(path.resolve(args.incumbent));
    challenger = loadResults(path.resolve(args.challenger));
  } catch (error) {
    console.error('[compare-variants] ' + error.message);
    return EXIT_FAILURE;
  }

  const paired = pairResults(incumbent, challenger);
  if (paired.duplicates.length > 0) {
    for (const duplicate of paired.duplicates) {
      console.error(
        '[compare-variants] scenario ' + duplicate.scenarioId + ' sample ' + duplicate.sampleIndex +
        ' appears in legs ' + duplicate.legs.join(' and ') +
        '; a result directory holds one leg, so the pair is ambiguous'
      );
    }
    return EXIT_REFUSED;
  }
  if (paired.mismatches.length > 0) {
    for (const mismatch of paired.mismatches) {
      console.error(
        '[compare-variants] scenario ' + mismatch.scenarioId + ' sample ' + mismatch.sampleIndex +
        ' differs in ' + mismatch.fields.join(', ') +
        '; the two runs did not measure the same question'
      );
    }
    return EXIT_REFUSED;
  }

  let counts;
  let interval;
  let decision;
  try {
    counts = scorePairs(paired.pairs);
    interval = wilsonInterval(counts.b, counts.b + counts.c, args.z);
    decision = verdict(counts, {
      minPairs: args.minPairs,
      z: args.z,
      maxRegressions: args.maxRegressions,
    });
  } catch (error) {
    console.error('[compare-variants] ' + error.message);
    return EXIT_FAILURE;
  }

  console.log(JSON.stringify({
    pairs: counts.pairs,
    b: counts.b,
    c: counts.c,
    ties: counts.ties,
    dropped: paired.dropped,
    interval: { lower: interval.lower, upper: interval.upper },
    verdict: decision,
  }, null, 2));
  return EXIT_OK;
}

function main() {
  process.exitCode = runCli(process.argv.slice(2));
}

if (require.main === module) {
  main();
}

// ─────────────────────────────────────────────────────────────────────────────
// 9. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  loadResults,
  pairResults,
  primaryMetric,
  verdict,
};
