// ───────────────────────────────────────────────────────────────────
// MODULE: Compiled-Route Resources
// ───────────────────────────────────────────────────────────────────
'use strict';

// Names the files a routed request needs, so an agent can read those and skip
// the hub's ROUTER.md. The list copies the picks of the ROUTER.md map and never
// the leaf manifest: a manifest holds everything a mode owns and leaves out the
// shared files a hub always loads. One pick is not copied: the files of a language
// that only a word such as "trust" or "config.json" brought in.
//
// The keyword map and the compiled mode are two separate choices, so they can
// disagree. A list is given only when it holds files of every chosen mode, and
// every other case returns null, which tells the caller to read ROUTER.md.

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('fs');
const path = require('path');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const SKILLS_ROOT = path.resolve(__dirname, '..', '..', 'skills');

const ROUTER_PARSER = path.join(SKILLS_ROOT, 'sk-code', 'sk-code-skilled', 'assets', 'scripts', 'router-replay-lib.cjs');
const INTENT_SCORER = path.join(SKILLS_ROOT, 'sk-doc', 'sk-create-skill', 'scripts', 'leaf-route-replay.cjs');
const ROUTER_CONTRACT = path.join(SKILLS_ROOT, 'sk-doc', 'sk-create-skill', 'scripts', 'lib', 'root-router-contract.cjs');

// The folder a hub shares between its packets. No mode owns it.
const SHARED_PREFIX = 'shared/';

// Intents that add the files of one language.
const LANGUAGE_INTENTS = ['JAVASCRIPT', 'TYPESCRIPT', 'PYTHON', 'SHELL', 'RUST'];

// Common words that hold a language keyword and never name the language. Only the
// letters listed are taken out, so a language beside them in a joined name stays. A
// word that is missing here costs a list and never a file, so keep it to common words.
const OTHER_WORDS = /\.?json|\.tsv|trust|robust|frustrat|(?:rusty|rustic)(?![a-z0-9_])/gi;

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Whether the picks hold a file of every chosen mode. The packet folder alone
 * does not answer that, because two modes can share one packet.
 *
 * @param {string} skillRoot - The hub folder.
 * @param {Object[]} targets - The targets of the compiled decision.
 * @param {string[]} picks - Hub-relative paths from the map.
 * @returns {boolean} True when each target owns at least one pick.
 */
function hasPickForEveryMode(skillRoot, targets, picks) {
  const manifest = JSON.parse(fs.readFileSync(path.join(skillRoot, 'leaf-manifest.json'), 'utf8'));
  return targets.every((target) => {
    const mode = manifest.modes.find((entry) => entry.workflowMode === target.workflowMode);
    return Boolean(mode) && mode.leaves.some((leaf) => picks.includes(`${target.packetId}/${leaf}`));
  });
}

/**
 * Whether a keyword stands in the prompt as a word of its own. The scorer also
 * finds `rust` in "robust" and `.js` in "config.json", and such a hit says nothing
 * about the task.
 *
 * @param {string} promptText - The routed prompt.
 * @param {string[]} keywords - The keywords of one intent.
 * @param {boolean} [isWhole] - True when a longer word that starts with the keyword
 *   does not count either. A plural and a version still do, as in "python3". False
 *   lets "debugging" count for `debug`, and closes file endings only.
 * @returns {boolean} True when at least one keyword is not part of a longer word.
 */
function hasOwnWord(promptText, keywords, isWhole = false) {
  return keywords.some((keyword) => {
    const literal = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // The scorer treats a hyphen and a space alike, so a hit it found must match here.
    const phrase = literal.replace(/[-\s]+/g, '[-\\s]+');
    const before = /^\p{L}/u.test(keyword) ? '(?<![\\p{L}\\p{N}])' : '';
    let after = '';
    if (/^\.[a-z0-9]+$/i.test(keyword)) after = '(?![\\p{L}\\p{N}])';
    else if (isWhole && /\p{L}$/u.test(keyword)) after = 's?(?!\\p{L})';
    return new RegExp(`${before}${phrase}${after}`, 'iu').test(promptText);
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The files the hub's ROUTER.md map picks for a routed prompt, as paths from the
 * repository root.
 *
 * @param {string} hubId - Hub id, which is also its folder under the skills root.
 * @param {string} promptText - The routed prompt.
 * @param {Object} route - The compiled decision for that prompt.
 * @returns {string[]|null} Repository paths, or null when ROUTER.md must be read.
 */
function resourcesForRoute(hubId, promptText, route) {
  if (!route || route.action !== 'route' || !Array.isArray(route.targets) || route.targets.length === 0) return null;

  // Loaded here, because a prompt without a route needs neither library. The two
  // read the same map and are combined on purpose: this parser reads a keyword that
  // holds a bracket, such as `#[napi]`, where the other one stops, and this scorer
  // treats a hyphen and a space alike, as the compiled engine does.
  const { declaredSurfaces, loadSurfaceRouter } = require(ROUTER_PARSER);
  const { scoreIntents, selectIntents } = require(INTENT_SCORER);
  const { isHubContainedPath } = require(ROUTER_CONTRACT);

  const skillRoot = path.join(SKILLS_ROOT, hubId);
  const router = loadSurfaceRouter(skillRoot);
  if (!router) return null;

  const prompt = String(promptText || '');
  // The surface comes from the chosen targets. The prompt text alone misses it
  // whenever no path or file type is named.
  const packets = [...new Set(route.targets.map((target) => target.packetId))];
  const surfacePackets = declaredSurfaces(skillRoot).map((surface) => surface.packet).filter(Boolean);
  const rowOf = (intent) => (router.resourceMap[intent] || []).filter((resource) => {
    const surface = surfacePackets.find((packet) => resource.startsWith(`${packet}/`));
    if (surface && !packets.includes(surface)) return false;
    // A hub with surfaces loads its assets later in the work, never at routing.
    return !(surfacePackets.length > 0 && resource.includes('/assets/'));
  });

  const signals = router.intentSignals;
  const isLanguage = ({ intent }) => LANGUAGE_INTENTS.includes(intent);
  // A language adds a whole set of files, so it is scored without the words that only
  // look like it, and before the selection, which takes an intent close to the top as
  // it is. Any other intent keeps every hit: `lint` inside "eslint" names the task.
  const languages = scoreIntents(prompt.replace(OTHER_WORDS, ' ').toLowerCase(), signals).filter(isLanguage);
  // "TypeScriptParser" names the language and "Wasim" does not, and the letters alone
  // cannot tell. ROUTER.md leaves that choice to the reader. A language without a
  // file on the chosen surface changes nothing, so it raises no doubt.
  const isNamed = ({ intent }) => hasOwnWord(prompt, signals[intent].keywords, true);
  if (languages.some((entry) => !isNamed(entry) && rowOf(entry.intent).length > 0)) return null;
  const named = languages.filter(isNamed).map(({ intent }) => intent);
  const scores = scoreIntents(prompt.toLowerCase(), signals)
    .filter((entry) => !isLanguage(entry) || named.includes(entry.intent));
  const topIntents = selectIntents(scores);
  if (topIntents.length === 0) return null;

  const isInChosenPacket = (resource) => packets.some((packet) => resource.startsWith(`${packet}/`));
  const picks = scores.flatMap(({ intent }) => {
    const row = rowOf(intent);
    if (topIntents.includes(intent)) return row;
    if (!named.includes(intent) && !hasOwnWord(prompt, signals[intent].keywords)) return [];
    // A prompt can hold a second task for a chosen packet or for the shared folder,
    // and its files must not drop out without a sign because the first task has more
    // words. A row that also serves another packet asks for more than the route
    // chose, so it stays out.
    const servesRoute = row.every((resource) => isInChosenPacket(resource) || resource.startsWith(SHARED_PREFIX));
    return servesRoute ? row : [];
  });
  // A mode without a pick means the map answered another question than the route.
  if (!hasPickForEveryMode(skillRoot, route.targets, picks)) return null;

  const always = router.defaultResourceSemantics === 'fallback-only' ? [] : router.defaultResource;
  const resources = [...new Set([...always, ...picks])];
  const isUsable = (resource) => isHubContainedPath(resource)
    && fs.statSync(path.join(skillRoot, resource), { throwIfNoEntry: false })?.isFile() === true;
  if (!resources.every(isUsable)) return null;
  return resources.map((resource) => `.skilled/skills/${hubId}/${resource}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = { resourcesForRoute };
