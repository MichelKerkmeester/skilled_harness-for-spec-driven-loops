#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Definition Checker
// ───────────────────────────────────────────────────────────────────
//
// A bad BOT.md would otherwise fail only at its first unattended fire, when
// nobody is watching. This checker audits a repository's bots/ folder
// before anything installs it, and it imports the very predicates the
// runner and installer use: the definition parser, the config reader, the
// identity resolver, the executor bounds, the cron translator, the routine
// floor, the label grammar, the worktree shared-path resolver, the
// delivery channel list, the apps resolver, the skills loader, the workflow
// file reader, the declared chain planner, the AGENTS.md reader and the
// secret detector. It also checks across definitions what one file cannot:
// ids and aliases unique, and no alias equal to an id.
// It restates no field rule, so it cannot pass a file the runtime would
// refuse. A definition is read with the collecting parse, so every refusal
// in one file prints at once rather than one per round. Workflow files,
// `bots/<workflow-id>.workflow.yaml`, are checked the same way and print
// under `workflow.<reason>`, and a `workflow-chain` line says how the drain
// follows each one as a chain. It only reads.
//
// Usage:
//   node bot-check.cjs <checkout-root> [--strict] [--bot <id>] [--json]
//
// Output: one `PASS|FAIL|WARN|INFO: <id>: <message>` line per finding, or
// with --json one JSON document holding the same findings. `--bot <id>`
// keeps the findings of bots/<id>/BOT.md and the repository checks it
// depends on (config and identity), any clash it shares with another bot and
// the workflow findings of steps that name it, and leaves out every other
// bot and the queue folders. Exit 0 when every hard invariant
// passes, 1 on any failure, 2 when the target or the named bot is missing or
// the audit cannot finish. `--strict` turns advisory findings from WARN
// into FAIL; it never changes a hard failure.

'use strict';

const { existsSync, readdirSync, readFileSync, statSync } = require('node:fs');
const { createRequire } = require('node:module');
const { join, relative, resolve } = require('node:path');

const { botsFolder } = require('../backend/lib/bots-folder.cjs');

// ───────────────────────────────────────────────────────────────────
// 1. INVARIANTS
// ───────────────────────────────────────────────────────────────────

/**
 * Hard invariant ids that have their own defect fixture. A parse or config
 * refusal reports as `definition.<reason>` or `config.<reason>`, and a cron
 * refusal reports under the translator's own id, so every refusal the
 * runtime can return is named even when it is not listed here.
 */
const HARD_INVARIANTS = Object.freeze([
  'definition.missing-id',
  'duplicate-id',
  'definition.missing-trigger',
  'definition.trigger-kind-invalid',
  'definition.empty-body',
  'runtime-kind-unknown',
  'definition.budget.maxIterations-invalid',
  'budget.timeoutSeconds-out-of-bounds',
  'cron-reboot',
  'identity-missing',
  'config.identity-invalid',
  'isolation-undeclared',
  'definition.isolation-invalid',
  'worktree-shared-paths-unresolved',
  'delivery-channel-unknown',
  'reserved-id',
  'executor-kind-native',
  'runtime-undeclared',
  'executor-runtime-mismatch',
  'posture-unhonorable',
  'apps-unknown-server',
  'definition.routine-trigger-conflict',
  'definition.routine-tell-with-targets',
  'definition.routine-starts-empty',
  'definition.routine-starts-multiple-cron',
  'definition.routine-starts-cron-not-first',
  'definition.routine-starts-multiple',
  'definition.routine-until-check-without-outcome',
  'definition.routine-until-shell-metacharacters',
  'routine-floor-15-minutes',
  'skills-unknown',
  'skills-too-large',
  'skills-over-budget',
  'workflow.file-invalid',
  'workflow.duplicate-id',
  'workflow.step-bot-unknown',
  'workflow.step-precheck-mismatch',
  'workflow.needs-unknown',
  'workflow.needs-cycle',
  'workflow.event-source-unknown',
  'definition.unknown-key',
  'trigger.git-hook-disabled',
  'spec-folder-missing',
  'deliver-github-unconfigured',
  'acceptance-invalid',
]);

/**
 * Advisory invariant ids: WARN by default, FAIL under --strict. Both read the
 * queue's state folders for this identity and never write them. A folder whose
 * name differs from its id stays a hard failure, because the runner and the
 * installer refuse that definition.
 */
const ADVISORY_INVARIANTS = Object.freeze(['workflow.quarantined-events', 'workflow.seen-folder-large']);

const DEFINITION_FILE = 'BOT.md';
const RUNTIME_DIR = resolve(__dirname, '..', 'backend');
// The checker audits the skills folder of the tree it ships in, four folders above this file,
// because a fixture copied into a temp repository has no skills folder of its own.
const SKILLED_TREE = resolve(__dirname, '..', '..', '..', '..');
// The runtime's run refusals and the invariant each one fails here. The checker audits the
// list, so its names are plural.
const SKILL_INVARIANTS = Object.freeze({
  'skill-unknown': 'skills-unknown',
  'skill-unreadable': 'skills-unreadable',
  'skill-ref-escapes': 'skills-ref-escapes',
  'skill-too-large': 'skills-too-large',
  'skills-over-budget': 'skills-over-budget',
});

// ───────────────────────────────────────────────────────────────────
// 2. LOADING
// ───────────────────────────────────────────────────────────────────

/**
 * Load the runtime's TypeScript modules through the runtime's own tsx.
 *
 * Every module loads through one registered tsx namespace. A separate
 * `tsImport` per module registers a loader per call, and on Node 22 those
 * loaders collide over the modules the libraries share: the load fails with a
 * syntax error on TypeScript source and the process never exits. The loader is
 * unregistered once the modules are in, so it cannot hold the process open.
 */
async function loadRuntime() {
  const runtimeRequire = createRequire(join(RUNTIME_DIR, 'package.json'));
  // SEC: tsx keeps compiled code in the temp folder, which a sandboxed bot may write, and loads it again (CWE-379).
  process.env.TSX_DISABLE_CACHE = '1';
  const { register } = runtimeRequire('tsx/esm/api');
  // Without a named tsconfig, tsx reads the one of the current folder, whose paths can map a package to that folder's code.
  const loader = register({ namespace: 'bot-check', tsconfig: join(RUNTIME_DIR, 'tsconfig.json') });
  const lib = (name) => loader.import(join(RUNTIME_DIR, 'lib', `${name}.ts`), __filename);
  try {
    const [definition, repoConfig, identity, translator, label, isolation, delivery, posture, routine, slotAccounting, apps, skills, workflow, chain, stateRoot, dispatch, acceptance] = await Promise.all([
      lib('definition'),
      lib('repo-config'),
      lib('identity'),
      lib('cron-translator'),
      lib('label'),
      lib('isolation'),
      lib('delivery'),
      lib('posture'),
      lib('routine'),
      lib('slot-accounting'),
      lib('apps'),
      lib('skills'),
      lib('workflow'),
      lib('chain'),
      lib('state-root'),
      lib('dispatch'),
      lib('acceptance'),
    ]);
    return { definition, repoConfig, identity, translator, label, isolation, delivery, posture, routine, slotAccounting, apps, skills, workflow, chain, stateRoot, dispatch, acceptance };
  } finally {
    await loader.unregister();
  }
}

// Kept between checks, so a caller that audits many checkouts in one process pays for one load.
let loadedRuntime = null;

// ───────────────────────────────────────────────────────────────────
// 3. AUDIT
// ───────────────────────────────────────────────────────────────────

/**
 * Audit one checkout's bots/ folder.
 *
 * @param {string} checkoutRoot - The repository checkout that holds bots/.
 * @param {{strict?: boolean, bot?: string, env?: NodeJS.ProcessEnv, seenLimit?: number}} options - bot keeps the findings of bots/<bot>/BOT.md and the repository checks; seenLimit is the seen marker count past which the queue advisory fires, the runtime's own limit when absent.
 * @returns {Promise<{lines: string[], findings: {status: string, id: string, message: string}[], exitCode: 0|1|2}>}
 */
async function runCheck(checkoutRoot, options = {}) {
  const strict = options.strict === true;
  const env = options.env ?? process.env;
  const scopedBot = options.bot ?? null;
  // Every finding carries what it is about: null for the repository, the shown path of each bot it
  // concerns, or a workflow or queue mark. A clash between two bots names both, so a scoped run of
  // either side sees it. A scoped run keeps the repository and the findings that name its bot.
  const findings = [];
  let scope = null;
  // A message can quote file text, so a control character becomes a space and every finding stays one line.
  const oneLine = (message) => String(message).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ');
  const record = (status, id, message) => findings.push({ status, id, message: oneLine(message), scope });
  const pass = (id, message) => record('PASS', id, message);
  const info = (id, message) => record('INFO', id, message);
  const fail = (id, message) => record('FAIL', id, message);
  const advise = (id, message) => record(strict ? 'FAIL' : 'WARN', id, message);
  let scopedShown = null;
  const finish = (exitCode) => {
    const kept = findings
      .filter((finding) => scopedBot === null || finding.scope === null || finding.scope === scopedShown
        || (Array.isArray(finding.scope) && finding.scope.includes(scopedShown)))
      .map(({ status, id, message }) => ({ status, id, message }));
    const failed = kept.some((finding) => finding.status === 'FAIL');
    return {
      lines: kept.map(({ status, id, message }) => `${status}: ${id}: ${message}`),
      findings: kept,
      exitCode: exitCode ?? (failed ? 1 : 0),
    };
  };
  const stop = (id, message) => {
    scope = null;
    fail(id, message);
    return finish(2);
  };

  const root = resolve(checkoutRoot);
  if (!existsSync(root) || !statSync(root).isDirectory()) return stop('target-missing', `${root} is not a folder`);
  const folder = botsFolder(root);
  const configShown = `${folder}/config.json`;
  const botsDir = join(root, folder);
  if (!existsSync(botsDir) || !statSync(botsDir).isDirectory()) {
    return stop('definitions-missing', `${botsDir} is not a folder`);
  }

  loadedRuntime ??= loadRuntime();
  const runtime = await loadedRuntime;

  // Every bot that parses, by id, so a workflow step is checked against the BOT.md it names.
  const knownBots = new Map();
  // Workflow files sit beside the bot folders and are checked after every bot, so a step sees every bot.
  // A parsed workflow's lines name every bot its steps name, and a step finding names that step's bot,
  // so a scoped run shows what an edit to its bot's precheck breaks.
  const botShown = (id) => relative(root, join(botsDir, id, DEFINITION_FILE));
  const auditWorkflows = () => {
    for (const name of runtime.workflow.listWorkflowFiles(botsDir)) {
      const path = join(botsDir, name);
      const shown = relative(root, path);
      scope = 'workflow';
      const parsed = runtime.workflow.readWorkflow(path);
      if (!parsed.ok) {
        fail(`workflow.${parsed.reason}`, describe(shown, parsed));
        continue;
      }
      const named = parsed.value.steps.map((step) => botShown(step.bot));
      scope = named;
      pass('workflow', `${shown} parses as ${parsed.value.id} with ${parsed.value.steps.length} step(s)`);
      const findings = runtime.workflow.checkWorkflowSteps(parsed.value, knownBots);
      for (const finding of findings) {
        const step = parsed.value.steps.find((candidate) => candidate.id === finding.step);
        scope = step === undefined ? named : [botShown(step.bot)];
        fail(`workflow.${finding.reason}`, `${shown}: ${finding.detail}`);
      }
      scope = named;
      if (findings.length === 0) pass('workflow-steps', `${shown}: every step names a parsed bot and the precheck it declares`);
      // The drain starts a chain run when the first step completes and follows it under the step cap.
      const steps = parsed.value.steps;
      const start = runtime.chain.chainStartStep(parsed.value);
      const cap = runtime.chain.CHAIN_STEP_CAP;
      if (start === null) {
        info('workflow-chain', `${shown}: the drain starts no chain from it, because its first step ${steps[0].id} needs another step`);
      } else if (steps.length > cap) {
        info('workflow-chain', `${shown}: the drain follows ${cap} of its ${steps.length} steps from ${start.id} and refuses the rest, because the step cap is ${cap}`);
      } else {
        pass('workflow-chain', `${shown}: the drain follows ${steps.length} step(s) from ${start.id} under the step cap of ${cap}, once an operator approves the file's sha256`);
      }
    }
  };

  // The queue's own folders, read only: event requests the drain quarantined, and the seen markers a prune would clear.
  const auditQueue = () => {
    scope = 'queue';
    if (!config.ok || identity === null) return;
    const folders = runtime.stateRoot.identityStatePaths(runtime.stateRoot.userStateRoot(config.value, env), identity).requests;
    const sources = runtime.definition.EVENT_SOURCES;
    const quarantined = listNames(folders.quarantine)
      .filter((name) => !name.endsWith('.reason.json') && !name.endsWith('.owner.json'))
      .filter((name) => sources.includes(readSource(join(folders.quarantine, name))));
    if (quarantined.length > 0) {
      advise('workflow.quarantined-events', `${quarantined.length} event request(s) from ${sources.join(', ')} sit in ${folders.quarantine}, each with its reason file beside it`);
    }
    const seen = listNames(folders.seen).length;
    const limit = options.seenLimit ?? runtime.workflow.SEEN_FOLDER_ADVISORY_LIMIT;
    if (seen > limit) advise('workflow.seen-folder-large', `${folders.seen} holds ${seen} seen markers, over ${limit}`);
  };

  // Repository policy and identity come first: every label depends on them.
  const config = runtime.repoConfig.readRepoConfig(root);
  if (!config.ok) {
    fail(`config.${config.reason}`, describe(configShown, config));
  } else {
    pass('config', `${configShown} reads cleanly`);
  }

  // A declared shared-path list is policy every worktree run would link, so
  // it must resolve even before any bot asks for a worktree.
  if (config.ok && config.value.worktreeSharedPaths !== undefined) {
    const shared = runtime.isolation.resolveSharedPaths({ checkoutRoot: root, config: config.value, env });
    if (shared.ok) pass('worktree-shared-paths', `${configShown} lists ${shared.value.paths.length} shared paths`);
    else fail(shared.reason, describe(configShown, shared));
  }

  let identity = null;
  if (config.ok) {
    const resolved = runtime.identity.resolveIdentity({ checkoutRoot: root, config: config.value, env });
    if (resolved.ok) {
      identity = resolved.value.identity;
      pass('identity', `${identity} (from ${resolved.value.source})`);
    } else {
      fail('identity-missing', `the repository has no remote and ${configShown} declares no identity; set "identity": "owner/name"`);
    }
  }

  let folders;
  try {
    folders = readdirSync(botsDir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  } catch (error) {
    return stop('definitions-unreadable', `${botsDir}: ${error && error.code ? error.code : 'read failed'}`);
  }

  const definitions = folders
    .map((name) => join(botsDir, name, DEFINITION_FILE))
    .filter((path) => existsSync(path));
  if (scopedBot !== null) {
    // The name is matched against the folders read, never joined into a path, so it cannot reach outside bots/.
    const path = folders.includes(scopedBot) ? join(botsDir, scopedBot, DEFINITION_FILE) : null;
    if (path === null || !definitions.includes(path)) return stop('bot-missing', `no ${folder}/${scopedBot}/${DEFINITION_FILE} under ${botsDir}`);
    scopedShown = relative(root, path);
  }
  if (definitions.length === 0) {
    info('no-definitions', `no ${folder}/<id>/${DEFINITION_FILE} under ${relative(process.cwd(), botsDir) || botsDir}`);
    auditWorkflows();
    auditQueue();
    return finish();
  }

  const seen = new Map();
  // Every parsed alias, checked once every id is known, because an alias must equal no id in the checkout.
  const aliases = [];
  for (const path of definitions) {
    const shown = relative(root, path);
    scope = shown;
    const folder = relative(botsDir, path).split(/[\\/]/)[0];
    const checked = runtime.definition.readDefinitionCollecting(path);
    if (checked.definition === null) {
      for (const refusal of checked.refusals) fail(`definition.${refusal.reason}`, describe(shown, refusal));
      continue;
    }
    const bot = checked.definition;
    pass('definition', `${shown} parses as ${bot.id}`);
    if (!knownBots.has(bot.id)) knownBots.set(bot.id, { precheck: bot.precheck });

    if (seen.has(bot.id)) {
      scope = [shown, seen.get(bot.id)];
      fail('duplicate-id', `${shown} reuses id ${bot.id} from ${seen.get(bot.id)}`);
      scope = shown;
    } else {
      seen.set(bot.id, shown);
    }
    if (runtime.label.RESERVED_BOT_IDS.includes(bot.id)) {
      fail('reserved-id', `${shown}: id ${bot.id} is reserved for the repository's own agent`);
    }
    if (folder !== bot.id) fail('folder-id-mismatch', `${shown}: folder ${folder} differs from id ${bot.id}`);
    if (bot.alias !== null) aliases.push({ shown, id: bot.id, alias: bot.alias });

    // An author's acceptance stub states what one run should produce. A stub
    // that does not read would fail only when an operator asked for the check,
    // so it is checked here with the rest. Checking runs no executor.
    const stubPath = join(botsDir, folder, runtime.acceptance.ACCEPTANCE_FILE);
    if (existsSync(stubPath)) {
      const stubShown = relative(root, stubPath);
      const stub = runtime.acceptance.readAcceptance(join(botsDir, folder));
      if (stub.ok) pass('acceptance', `${stubShown} states what one run of ${bot.id} should produce`);
      else fail('acceptance-invalid', `${stubShown}: ${stub.detail ?? stub.reason}`);
    }

    // The runner's own reader, so a file the runner would refuse fails here first. The checker reads no
    // vault, so its secret scan is the token prefixes; the runner adds every stored value.
    const agents = runtime.definition.readAgentsFile(root, folder);
    if (!agents.ok) {
      fail(agents.reason, agents.detail);
    } else if (agents.value !== null) {
      const match = runtime.dispatch.findSecretLiteral(agents.value.text, new Map());
      const bytes = statSync(join(botsDir, folder, runtime.definition.AGENTS_FILE)).size;
      if (match !== null) fail('agents-md-secret', `${agents.value.path} holds a literal of ${match.kind} ${match.name}`);
      else pass('agents-md', `${agents.value.path} ${bytes} bytes within ${runtime.definition.AGENTS_MD_MAX_BYTES}`);
    }

    const bounds = runtime.definition.checkExecutorBounds(bot);
    if (bounds.ok) pass('executor-bounds', `${shown}: runtime ${bot.runtime.kind} within the executor's bounds`);
    else fail(bounds.reason, describe(shown, bounds));

    // The author gave up a protection on purpose, so the line informs and never fails the check.
    if (!bot.lockedStart) info('locked-start', `${shown}: locked_start is false, so its runs load your own CLI config, servers and web search`);

    // The run's own cap check, so a capped bot whose model has no price fails here in the words its runs would end on.
    const cap = runtime.definition.checkCostCap(bot);
    if (!cap.ok) fail(cap.reason, describe(shown, cap));
    else if (bot.budget.maxCostUsd !== undefined) pass('cost-cap', `${shown}: each request spends at most $${bot.budget.maxCostUsd} through the gateway`);

    if (config.ok) {
      const isolation = runtime.definition.resolveIsolation(bot, config.value);
      if (isolation.ok) pass('isolation', `${shown}: ${isolation.value}`);
      else fail(isolation.reason, `${shown}: declare isolation in BOT.md or defaultIsolation in bots/config.json`);
      if (isolation.ok && bounds.ok) {
        // The runner's own posture check, so a kind or sandbox it refuses at
        // dispatch never passes here.
        const verdict = runtime.posture.validatePosture(bot, config.value);
        if (verdict.ok) pass('posture', `${shown}: ${bot.runtime.kind} honors sandbox ${verdict.value.posture.sandbox}`);
        else fail(verdict.reason, describe(shown, verdict));
      }
      if (isolation.ok && isolation.value === 'worktree') {
        const shared = runtime.isolation.resolveSharedPaths({ checkoutRoot: root, config: config.value, env });
        if (shared.ok) pass('worktree-shared-paths', `${shown}: links ${shared.value.paths.length} shared paths from ${shared.value.source}`);
        else fail(shared.reason, describe(shown, shared));
      }
    }

    // A pull request is opened as the GitHub App, so a bot that asks for one in a repository that
    // names no App would only ever record a failed step.
    if (bot.pullRequest !== undefined && config.ok) {
      if (config.value.github !== undefined) pass('deliver', `${shown}: completed runs open a pull request into ${bot.pullRequest.base}`);
      else fail('deliver-github-unconfigured', `${shown}: deliver: pull-request needs the github block in bots/config.json, which names the App the pull request is opened as`);
    }

    // The queue's own gate: a commit enqueues a git-hook bot only when the repository sets
    // gitHookTrigger, so without it the bot installs and never runs.
    if (bot.trigger.kind === 'git-hook' && config.ok) {
      if (config.value.gitHookTrigger) pass('trigger', `${shown}: git-hook is queued on each commit, because bots/config.json sets gitHookTrigger`);
      else fail('trigger.git-hook-disabled', `${shown}: a git-hook bot is never queued while bots/config.json leaves gitHookTrigger false; set "gitHookTrigger": true`);
    }

    // The child takes spec_folder as its spec folder answer, so a path that holds no spec.md would bind it to nothing.
    if (bot.specFolder !== null) {
      const bound = runtime.definition.checkSpecFolder(root, bot.specFolder);
      if (bound.ok) pass('spec-folder', `${shown}: ${bot.specFolder} holds spec.md`);
      else fail(bound.reason, `${shown}: ${bound.detail}`);
    }

    // The runner's own resolver, so a name the runner would refuse fails here first. A config
    // that is not there is a checkout defect and is reported, never failed. A config that does
    // not read is failed, because the runner refuses every run of a bot with apps then.
    if (bot.posture.apps !== null) {
      const appsId = 'apps-unknown-server';
      const apps = runtime.apps.resolveApps(root, bot.posture.apps);
      if (!apps.ok && apps.reason === appsId) fail(appsId, `${shown}: ${apps.detail}`);
      else if (!apps.ok && apps.reason === 'utcp-config-missing') info(appsId, `${apps.detail} is not there, so no server name can be checked`);
      else if (!apps.ok) fail(appsId, `${join(root, runtime.apps.UTCP_CONFIG_NAME)} does not read (${apps.reason}: ${apps.detail}), so the runner refuses this bot's runs until it reads`);
    }

    // The runner's own loader with no pin, so a list the runner would refuse fails here before
    // anything installs. A pin is a run's concern, not the author's.
    if (bot.skills.length > 0) {
      const loaded = runtime.skills.loadSkills({ skilledTree: SKILLED_TREE, names: bot.skills, pins: null });
      if (loaded.ok) {
        pass('skills', `${shown}: ${loaded.value.length} skill(s) within ${runtime.skills.SKILL_MAX_BYTES} bytes each and ${runtime.skills.SKILLS_TOTAL_MAX_BYTES} together`);
      } else {
        fail(SKILL_INVARIANTS[loaded.reason] ?? loaded.reason, `${bot.id}: ${loaded.detail}`);
      }
    }

    // A reference is never inlined, so no cap applies; it only has to name a SKILL.md the runner can read.
    if (bot.skillReferences.length > 0) {
      const resolved = runtime.skills.loadSkillReferences({ skilledTree: SKILLED_TREE, references: bot.skillReferences });
      if (resolved.ok) {
        pass('skill-references', `${shown}: ${resolved.value.length} reference(s) resolve under .skilled/skills, read by the child and never inlined`);
      } else {
        fail(SKILL_INVARIANTS[resolved.reason] ?? resolved.reason, `${bot.id}: ${resolved.detail}`);
      }
    }

    if (bot.delivery.mode === 'targets') {
      const targets = [...bot.delivery.targets, ...(bot.delivery.onFailure ?? [])];
      const unknown = targets.filter((target) => !runtime.delivery.parseTarget(target).known);
      if (unknown.length > 0) {
        fail('delivery-channel-unknown', `${shown}: ${unknown.join(', ')} names no channel; known: ${runtime.delivery.DELIVERY_CHANNELS.join(', ')}`);
      } else if (targets.length > 0) {
        pass('delivery', `${shown}: ${targets.length} target(s) on known channels`);
      }
    }

    // Every cron start a routine holds fires the bot's one job, a poll start beside an event start included,
    // so each is translated and the floor is read over their merged slots.
    const expressions = runtime.routine.cronExpressions(bot.routine, bot.trigger);
    if (expressions.length > 0) {
      const quoted = expressions.map((expression) => `"${expression}"`).join(' and ');
      const translation = expressions.length > 1
        ? runtime.translator.translateCronStarts(expressions)
        : runtime.translator.translateCron(expressions[0]);
      if (!translation.ok) {
        fail(translation.reason, describe(`${shown}: ${quoted}`, translation));
      } else {
        const shape = translation.value.kind === 'interval'
          ? `StartInterval ${translation.value.startInterval}`
          : `${translation.value.entries.length} calendar dictionaries`;
        pass('schedule', `${shown}: ${quoted} translates to ${shape}`);
        const floor = runtime.routine.checkStartsFloor(expressions, runtime.slotAccounting.schedulePeriodSeconds(translation.value, new Date()));
        if (floor.ok) pass('routine-floor-15-minutes', `${shown}: ${quoted} ${expressions.length > 1 ? 'fire' : 'fires'} at most every 15 minutes`);
        else fail(floor.reason, `${shown}: ${floor.detail}`);
        if (bot.trigger.kind === 'cron' && identity !== null && !runtime.label.RESERVED_BOT_IDS.includes(bot.id)) {
          const built = runtime.label.buildBotLabel(identity, bot.id, 0);
          if (built.ok) pass('label', `${shown}: ${built.value}`);
          else fail(`label.${built.reason}`, describe(shown, built));
        }
      }
    }
  }

  // An alias answers `@<alias>` beside every id, so it must be unique and equal no id, reserved ones included.
  const aliasOwners = new Map();
  for (const { shown, id, alias } of aliases) {
    scope = shown;
    if (alias === id) {
      fail('alias-id-clash', `${shown}: alias ${alias} is the bot's own id`);
    } else if (seen.has(alias) || runtime.label.RESERVED_BOT_IDS.includes(alias)) {
      if (seen.has(alias)) scope = [shown, seen.get(alias)];
      fail('alias-id-clash', `${shown}: alias ${alias} is the id of another bot`);
    } else if (aliasOwners.has(alias)) {
      scope = [shown, aliasOwners.get(alias)];
      fail('duplicate-alias', `${shown} reuses alias ${alias} from ${aliasOwners.get(alias)}`);
    } else {
      aliasOwners.set(alias, shown);
      pass('alias', `${shown}: ${alias}`);
    }
  }

  auditWorkflows();
  if (scopedBot === null) auditQueue();

  return finish();
}

function describe(subject, refusal) {
  return refusal.detail === undefined ? `${subject}: ${refusal.reason}` : `${subject}: ${refusal.reason} (${refusal.detail})`;
}

/** The names in one folder, or none when it is missing or unreadable. */
function listNames(folder) {
  try {
    return readdirSync(folder);
  } catch {
    return [];
  }
}

/** The `source` of one queued request file, or null when it does not read as a request. */
function readSource(path) {
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8'));
    return parsed !== null && typeof parsed === 'object' && typeof parsed.source === 'string' ? parsed.source : null;
  } catch {
    return null;
  }
}

// ───────────────────────────────────────────────────────────────────
// 4. CLI
// ───────────────────────────────────────────────────────────────────

const USAGE = 'usage: node bot-check.cjs <checkout-root> [--strict] [--bot <id>] [--json]';

/** The command line read into options, or the reason it does not read. */
function parseArgs(argv) {
  const options = { strict: false, json: false, bot: null, root: null };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--strict') options.strict = true;
    else if (arg === '--json') options.json = true;
    else if (arg === '--bot') {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith('-') || options.bot !== null) return { error: '--bot takes one bot id' };
      options.bot = value;
      index += 1;
    } else if (arg.startsWith('-')) return { error: `unknown option ${arg}` };
    else if (options.root !== null) return { error: `unexpected argument ${arg}` };
    else options.root = arg;
  }
  if (options.root === null) return { error: 'missing checkout root' };
  return options;
}

async function main(argv) {
  const options = parseArgs(argv);
  if (options.error !== undefined) {
    const message = `${USAGE} (${options.error})`;
    // A caller that asked for JSON reads a usage refusal as a document too.
    if (argv.includes('--json')) {
      console.log(JSON.stringify({ checkoutRoot: null, bot: null, exitCode: 2, failed: 1, findings: [{ status: 'FAIL', id: 'usage', message }] }, null, 2));
    } else {
      console.log(`FAIL: ${message}`);
    }
    return 2;
  }
  let result;
  try {
    result = await runCheck(options.root, { strict: options.strict, bot: options.bot ?? undefined });
  } catch (error) {
    const message = `${error && error.message ? error.message : String(error)}`;
    result = { lines: [`FAIL: checker-error: ${message}`], findings: [{ status: 'FAIL', id: 'checker-error', message }], exitCode: 2 };
  }
  if (options.json) {
    const failed = result.findings.filter((finding) => finding.status === 'FAIL').length;
    console.log(JSON.stringify({ checkoutRoot: resolve(options.root), bot: options.bot, exitCode: result.exitCode, failed, findings: result.findings }, null, 2));
  } else {
    for (const line of result.lines) console.log(line);
  }
  return result.exitCode;
}

if (require.main === module) {
  // A process that ends before the verdict must not read as a pass.
  process.exitCode = 2;
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}

module.exports = { ADVISORY_INVARIANTS, HARD_INVARIANTS, runCheck };
