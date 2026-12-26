// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Setup
// ───────────────────────────────────────────────────────────────────
//
// The ordered steps that fit a factory to a repository. Each one looks at the
// real state first, so a setup that was stopped goes on where it stopped and a
// finished one asks nothing. A person confirms every file that lands in the
// checkout, and the merged commit is the only source the factory reads later.
// No command of the settings runs here, because nobody has approved them yet.

import { spawnSync } from 'node:child_process';
import {
  appendFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmdirSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, isAbsolute, join } from 'node:path';

import { checkApproval, digestOf } from '../lib/approval.js';
import { installerJobs } from '../lib/channel-setup.js';
import { BOT_ID_PATTERN, checkSpecFolder, definitionPath, parseDefinition } from '../lib/definition.js';
import { parsePrivateKey } from '../lib/github-app.js';
import { identityGuard } from '../lib/identity.js';
import { areJobsLoaded, FACTORY_ID, hasJobFiles, INSTALL_STEP_FAILED, readInstallRecord, runChecker } from '../lib/installer.js';
import { gitPins, transportArgs } from '../lib/pull-request.js';
import { readRepoConfig, repositoryIdentity } from '../lib/repo-config.js';
import { listSecrets, resolveSecret, setSecret } from '../lib/secrets.js';
import { outcomeExit, SETUP_EXIT } from '../lib/setup-steps.js';
import { PINNED_STATE_ROOT_ENV, STATE_DIR_MODE, userStateRoot } from '../lib/state-root.js';
import { prepareClone } from './clone-prep.js';
import { gitEnv, readCommit } from './commit-build.js';
import { acquireFactoryLock, factoryPaths, readFactoryJson } from './factory-state.js';
import { holdReason } from './feeder.js';
import { createGithubClient } from './github-client.js';
import { approveBot, approveProfile } from './person-verbs.js';
import { BOT_RULES, isPathEntry, loadProfile, parseProfile, profileApproved, profileLines, readCommittedProfile, refuseFileSecrets } from './profile.js';
import { proposeProfile } from './propose.js';

import type { SetupJobs } from '../lib/channel-setup.js';
import type { FirstRunIo, RecipeModule } from '../lib/first-run-setup.js';
import type { InstallerSeams } from '../lib/installer.js';
import type { Result } from '../lib/repo-config.js';
import type { RunOutcome, SetupStep } from '../lib/setup-steps.js';
import type { WorkPlace } from './commit-build.js';
import type { GithubClient } from './github-client.js';
import type { BotProfile, FactoryProfile, LoadedProfile, TrackerProfile } from './profile.js';
import type { ProfileProposal } from './propose.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The scope of the setup record these steps are kept under. */
export const FACTORY_SCOPE = 'factory';

/** Every use of the vault goes through here, because a test may not reach the login keychain. */
export interface SetupVault {
  list: typeof listSecrets;
  read: typeof resolveSecret;
  set: typeof setSecret;
}

/** One setup of a factory. The fields after `botId` are for tests. */
export interface FactorySetupOptions {
  /** The person's checkout, never the clone. */
  checkoutRoot: string;
  /** The Skilled tree the host runs its own programs from. */
  skilledTree: string;
  env: NodeJS.ProcessEnv;
  io: Pick<FirstRunIo, 'out' | 'confirm' | 'ask' | 'promptSecret'>;
  /** Who a stored secret is attributed to. */
  actor: string | null;
  /** One more bot to make beside the ones in the settings. */
  botId?: string;
  checker?: typeof runChecker;
  vault?: SetupVault;
  github?: Pick<GithubClient, 'withReadToken'>;
  /** Replaces the address of the repository, for the fetch and the clone. */
  fetchUrl?: string;
  /** The scheduler and the folder of its job files. The ones of this host when absent. */
  installer?: Partial<InstallerSeams>;
}

type Fields = Record<string, unknown>;

/** The settings file of the checkout. */
interface Settings {
  text: string;
  fields: Fields;
  loaded: LoadedProfile;
}

/** One bot to make. */
interface NewBot {
  botId: string;
  rule: BotProfile['rule'];
  chores: string[];
  /** The folder of its recipe, or null when its file is already there. */
  recipe: string | null;
}

interface CheckoutWrite {
  path: string;
  text: string;
}

const recipes = createRequire(import.meta.url)('../../scripts/recipe-instantiate.cjs') as RecipeModule & { VALUE_PATTERN: RegExp };

const SETTINGS_FILE = 'bots/factory.json';
const SPEC_FILE = 'spec.md';
const TRACK_TEXT = '# Factory tickets\n\nThe software factory keeps one packet in this folder for each ticket and chore it works on.\n';
const DEFAULT_KEY_SECRET = 'github-app-key';
const UPKEEP_RECIPE = 'factory-upkeep';

/** What the shipped upkeep recipe explains to its bot. It ends any other chore as blocked. */
const SHIPPED_CHORES = ['dead-code', 'missing-tests', 'stale-docs', 'lint-debt'];
const RULE_STOPS: Partial<Record<BotProfile['rule'], BotProfile['stops']>> = { ticket: ['plan'], fix: ['protected-path'] };

/** GitHub makes a label that is not there yet, so these need no question. */
const GITHUB_STATES = { working: 'factory:working', waiting: 'factory:waiting', review: 'factory:review', failed: 'factory:failed', done: 'factory:done' };
const CLICKUP_STATES = { working: 'in progress', waiting: 'waiting', review: 'in review', failed: 'failed', done: 'complete' };

const CLONE_RUN_ID = 'setup-clone';
const GIT_TIMEOUT_MS = 600_000;
const DETAIL_MAX = 300;

/** The words that say something broke and may go well later. Every other one is a decision. */
const FAILURES = new Set([
  'clone-failed', 'fetch-failed', 'reset-failed', 'baseline-failed', 'baseline-missing', 'config-unreadable',
  'github-auth', 'github-permission-missing', 'github-unavailable', 'secret-store-unreadable', 'secret-write-dropped',
  'setup-record-malformed', 'setup-busy', 'questions-unreadable', 'factory-check-failed', INSTALL_STEP_FAILED,
]);

// Ends a step from any depth. Every step turns it into its own state.
class SetupStop extends Error {
  constructor(readonly state: 'failed' | 'waiting', readonly detail: string) {
    super(detail);
    this.name = 'SetupStop';
  }
}

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

function fail(reason: string, detail?: string): never {
  throw new SetupStop('failed', detail === undefined ? reason : `${reason}: ${detail}`);
}

function wait(detail: string): never {
  throw new SetupStop('waiting', detail);
}

function take<T>(result: Result<T>): T {
  return result.ok ? result.value : fail(result.reason, result.detail);
}

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const listOf = (text: string): string[] => text.split(',').map((entry) => entry.trim()).filter((entry) => entry !== '');

/** Read one line. An empty one means the fallback, and without a fallback the setup waits. */
async function ask(options: FactorySetupOptions, question: string, fallback?: string): Promise<string> {
  const answer = ((await options.io.ask(fallback ? `${question} [${fallback}]: ` : `${question}: `)) ?? '').trim();
  if (answer !== '') return answer;
  return fallback ?? wait(`answer-missing: ${question}`);
}

async function confirm(options: FactorySetupOptions, commands: string[]): Promise<void> {
  if (!(await options.io.confirm(commands))) wait('setup-waiting');
}

/** Git in the person's checkout. Git's own variables could lead it to another repository. */
function checkoutGit(options: FactorySetupOptions, ...args: string[]): { answer: string | null; words: string } {
  const env = Object.fromEntries(Object.entries(options.env).filter(([key]) => !key.startsWith('GIT_')));
  const run = spawnSync('git', ['-C', options.checkoutRoot, '-c', 'core.fsmonitor=false', ...args], {
    env, encoding: 'utf8', timeout: GIT_TIMEOUT_MS, stdio: ['ignore', 'pipe', 'pipe'],
  });
  return { answer: run.status === 0 ? run.stdout : null, words: lastWords(run.error?.message ?? run.stderr) };
}

const lastWords = (text: string): string => (text.trim().split('\n').at(-1) ?? '').slice(-DETAIL_MAX);

/** The absolute path of a file in the checkout. A link on the way would carry a write out of it. */
function checkoutPath(options: FactorySetupOptions, path: string): string {
  let place = options.checkoutRoot;
  for (const segment of path.split('/')) {
    place = join(place, segment);
    if (lstatSync(place, { throwIfNoEntry: false })?.isSymbolicLink()) fail('path-outside', `${place} is a link`);
  }
  return place;
}

/** Write a file whole, so a kill leaves the old one or the new one. */
function writeWhole(path: string, text: string): void {
  const partial = `${path}.partial`;
  mkdirSync(dirname(path), { recursive: true });
  rmSync(partial, { force: true });
  writeFileSync(partial, text, { flag: 'wx' });
  renameSync(partial, path);
}

/** The state folder of a repository, the same one the factory works out from the origin remote. */
function placeOf(options: FactorySetupOptions, repository: FactoryProfile['repository']): Pick<LoadedProfile, 'paths' | 'identity'> {
  const identity = `${repository.owner}/${repository.name}`.toLowerCase();
  const root = join(userStateRoot({ stateRoot: null }, { ...options.env, [PINNED_STATE_ROOT_ENV]: undefined }), 'factory', identity);
  // The bot body names a file in there, and a recipe takes no other characters.
  if (!recipes.VALUE_PATTERN.test(root)) fail('state-path-unsafe', root);
  return { paths: factoryPaths(root), identity };
}

function parseSettings(options: FactorySetupOptions, fields: Fields): LoadedProfile {
  // A path of one host has no place in a file that every host reads.
  if (Object.hasOwn(fields, 'clone')) fail('unknown-key', 'clone');
  const { repository } = take(parseProfile(fields, options.checkoutRoot));
  const place = placeOf(options, repository);
  return { profile: take(parseProfile(fields, place.paths.clone)), ...place };
}

/** The settings of the checkout as they are on disk, or null when there are none. */
function readSettings(options: FactorySetupOptions): Settings | null {
  const path = checkoutPath(options, SETTINGS_FILE);
  if (!existsSync(path)) return null;
  let text = '';
  let fields: unknown = null;
  try {
    text = readFileSync(path, 'utf8');
    fields = JSON.parse(text);
  } catch {
    // A file that does not read is a person's to repair, and never replaced by a proposal.
  }
  if (!isFields(fields)) return fail('profile-unreadable', SETTINGS_FILE);
  const loaded = parseSettings(options, fields);

  const env = Object.fromEntries(Object.entries(options.env).filter(([key]) => key !== 'GITHUB_REPOSITORY' && !key.startsWith('GIT_')));
  const origin = repositoryIdentity.currentRepository({ root: options.checkoutRoot, env }).identity;
  if (origin === null) fail('factory-remote-missing', `${options.checkoutRoot} has no origin remote`);
  if (origin.toLowerCase() !== loaded.identity) fail('repository-mismatch', `the settings name ${loaded.identity} and the origin remote ${origin}`);
  return { text, fields, loaded };
}

/** The settings a later step works with. The first step made sure of them. */
function needSettings(options: FactorySetupOptions): Settings {
  return readSettings(options) ?? fail('profile-missing', SETTINGS_FILE);
}

function vaultOf(options: FactorySetupOptions): SetupVault {
  return options.vault ?? { list: listSecrets, read: resolveSecret, set: setSecret };
}

/** One step. `check` names what is missing, or null, and `apply` gives a word on what it did. */
function setupStep(
  options: FactorySetupOptions,
  id: string,
  parts: { commands: () => string[]; check: (settings: Settings | null) => string | null; apply: () => Promise<string | null> },
): SetupStep {
  return {
    id,
    commands: () => {
      try {
        return parts.commands();
      } catch (error: unknown) {
        // The check already names what is wrong with the settings.
        if (error instanceof SetupStop) return [];
        throw error;
      }
    },
    check: async () => {
      try {
        const missing = parts.check(readSettings(options));
        return missing === null ? { state: 'done', detail: null } : { state: 'missing', detail: missing };
      } catch (error: unknown) {
        if (error instanceof SetupStop) return { state: 'failed', detail: error.detail };
        throw error;
      }
    },
    apply: async () => {
      try {
        return { state: 'done', detail: await parts.apply(), undo: null };
      } catch (error: unknown) {
        if (error instanceof SetupStop) return { state: error.state, detail: error.detail };
        throw error;
      }
    },
  };
}

// ───────────────────────────────────────────────────────────────────
// 3. PROFILE
// ───────────────────────────────────────────────────────────────────

function botEntry(rule: BotProfile['rule'], chores: string[]): Fields {
  const stops = RULE_STOPS[rule];
  return { rule, ...(stops === undefined ? {} : { stops }), ...(chores.length === 0 ? {} : { chores }) };
}

function defaultBots(hasLint: boolean): Fields {
  const chores = SHIPPED_CHORES.filter((slug) => hasLint || slug !== 'lint-debt');
  return {
    'factory-ticket': botEntry('ticket', []),
    'factory-review': botEntry('review', []),
    'factory-fix': botEntry('fix', []),
    [UPKEEP_RECIPE]: botEntry('upkeep', chores),
  };
}

function hasWorkflow(checkout: string): boolean {
  try {
    return readdirSync(join(checkout, '.github', 'workflows')).some((name) => /\.ya?ml$/.test(name));
  } catch {
    return false;
  }
}

async function askTracker(options: FactorySetupOptions, kind: TrackerProfile['kind'], repository: string): Promise<Fields> {
  if (kind === 'github') {
    return {
      kind,
      scope: repository,
      triggerState: await ask(options, 'Label that starts a ticket', 'factory'),
      states: GITHUB_STATES,
      allowedAuthors: listOf(await ask(options, 'Allowed authors, GitHub logins separated by commas')),
    };
  }
  const scope = await ask(options, 'ClickUp list id');
  const triggerState = await ask(options, 'ClickUp status that starts a ticket');
  const states: Record<string, string> = {};
  // ClickUp refuses a status its list does not have, so each one has to be named.
  for (const [state, name] of Object.entries(CLICKUP_STATES)) states[state] = await ask(options, `Status of the list for a ticket that is ${state}`, name);
  return {
    kind,
    scope,
    triggerState,
    states,
    allowedAuthors: listOf(await ask(options, 'ClickUp user ids that may start a ticket, separated by commas')),
    tokenSecret: await ask(options, 'Name to store the ClickUp token under', 'clickup-token'),
  };
}

async function askTrackers(options: FactorySetupOptions, repository: string): Promise<Fields[]> {
  const answer = await ask(options, 'Tracker, github, clickup or both', 'github');
  if (answer !== 'github' && answer !== 'clickup' && answer !== 'both') return wait(`answer-unknown: ${answer} is no tracker`);
  const trackers: Fields[] = [];
  for (const kind of ['github', 'clickup'] as const) {
    if (answer === kind || answer === 'both') trackers.push(await askTracker(options, kind, repository));
  }
  return trackers;
}

async function askIdentity(options: FactorySetupOptions): Promise<Fields> {
  const appId = await ask(options, 'App id of the GitHub App');
  return {
    appId: /^\d+$/.test(appId) ? Number(appId) : appId,
    installationId: Number(await ask(options, 'Installation id of the GitHub App')),
    keySecret: DEFAULT_KEY_SECRET,
  };
}

/** The proposal, for the manifest a person picks when more than one fits. */
async function pickProposal(options: FactorySetupOptions): Promise<{ proposal: ProfileProposal; isSetupUnknown: boolean }> {
  const { checkoutRoot, env, io } = options;
  const read = (chosen?: string): ProfileProposal => {
    const proposal = proposeProfile(checkoutRoot, env, chosen);
    // The clone already has the file, so a new proposal would compete with the merged one.
    if (!proposal.ok && proposal.reason === 'missing') fail('profile-merged', `the base branch already holds ${SETTINGS_FILE}, so pull it into this checkout`);
    return take(proposal);
  };
  const proposal = read();
  const { matches } = proposal;
  if (matches.length < 2) return { proposal, isSetupUnknown: matches[0]?.setupUnknown === true };
  io.out('bots: these manifests name a way to run the tests:');
  for (const { manifest, commands } of matches) io.out(`  ${manifest}: ${commands.test}`);
  const answer = await ask(options, 'Manifest', matches[0].manifest);
  const match = matches.find(({ manifest }) => manifest === answer);
  if (match === undefined) return wait(`answer-unknown: ${answer} is none of the manifests`);
  return { proposal: read(match.manifest), isSetupUnknown: match.setupUnknown };
}

async function askCommands(options: FactorySetupOptions, proposed: unknown, isSetupUnknown: boolean): Promise<Fields> {
  const commands = isFields(proposed) ? { ...proposed } : {};
  if (commands.test === undefined) {
    const test = await ask(options, 'Command that runs the tests', '');
    if (test === '') fail('test-command-missing', 'no manifest names one, and the factory publishes nothing without tests');
    commands.test = test;
  }
  if (isSetupUnknown) {
    const setup = await ask(options, 'Command that installs the dependencies, or none', 'none');
    if (setup !== 'none') commands.setup = setup;
  }
  options.io.out(`bots: the factory runs the tests with: ${String(commands.test)}`);
  options.io.out('bots: a test that opens a local port cannot pass in the Codex sandbox, so leave such tests out of this command');
  return commands;
}

async function askPaths(options: FactorySetupOptions, proposal: ProfileProposal): Promise<string[]> {
  const { allowedPaths } = proposal.profile;
  const proposed = Array.isArray(allowedPaths) ? allowedPaths.map(String) : [];
  options.io.out(`bots: a bot may change these paths and its own packets: ${proposed.join(', ') || 'none yet'}`);
  if (proposal.rootCode.length > 0) options.io.out(`bots: these files lie in the root and are not on the list: ${proposal.rootCode.join(', ')}`);
  const paths = listOf(await ask(options, 'Allowed paths, a folder ends in / and commas separate them', proposed.join(', ')));
  if (paths.length === 0) wait('allowed-paths-missing: the factory needs at least one path a bot may change');
  const wrong = paths.find((path) => !isPathEntry(path));
  return wrong === undefined ? paths : wait(`answer-unknown: ${wrong} is no path from the root of the repository`);
}

/** The feeder refuses a profile whose questions end on another day than the ones of the bots runtime. */
function matchQuestionDays(options: FactorySetupOptions, limits: unknown): Fields {
  const { expiryDays } = take(readRepoConfig(options.checkoutRoot)).needsYou;
  return { ...(isFields(limits) ? limits : {}), questionDays: expiryDays };
}

async function writeProfile(options: FactorySetupOptions): Promise<string> {
  const { io, checkoutRoot } = options;
  const present = readSettings(options);
  if (present !== null) return `found ${SETTINGS_FILE}`;
  const { proposal, isSetupUnknown } = await pickProposal(options);
  if (!hasWorkflow(checkoutRoot)) fail('ci-missing', 'no workflow in .github/workflows, and CI is the only proof of a pull request');

  const { profile } = proposal;
  const repository = profile.repository as FactoryProfile['repository'];
  const commands = await askCommands(options, profile.commands, isSetupUnknown);
  const fields: Fields = {
    ...profile,
    base: profile.base ?? await ask(options, 'Branch the pull requests target', 'main'),
    commands,
    trackers: profile.trackers ?? await askTrackers(options, `${repository.owner}/${repository.name}`),
    allowedPaths: await askPaths(options, proposal),
    limits: matchQuestionDays(options, profile.limits),
    bots: profile.bots ?? defaultBots(commands.lint !== undefined),
    identity: profile.identity ?? await askIdentity(options),
  };
  const { paths } = parseSettings(options, fields);
  if (proposal.oldClone !== null) io.out(`bots: the factory moves from ${proposal.oldClone} to ${paths.clone}`);
  io.out('bots: factory commits are unsigned, so where the base branch demands signed commits only a person with the bypass right can merge them');

  const text = `${JSON.stringify(fields, null, 2)}\n`;
  const place = checkoutPath(options, SETTINGS_FILE);
  io.out(`bots: ${SETTINGS_FILE} will read:`);
  for (const line of text.trimEnd().split('\n')) io.out(line);
  await confirm(options, [`write ${SETTINGS_FILE}`]);
  writeWhole(place, text);
  return `wrote ${SETTINGS_FILE}`;
}

function profileStep(options: FactorySetupOptions): SetupStep {
  return setupStep(options, 'profile', {
    commands: () => [`write ${SETTINGS_FILE}`],
    check: (settings) => (settings === null ? `no ${SETTINGS_FILE}` : null),
    apply: () => writeProfile(options),
  });
}

// ───────────────────────────────────────────────────────────────────
// 4. BOTS
// ───────────────────────────────────────────────────────────────────

const botFile = (botId: string): string => `bots/${botId}/BOT.md`;
const shippedRecipe = (name: string): string => join(recipes.RECIPES_DIR, name);

/** Refuse a definition that would undo what the shared launcher locks, or run a command outside the sandbox. */
function refuseUnlocked(botId: string, text: string): void {
  const parsed = parseDefinition(text);
  if (!parsed.ok) return fail('definition-invalid', `${botId}: ${parsed.reason} ${parsed.detail ?? ''}`.trimEnd());
  const definition = parsed.value;
  const { posture, runtime } = definition;
  const unlocked: ReadonlyArray<readonly [key: string, isSet: boolean]> = [
    ['delegate', definition.delegate !== undefined],
    ['runtime', runtime.kind !== 'cli-codex' && runtime.kind !== 'cli-claude-code'],
    ['sandbox', posture.sandbox !== 'read-only' && !(posture.sandbox === 'workspace-write' && runtime.kind === 'cli-codex')],
    ['apps', posture.apps !== null],
    ['secrets', posture.secrets !== null],
    ['browser', definition.browser === true],
    ['egress', definition.egress !== undefined],
    ['precheck', definition.precheck !== null],
    ['postcheck', definition.postcheck !== null],
    ['deliver', definition.pullRequest !== undefined],
    ['locked_start: false', !definition.lockedStart],
  ];
  const key = unlocked.find(([, isSet]) => isSet)?.[0];
  if (key !== undefined) fail('launch-unlocked', `${botId} may not have this ${key}`);
}

/** The folder of the recipe a person names, a shipped name or an absolute path. */
function recipeFolder(answer: string): string {
  if (!isAbsolute(answer)) {
    return BOT_ID_PATTERN.test(answer) ? shippedRecipe(answer) : fail('recipe-unknown', `${answer} is neither a recipe name nor an absolute path`);
  }
  const folder = answer.replace(/\/+$/, '');
  const isLink = lstatSync(folder, { throwIfNoEntry: false })?.isSymbolicLink() === true;
  if (isLink || folder.split('/').includes('..')) fail('recipe-path-invalid', `${answer} is a link or leads up`);
  return folder;
}

const isUpkeepRecipe = (folder: string): boolean => existsSync(folder) && realpathSync(folder) === realpathSync(shippedRecipe(UPKEEP_RECIPE));

/** Fill the recipe of a bot and refuse what may not be written. */
function fillBot(bot: NewBot, folder: string, { paths, profile }: LoadedProfile): string {
  const recipe = recipes.loadRecipe(dirname(folder), basename(folder));
  if (!recipe.ok) return fail(recipe.reason, `${folder}: ${recipe.detail}`);
  const known: Record<string, string> = { bot_id: bot.botId, job_file: paths.currentJob, spec_folder: profile.specTrack };
  const values = Object.fromEntries(Object.entries(known).filter(([name]) => recipe.value.parameters.some((parameter) => parameter.name === name)));
  const filled = recipes.fillRecipe(recipe.value, values);
  if (!filled.ok) return fail(filled.reason, `${folder}: ${filled.detail}`);
  const chore = isUpkeepRecipe(folder) ? bot.chores.find((slug) => !SHIPPED_CHORES.includes(slug)) : undefined;
  if (chore !== undefined) {
    fail('chore-unknown', `${chore}. The shipped recipe knows ${SHIPPED_CHORES.join(', ')}. For another chore copy ${folder}, explain the chore in bot.txt and run setup factory ${bot.botId} with the path of the copy`);
  }
  refuseUnlocked(bot.botId, filled.value.text);
  return filled.value.text;
}

/** Ask what one more bot is made of. */
async function askBot(options: FactorySetupOptions, botId: string, { profile }: LoadedProfile): Promise<NewBot> {
  if (!BOT_ID_PATTERN.test(botId)) fail('bot-id-invalid', botId);
  const hasFile = existsSync(checkoutPath(options, botFile(botId)));
  const recipe = hasFile ? null : recipeFolder(await ask(options, 'Recipe, a shipped name or the absolute path of a recipe folder', UPKEEP_RECIPE));
  const listed = Object.hasOwn(profile.bots, botId) ? profile.bots[botId] : undefined;
  if (listed !== undefined) return { botId, rule: listed.rule, chores: listed.chores, recipe };

  const suggested = BOT_RULES.find((rule) => recipe !== null && basename(recipe) === `factory-${rule}`) ?? 'upkeep';
  const answer = await ask(options, `Rule, one of ${BOT_RULES.join(', ')}`, suggested);
  const rule = BOT_RULES.find((name) => name === answer) ?? wait(`answer-unknown: ${answer} is no rule`);
  const taken = Object.entries(profile.bots).find(([, bot]) => rule !== 'upkeep' && bot.rule === rule);
  if (taken !== undefined) fail('factory-rule-taken', `${taken[0]} already works under the rule ${rule}`);
  const chores = rule === 'upkeep' ? listOf(await ask(options, 'Chores, separated by commas')) : [];
  return { botId, rule, chores, recipe };
}

/** Write one filled bot and take it away again when the definition checker refuses it. */
function writeBot(options: FactorySetupOptions, botId: string, write: CheckoutWrite): void {
  const place = checkoutPath(options, write.path);
  if (existsSync(place)) fail('bot-exists', write.path);
  writeWhole(place, write.text);
  const checked = (options.checker ?? runChecker)(options.checkoutRoot, options.env, botId);
  if (checked.exitCode === 0) return;
  // A file left behind would read as a finished bot in the next run.
  rmSync(place);
  try {
    rmdirSync(dirname(place));
  } catch {
    // The person keeps other files in the folder.
  }
  const failures = checked.lines.filter((line) => line.startsWith('FAIL'));
  fail('checker-failed', failures.join('; ') || `${botId} ended with ${checked.exitCode}`);
}

function missingBots(options: FactorySetupOptions, { profile }: LoadedProfile): string[] {
  return Object.keys(profile.bots).filter((botId) => !existsSync(checkoutPath(options, botFile(botId))));
}

async function writeBots(options: FactorySetupOptions): Promise<string> {
  const { checkoutRoot, io, botId: extra } = options;
  const { fields, loaded } = needSettings(options);
  const { profile } = loaded;
  const missing = missingBots(options, loaded);
  const isNew = extra !== undefined && !Object.hasOwn(profile.bots, extra);

  const bots = missing.filter((botId) => botId !== extra).map((botId): NewBot => {
    const { rule, chores } = profile.bots[botId];
    return { botId, rule, chores, recipe: shippedRecipe(`factory-${rule}`) };
  });
  if (extra !== undefined && (isNew || missing.includes(extra))) bots.push(await askBot(options, extra, loaded));

  // Everything is filled and judged before the question, so a refusal leaves the checkout as it was.
  const writes = new Map<string, CheckoutWrite>();
  for (const bot of bots) {
    const path = botFile(bot.botId);
    if (bot.recipe === null) refuseUnlocked(bot.botId, readFileSync(checkoutPath(options, path), 'utf8'));
    else writes.set(bot.botId, { path, text: fillBot(bot, bot.recipe, loaded) });
  }
  const track = `${profile.specTrack}/${SPEC_FILE}`;
  const trackPlace = checkSpecFolder(checkoutRoot, profile.specTrack).ok ? null : checkoutPath(options, track);
  let settingsText: string | null = null;
  const added = bots.find(({ botId }) => isNew && botId === extra);
  if (added !== undefined) {
    const entry = botEntry(added.rule, added.chores);
    const next = { ...fields, bots: { ...(fields.bots as Fields), [added.botId]: entry } };
    parseSettings(options, next);
    settingsText = `${JSON.stringify(next, null, 2)}\n`;
    io.out(`bots: ${SETTINGS_FILE} gets the bot ${added.botId}: ${JSON.stringify(entry)}`);
  }

  const files = [...(trackPlace === null ? [] : [track]), ...[...writes.values()].map(({ path }) => path), ...(settingsText === null ? [] : [SETTINGS_FILE])];
  await confirm(options, files.map((path) => `write ${path}`));
  // The folder comes first, because the checker refuses a bot whose spec folder is not there.
  if (trackPlace !== null) writeWhole(trackPlace, TRACK_TEXT);
  for (const [botId, write] of writes) writeBot(options, botId, write);
  // The entry comes last. A kill before it leaves a file that the next run of the same command finds.
  if (settingsText !== null) writeWhole(checkoutPath(options, SETTINGS_FILE), settingsText);
  return `wrote ${files.join(', ')}`;
}

function botsStep(options: FactorySetupOptions): SetupStep {
  return setupStep(options, 'bots', {
    commands: () => ['write bots/<bot-id>/BOT.md for each bot of the settings'],
    check: (settings) => {
      if (settings === null) return `waits for ${SETTINGS_FILE}`;
      const { loaded } = settings;
      const track = checkSpecFolder(options.checkoutRoot, loaded.profile.specTrack);
      if (!track.ok) return track.detail ?? track.reason;
      if (options.botId !== undefined && !Object.hasOwn(loaded.profile.bots, options.botId)) return `${options.botId} is not in ${SETTINGS_FILE}`;
      const missing = missingBots(options, loaded);
      return missing.length === 0 ? null : `no BOT.md for ${missing.join(', ')}`;
    },
    apply: () => writeBots(options),
  });
}

// ───────────────────────────────────────────────────────────────────
// 5. SECRETS
// ───────────────────────────────────────────────────────────────────

/** The names of the settings with no value yet. Stops at one whose value lies in a file. */
function missingSecrets(options: FactorySetupOptions, loaded: LoadedProfile): string[] {
  const { list } = vaultOf(options);
  take(refuseFileSecrets(loaded, list));
  const stored = new Set(take(list(loaded.paths.botsState, loaded.identity)).map(({ name }) => name));
  const { identity, trackers, design } = loaded.profile;
  const names = [identity.keySecret, ...trackers.map(({ tokenSecret }) => tokenSecret), design?.tokenSecret ?? null];
  return [...new Set(names.filter((name) => name !== null))].filter((name) => !stored.has(name));
}

async function storeSecrets(options: FactorySetupOptions): Promise<string> {
  const { io, env, actor, checkoutRoot } = options;
  const { loaded } = needSettings(options);
  const { paths, identity, profile } = loaded;
  const inFile = refuseFileSecrets(loaded, vaultOf(options).list);
  if (!inFile.ok && inFile.reason === 'secret-in-file') {
    io.out('bots: a sandboxed bot can read a value in a file. Remove it, then run this setup again:');
    io.out(`  SKILLED_BOTS_STATE_ROOT=${shellWord(paths.botsState)} node .skilled/bin/bots.cjs secret forget ${inFile.detail ?? ''} --repo ${shellWord(checkoutRoot)}`);
  }
  const names = missingSecrets(options, loaded);
  for (const name of names) {
    const isKey = name === profile.identity.keySecret;
    if (isKey) {
      io.out('bots: the App key is asked for as one line. This prints it from the downloaded key file:');
      io.out("  openssl rsa -in <key file> -outform DER | base64 | tr -d '\\n'");
    }
    const value = await io.promptSecret(name);
    if (value === null || value.trim() === '') wait(`secret-missing: ${name}`);
    // Pasting the whole file gives its first line only, and nothing would notice before the clone.
    if (isKey) take(parsePrivateKey(value));
    const stored = vaultOf(options).set({ stateRoot: paths.botsState, identity, name, value, store: 'keychain', setBy: actor, env });
    // The store itself would point to its file backend, which the factory refuses.
    if (!stored.ok && stored.reason === 'secret-keychain-unavailable') fail(stored.reason, 'this host has no login keychain, and the factory takes no secret from a file');
    const { warning } = take(stored);
    if (warning !== null) io.out(warning);
    if (isKey) io.out('bots: the App key is stored, so delete the downloaded key file');
  }
  return `stored ${names.join(', ')}`;
}

function secretsStep(options: FactorySetupOptions): SetupStep {
  return setupStep(options, 'secrets', {
    commands: () => missingSecrets(options, needSettings(options).loaded).map((name) => `store ${name} in the login keychain`),
    check: (settings) => {
      if (settings === null) return `waits for ${SETTINGS_FILE}`;
      const missing = missingSecrets(options, settings.loaded);
      return missing.length === 0 ? null : `not stored: ${missing.join(', ')}`;
    },
    apply: () => storeSecrets(options),
  });
}

// ───────────────────────────────────────────────────────────────────
// 6. MERGE
// ───────────────────────────────────────────────────────────────────

const baseRef = (profile: FactoryProfile): string => `refs/remotes/origin/${profile.base}`;
const shellWord = (text: string): string => (/^[\w./-]+$/.test(text) ? text : `'${text.replaceAll("'", `'\\''`)}'`);

/** What the base branch, as this checkout last saw it, does not hold yet. */
function notOnBase(options: FactorySetupOptions, { text, loaded: { profile } }: Settings): string[] {
  const ref = baseRef(profile);
  const isMissing = (path: string): boolean => checkoutGit(options, 'cat-file', '-e', `${ref}:${path}`).answer === null;
  const others = [...Object.keys(profile.bots).map(botFile), `${profile.specTrack}/${SPEC_FILE}`].filter(isMissing);
  // An edit that is not merged yet would otherwise pass for the settings the factory runs with.
  return checkoutGit(options, 'cat-file', 'blob', `${ref}:${SETTINGS_FILE}`).answer === text ? others : [SETTINGS_FILE, ...others];
}

/** Whether a pull alone brings what the base branch lacks here: none of it was changed in this checkout, and the checkout is only behind. */
function isOnlyBehind(options: FactorySetupOptions, profile: FactoryProfile, missing: readonly string[]): boolean {
  // An ignored or untracked file is a change too, whatever the person's own git settings hide.
  const changed = checkoutGit(options, 'status', '--porcelain', '--untracked-files=all', '--ignored', '--', ...missing).answer;
  const counts = checkoutGit(options, 'rev-list', '--left-right', '--count', `HEAD...${baseRef(profile)}`).answer;
  return changed === '' && counts !== null && /^0\t[1-9]/.test(counts);
}

function mergeCommands(options: FactorySetupOptions, settings: Settings): string[] {
  const { profile } = settings.loaded;
  if (isOnlyBehind(options, profile, notOnBase(options, settings))) return [`git pull --ff-only origin ${shellWord(profile.base)}`];
  return [
    `git add bots/ ${shellWord(`${profile.specTrack}/`)}`,
    "git commit -m 'chore: add the software factory settings'",
    'git push',
  ];
}

async function awaitMerge(options: FactorySetupOptions): Promise<string> {
  const { io, fetchUrl } = options;
  const settings = needSettings(options);
  const { base } = settings.loaded.profile;
  const fetched = checkoutGit(options, 'fetch', '--quiet', '--no-tags', fetchUrl ?? 'origin', `+refs/heads/${base}:${baseRef(settings.loaded.profile)}`);
  if (fetched.answer === null) io.out(`bots: git fetch failed, so the last known state of ${base} counts: ${fetched.words}`);
  const missing = notOnBase(options, settings);
  if (missing.length === 0) return `${base} holds the settings`;
  io.out(isOnlyBehind(options, settings.loaded.profile, missing)
    ? `bots: this checkout is behind ${base}, so pull it and run this setup again:`
    : `bots: commit the new files on a branch, merge it to ${base} and run this setup again:`);
  for (const command of mergeCommands(options, settings)) io.out(`  ${command}`);
  return wait(`factory-not-on-base: ${missing.join(', ')}`);
}

function mergeStep(options: FactorySetupOptions): SetupStep {
  return setupStep(options, 'merge', {
    commands: () => mergeCommands(options, needSettings(options)),
    check: (settings) => {
      if (settings === null) return `waits for ${SETTINGS_FILE}`;
      const missing = notOnBase(options, settings);
      return missing.length === 0 ? null : `factory-not-on-base: ${missing.join(', ')}`;
    },
    apply: () => awaitMerge(options),
  });
}

// ───────────────────────────────────────────────────────────────────
// 7. CLONE
// ───────────────────────────────────────────────────────────────────

function cloneGit(place: WorkPlace, cwd: string, args: readonly string[], allowFileTransport = false): string | null {
  const run = spawnSync('git', [...gitPins(allowFileTransport), ...args], { cwd, env: gitEnv(place), encoding: 'utf8', timeout: GIT_TIMEOUT_MS });
  return run.status === 0 ? null : lastWords(run.error?.message ?? run.stderr) || `git ended with ${String(run.status)}`;
}

/** Why the clone still has to be made or moved, or null when it stands on the merged commit or on a later one. */
function cloneBehind(options: FactorySetupOptions, loaded: LoadedProfile): string | null {
  const { paths, identity, profile } = loaded;
  if (!existsSync(join(paths.clone, '.git'))) return `no clone at ${paths.clone}`;
  // Refuses a git folder that leads elsewhere, before git follows it below.
  take(readCommittedProfile(paths, identity, options.env));
  const wanted = checkoutGit(options, 'rev-parse', '--verify', '--quiet', `${baseRef(profile)}^{commit}`).answer?.trim();
  if (wanted === undefined) return `this checkout does not know ${profile.base}`;
  const place: WorkPlace = { loaded, env: options.env, workFolder: paths.clone };
  const isThere = readCommit(place, 'HEAD') === wanted || cloneGit(place, paths.clone, ['merge-base', '--is-ancestor', wanted, 'HEAD']) === null;
  return isThere ? null : `the clone does not stand on ${wanted}`;
}

/** Give the clone the same untracked `.skilled` link the checkout has. Git may not list it as a change. */
function linkSkilled(options: FactorySetupOptions, clone: string): void {
  const source = join(options.checkoutRoot, '.skilled');
  const link = join(clone, '.skilled');
  if (lstatSync(source, { throwIfNoEntry: false })?.isSymbolicLink() !== true || lstatSync(link, { throwIfNoEntry: false }) !== undefined) return;
  if (checkoutGit(options, 'ls-files', '--', '.skilled').answer !== '') return;
  const exclude = join(clone, '.git', 'info', 'exclude');
  mkdirSync(dirname(exclude), { recursive: true });
  appendFileSync(exclude, '\n/.skilled\n');
  symlinkSync(realpathSync(source), link);
}

/** Clone under a name of this process and rename, so `clone` is never there half. */
function makeClone(options: FactorySetupOptions, loaded: LoadedProfile): void {
  const { paths, identity, profile } = loaded;
  const prefix = `${basename(paths.clone)}.partial-`;
  for (const name of readdirSync(paths.root)) {
    if (name.startsWith(prefix)) rmSync(join(paths.root, name), { recursive: true, force: true });
  }
  const partial = join(paths.root, `${prefix}${process.pid}`);
  const place: WorkPlace = { loaded, env: options.env, workFolder: partial };
  const url = `https://github.com/${identity}.git`;
  const args = [...transportArgs(CLONE_RUN_ID), 'clone', '--quiet', '--branch', profile.base, options.fetchUrl ?? url, partial];
  const words = cloneGit(place, paths.root, args, options.fetchUrl !== undefined)
    // The config check of every later cycle accepts no other address.
    ?? cloneGit(place, partial, ['remote', 'set-url', 'origin', url]);
  if (words !== null) {
    rmSync(partial, { recursive: true, force: true });
    fail('clone-failed', words);
  }
  linkSkilled(options, partial);
  // An old profile could name another clone. Its baseline would make this one read as redirected.
  rmSync(paths.gitBaseline, { force: true });
  renameSync(partial, paths.clone);
}

function tokenClient(options: FactorySetupOptions, { paths, identity, profile }: LoadedProfile): Pick<GithubClient, 'withReadToken'> {
  if (options.github !== undefined) return options.github;
  const { appId, installationId, keySecret } = profile.identity;
  const privateKey = take(vaultOf(options).read(paths.botsState, identity, keySecret, { env: options.env }));
  return createGithubClient({ appId, installationId, repository: identity, privateKey });
}

async function bringClone(options: FactorySetupOptions): Promise<string> {
  const { env, skilledTree, fetchUrl } = options;
  const { loaded } = needSettings(options);
  const { paths, identity, profile } = loaded;
  mkdirSync(paths.root, { recursive: true, mode: STATE_DIR_MODE });
  const lock = acquireFactoryLock(paths.lock);
  if (!lock.ok) return wait(`${lock.reason}: ${lock.detail ?? ''}`);
  try {
    const hold = holdReason(loaded, new Date());
    if (hold !== null) wait(`clone-held: ${hold.word} ${hold.detail}`);
    const hasClone = existsSync(join(paths.clone, '.git'));
    // The rename at the end would stop at this folder, after the download and without the old baseline.
    if (!hasClone && lstatSync(paths.clone, { throwIfNoEntry: false }) !== undefined) fail('clone-path-taken', `${paths.clone} is no git clone, so move it away`);
    // The steps run on after a failed check, and the link below is written into the git folder.
    if (hasClone) take(readCommittedProfile(paths, identity, env));
    const github = tokenClient(options, loaded);
    if (!hasClone) {
      take(await github.withReadToken({ stateRoot: paths.botsState, runId: CLONE_RUN_ID }, () => makeClone(options, loaded)));
      return `cloned to ${paths.clone}`;
    }
    linkSkilled(options, paths.clone);
    // Nobody has approved the merged commands yet, so the setup command waits for the feeder.
    const unapproved = { ...loaded, profile: { ...profile, commands: { ...profile.commands, setup: null } } };
    const { commit } = take(await prepareClone({ loaded: unapproved, env, hold: null, skilledTree, github, fetchUrl }));
    return `moved to ${commit}`;
  } finally {
    lock.value.release();
  }
}

function cloneStep(options: FactorySetupOptions): SetupStep {
  return setupStep(options, 'clone', {
    commands: () => [`bring ${needSettings(options).loaded.paths.clone} to the merged commit`],
    check: (settings) => (settings === null ? `waits for ${SETTINGS_FILE}` : cloneBehind(options, settings.loaded)),
    apply: () => bringClone(options),
  });
}

// ───────────────────────────────────────────────────────────────────
// 8. OLD PROFILE
// ───────────────────────────────────────────────────────────────────

/** Every value that is not the same in both, the old one first. The clone folder is no setting any more. */
function differences(old: unknown, profile: FactoryProfile): string[] {
  const parsed = parseProfile(old, profile.clone);
  if (!parsed.ok) return [`the old profile does not count any more: ${parsed.reason} ${parsed.detail ?? ''}`.trimEnd()];
  const before = profileLines({ ...parsed.value, clone: profile.clone });
  const after = profileLines(profile);
  return [
    ...before.filter((line) => !after.includes(line)).map((line) => `old  ${line}`),
    ...after.filter((line) => !before.includes(line)).map((line) => `new  ${line}`),
  ];
}

async function putOldProfileAway(options: FactorySetupOptions): Promise<string> {
  const { io } = options;
  const { paths, profile } = needSettings(options).loaded;
  const backup = `${paths.profile}.bak`;
  if (existsSync(backup)) fail('backup-exists', backup);
  const read = readFactoryJson(paths.profile);
  const lines = read.ok ? differences(read.value, profile) : [`${paths.profile} does not read`];
  io.out(`bots: ${paths.profile} ${lines.length === 0 ? 'says the same as the merged settings' : 'differs from the merged settings, which count from now on:'}`);
  for (const line of lines) io.out(`  ${line}`);
  await confirm(options, [`rename ${paths.profile} to ${basename(backup)}`]);
  renameSync(paths.profile, backup);
  return `renamed to ${backup}`;
}

function oldProfileStep(options: FactorySetupOptions): SetupStep {
  return setupStep(options, 'old-profile', {
    commands: () => [`rename ${needSettings(options).loaded.paths.profile} to profile.json.bak`],
    check: (settings) => {
      if (settings === null) return `waits for ${SETTINGS_FILE}`;
      const { profile } = settings.loaded.paths;
      return existsSync(profile) ? `${profile} is still there` : null;
    },
    apply: () => putOldProfileAway(options),
  });
}

// ───────────────────────────────────────────────────────────────────
// 9. APPROVE
// ───────────────────────────────────────────────────────────────────

/** Whether the approval of a bot still fits its files in the clone, asked the way the feeder asks before a run. */
function isBotApproved({ skilledTree }: FactorySetupOptions, { paths, identity, profile }: LoadedProfile, botId: string): boolean {
  let bytes: Buffer;
  try {
    bytes = readFileSync(definitionPath(profile.clone, botId));
  } catch {
    return false;
  }
  const parsed = parseDefinition(bytes.toString('utf8'));
  return checkApproval({
    stateRoot: paths.botsState, identity, checkoutRoot: profile.clone, skilledTree, botId,
    definitionDigest: digestOf(bytes), listedReferences: parsed.ok ? parsed.value.skillReferences : null,
  }) === null;
}

/** The settings file and the bots that still need a person's yes, in the order they are asked. */
function unapproved(options: FactorySetupOptions, loaded: LoadedProfile): string[] {
  const settings = profileApproved(loaded, options.env);
  if (!settings.ok && settings.reason !== 'profile-unapproved') fail(settings.reason, settings.detail);
  const bots = Object.keys(loaded.profile.bots).filter((botId) => !isBotApproved(options, loaded, botId));
  return settings.ok ? bots : [SETTINGS_FILE, ...bots];
}

function approveCommands(options: FactorySetupOptions): string[] {
  const { checkoutRoot, env, skilledTree } = options;
  const program = join(skilledTree, '.skilled', 'skills', 'system-skilled-bots', 'scripts', 'factory.cjs');
  return unapproved(options, take(loadProfile(checkoutRoot, env))).map((name) =>
    `node ${shellWord(program)} approve ${name === SETTINGS_FILE ? '--profile' : name} --repo ${shellWord(checkoutRoot)}`);
}

async function approveAll(options: FactorySetupOptions): Promise<string> {
  const { checkoutRoot, env, io, skilledTree } = options;
  const names = unapproved(options, take(loadProfile(checkoutRoot, env)));
  const input = {
    checkout: checkoutRoot,
    env,
    skilledTree,
    // Through the terminal of the setup, because a second reader of the same input would take its lines.
    ask: async (text: string): Promise<string> => {
      const lines = text.split('\n');
      const question = lines.pop() ?? '';
      for (const line of lines) io.out(line);
      return (await io.ask(question)) ?? '';
    },
  };
  // Each yes is recorded at once, so a stop between two bots asks no question twice.
  for (const name of names) {
    const approved = name === SETTINGS_FILE ? await approveProfile(input) : await approveBot({ ...input, botId: name });
    if (approved.ok) continue;
    if (approved.reason === 'approval-declined') wait('setup-waiting');
    fail(approved.reason, approved.detail);
  }
  return `approved ${names.join(', ')}`;
}

function approveStep(options: FactorySetupOptions): SetupStep {
  return setupStep(options, 'approve', {
    commands: () => approveCommands(options),
    check: (settings) => {
      if (settings === null) return `waits for ${SETTINGS_FILE}`;
      const loaded = loadProfile(options.checkoutRoot, options.env);
      // Without a clone, or beside an old profile that differs, an earlier step still has work.
      if (!loaded.ok) return `${loaded.reason}: ${loaded.detail ?? ''}`;
      const names = unapproved(options, loaded.value);
      return names.length === 0 ? null : `not approved: ${names.join(', ')}`;
    },
    apply: () => approveAll(options),
  });
}

// ───────────────────────────────────────────────────────────────────
// 10. JOB
// ───────────────────────────────────────────────────────────────────

interface FactoryJob {
  jobs: SetupJobs;
  /** An install record names the job. */
  isRecorded: boolean;
  /** That record names a job file that is still there. */
  hasFile: boolean;
  /** The scheduler holds that job. */
  isLoaded: boolean;
}

/** The job of the person's checkout. It is kept under its own state root and not under the one of the factory. */
function jobOf({ checkoutRoot, skilledTree, env, installer }: FactorySetupOptions): FactoryJob {
  const stateRoot = userStateRoot(take(readRepoConfig(checkoutRoot)), env);
  const { identity } = take(identityGuard(checkoutRoot, env));
  const record = readInstallRecord(stateRoot, identity, FACTORY_ID);
  const isRecorded = record !== null && record.labels.length > 0;
  return {
    jobs: installerJobs({ checkoutRoot, skilledTree, stateRoot, identity, env, seams: installer }),
    isRecorded,
    hasFile: isRecorded && hasJobFiles(record, { seams: installer }),
    isLoaded: isRecorded && areJobsLoaded(record, { seams: installer }),
  };
}

/**
 * What brings the job up, in order. A first install is held, so the enable follows it. A recorded job
 * is enabled first, because an install over a stopped one is refused.
 */
function jobVerbs({ isRecorded, hasFile }: FactoryJob): ('install' | 'enable')[] {
  if (!isRecorded) return ['install', 'enable'];
  return hasFile ? ['enable'] : ['enable', 'install'];
}

function jobCommands(job: FactoryJob): string[] {
  return jobVerbs(job).map((verb) => `node .skilled/bin/bots.cjs ${verb === 'install' ? 'schedule install' : verb} ${FACTORY_ID}`);
}

async function installJob(options: FactorySetupOptions): Promise<string> {
  const { io } = options;
  io.out('bots: this job keeps the factory running from now on, after a login and after a crash too');
  io.out(`bots: to remove it, run node .skilled/bin/bots.cjs schedule uninstall ${FACTORY_ID}`);
  const job = jobOf(options);
  await confirm(options, jobCommands(job));
  for (const verb of jobVerbs(job)) {
    if (verb === 'install') take(job.jobs.install(FACTORY_ID, {}));
    else take(job.jobs.enable(FACTORY_ID));
  }
  return `started the job ${FACTORY_ID}`;
}

function jobStep(options: FactorySetupOptions): SetupStep {
  return setupStep(options, 'job', {
    commands: () => jobCommands(jobOf(options)),
    check: (settings) => {
      if (settings === null) return `waits for ${SETTINGS_FILE}`;
      const { jobs, isRecorded, hasFile, isLoaded } = jobOf(options);
      if (isRecorded && !hasFile) return `the file of the job ${FACTORY_ID} is gone`;
      if (!jobs.installed(FACTORY_ID)) return `the job ${FACTORY_ID} is not installed and enabled`;
      return isLoaded ? null : `the job ${FACTORY_ID} is not loaded`;
    },
    apply: () => installJob(options),
  });
}

// ───────────────────────────────────────────────────────────────────
// 11. STEPS
// ───────────────────────────────────────────────────────────────────

/**
 * The steps of `bots setup factory`, in the order they have to run, for `runSteps` and `checkSteps`
 * under the scope `FACTORY_SCOPE`. The caller has refused a missing terminal and a bot run.
 */
export function factorySetupSteps(options: FactorySetupOptions): SetupStep[] {
  return [
    profileStep(options),
    botsStep(options),
    secretsStep(options),
    mergeStep(options),
    cloneStep(options),
    oldProfileStep(options),
    approveStep(options),
    jobStep(options),
  ];
}

/** The exit code of a run of these steps: 0 done, 5 waiting, 1 for what may go well later and 4 for a refusal. */
export function factorySetupExit(outcome: RunOutcome): number {
  if (outcome.kind !== 'failed') return outcomeExit(outcome);
  const word = /^[a-z0-9-]+/.exec(outcome.detail ?? '')?.[0] ?? '';
  return word === '' || FAILURES.has(word) ? SETUP_EXIT.failed : SETUP_EXIT.needsTty;
}
