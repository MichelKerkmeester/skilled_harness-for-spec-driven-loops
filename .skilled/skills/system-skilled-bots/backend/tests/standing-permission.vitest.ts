// ───────────────────────────────────────────────────────────────────
// MODULE: Standing Permission Tests
// ───────────────────────────────────────────────────────────────────
//
// A permission skips a question, so every rule that keeps one from
// answering is proven here through the runner, the answer or the command
// line, the three places that read it.

import { chmodSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { bypassReaches } from '../lib/action-kind.js';
import { answerItem } from '../lib/answer.js';
import { approvalKeyOf, readApproval } from '../lib/approval.js';
import { readNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { readRunRecord } from '../lib/run-record.js';
import { runBot } from '../lib/runner.js';
import { answeringGrantStands, checkPermissionAsk, decideStanding, itemPermissionFacts, reopenAnswered, standingReach } from '../lib/standing-permission.js';
import { actionDigestOf, grantFile, grantsFolder, identityStatePaths, installFile, listLiveGrants, needsYouFile, readGrantHistory, recordGrantUse, revokeStandingGrant, userStateRoot, writeStandingGrant } from '../lib/state-root.js';
import { setSwitch } from '../lib/switches.js';
import { writeItem } from './queue-support.js';
import { approveBots, botWorld, giveBypass, giveGrant, IDENTITY, runCli } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { CommandBuilder } from '../lib/dispatch.js';
import type { NeedsYouItem, ParkedAnswer, ParkedQuestion } from '../lib/needs-you.js';
import type { RunRecord } from '../lib/run-record.js';
import type { StandingPlace, StandingQuestion } from '../lib/standing-permission.js';
import type { StandingGrant } from '../lib/state-root.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

const DELETE = 'Delete the old drafts?';
/** The command a delete question shows, as the canonical text the item keeps. */
const RM = '{"command":"rm -r drafts"}';
const POST = 'Post the summary to #releases?';
const TO_RELEASES = '{"channel":"#releases","text":"v4.2.2.1 is out."}';
const DELETE_ID = `manual-ok.delete.${actionDigestOf(RM).slice(0, 12)}`;
const POST_ID = `manual-ok.post.${actionDigestOf('channel:#releases').slice(0, 12)}`;

/** Give manual-ok a permission for one exact command, bound to the bot as its files stand now. */
function giveDelete(world: BotWorld, given: { action?: string; checkout?: string; now?: Date } = {}): StandingGrant {
  approveBots(world);
  const approval = readApproval(world.stateRoot, IDENTITY, 'manual-ok');
  if (approval === null) throw new Error('the bot is not approved');
  const written = writeStandingGrant(world.stateRoot, IDENTITY, {
    botId: 'manual-ok', kind: 'delete', grantedBy: 'ada', hours: 1, action: given.action ?? RM, now: given.now,
    approvalKey: approvalKeyOf(approval), checkout: given.checkout ?? world.checkoutRoot, itemId: 'question-of-the-grant',
  });
  if (!written.ok) throw new Error(`${written.reason} ${written.detail ?? ''}`);
  return written.value;
}

/** A child that ends its answer with the given text and calls no model. */
function speak(text: string): CommandBuilder {
  return () => ({ command: process.execPath, args: ['-e', `process.stdout.write(${JSON.stringify(text)}); process.exit(0)`] });
}

function itemOf(world: BotWorld, itemId: string): NeedsYouItem {
  const read = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
  if (!read.ok) throw new Error(`${read.reason} ${read.detail ?? ''}`);
  return read.value;
}

function recordOf(world: BotWorld, runId: string): RunRecord {
  const read = readRunRecord(world.stateRoot, IDENTITY, runId);
  if (!read.ok) throw new Error(read.reason);
  return read.value.record;
}

/** Run manual-ok by hand so it parks the question, and return the item it left. */
async function ask(world: BotWorld, question: string, args?: string): Promise<NeedsYouItem> {
  const text = `[NEEDS-DECISION] ${question}\n${args === undefined ? '' : `[ARGS] ${args}\n`}`;
  const outcome = await runBot(world.input('manual-ok', { buildCommand: speak(text) }));
  if (outcome.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${JSON.stringify(outcome)}`);
  return itemOf(world, outcome.itemId);
}

function answer(world: BotWorld, itemId: string, extra: Partial<Parameters<typeof answerItem>[0]> = {}) {
  return answerItem({ checkoutRoot: world.checkoutRoot, itemId, text: 'approve', env: world.env, surface: 'terminal', actor: 'ada', ...extra });
}

const inboxOf = (world: BotWorld): string[] => readdirSync(identityStatePaths(world.stateRoot, IDENTITY).requests.inbox);

describe('a permission answers one clear question of the bot it was given to', () => {
  it('answers, records the use and names itself on the item and on the parked run', async () => {
    const world = botWorld();
    const grant = giveDelete(world);
    const item = await ask(world, DELETE, RM);
    expect(item.answer).toMatchObject({ text: 'approve', by: 'ada', grantId: DELETE_ID, grantFrom: grant.grantedAt, grantUntil: grant.expiresAt });
    expect(recordOf(world, item.runId)).toMatchObject({ answeredBy: 'ada', answeredByGrant: DELETE_ID });
    const history = readGrantHistory(world.stateRoot, IDENTITY);
    expect(history.ok && history.value.at(-1)).toMatchObject({ event: 'use', grantId: DELETE_ID, itemId: item.id });
  }, 60_000);

  it('answers a post to the one channel it names', async () => {
    const world = botWorld();
    giveGrant(world, { botId: 'manual-ok', kind: 'post', target: { type: 'channel', value: '#releases' } });
    expect((await ask(world, POST, TO_RELEASES)).answer).toMatchObject({ grantId: POST_ID });
  }, 60_000);

  it.each<[string, string, string, string?]>([
    ['a letter that only looks like a plain one', 'Delete the l\u043Egs?', 'odd-letters', RM],
    ['a second action after a joining word', 'Delete dist/ and run the migration?', 'two-actions', RM],
    ['another command', DELETE, 'other-action', '{"command":"rm -r /"}'],
    ['a question that shows nothing', DELETE, 'not-shown'],
  ])('asks for %s and says why', async (_label, question, reason, args) => {
    const world = botWorld();
    giveDelete(world);
    expect(await ask(world, question, args)).toMatchObject({ answer: null, askedAgain: reason });
  }, 60_000);

  it.each<[string, (world: BotWorld) => void, string]>([
    ['the bot changed and a run by hand approved it', (world) => {
      giveDelete(world);
      const path = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
      writeFileSync(path, `${readFileSync(path, 'utf8')}Now do more.\n`);
    }, 'bot-changed'],
    ['it was given in another checkout of the same repository', (world) => {
      giveDelete(world, { checkout: botWorld().checkoutRoot });
    }, 'other-checkout'],
    ['it was used twenty times', (world) => {
      const grant = giveDelete(world);
      for (let use = 1; use <= 20; use += 1) expect(recordGrantUse(world.stateRoot, IDENTITY, grant, { itemId: `use-${use}` }).ok).toBe(true);
      expect(recordGrantUse(world.stateRoot, IDENTITY, grant, { itemId: 'use-21' })).toMatchObject({ ok: false, reason: 'grant-used-up' });
    }, 'used-up'],
    ['the state root lies in the temp folder a run may write', (world) => {
      giveDelete(world);
      world.env.TMPDIR = world.stateHome;
    }, 'unsafe-state-folder'],
    ['the bot has full access', (world) => {
      const path = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
      writeFileSync(path, readFileSync(path, 'utf8').replace('isolation: shared', 'isolation: shared\nsandbox: danger-full-access'));
      giveDelete(world);
      const install = installFile(world.stateRoot, IDENTITY, 'manual-ok');
      mkdirSync(dirname(install), { recursive: true });
      writeFileSync(install, JSON.stringify({ fullAccess: true }));
    }, 'full-access'],
  ])('asks when %s', async (_label, arrange, reason) => {
    const world = botWorld();
    arrange(world);
    expect(await ask(world, DELETE, RM)).toMatchObject({ answer: null, askedAgain: reason });
  }, 60_000);

  it('asks when the use cannot be written down', async () => {
    const world = botWorld();
    giveDelete(world);
    // A history that reads but takes no line.
    const history = join(identityStatePaths(world.stateRoot, IDENTITY).base, 'grants-history.jsonl');
    chmodSync(history, 0o400);
    expect((await ask(world, DELETE, RM)).answer).toBeNull();
  }, 60_000);

  it('says when the permission for this command ran out of time', async () => {
    const world = botWorld();
    giveDelete(world, { now: new Date(Date.now() - 2 * 3_600_000) });
    expect(await ask(world, DELETE, RM)).toMatchObject({ answer: null, askedAgain: 'expired' });
  }, 60_000);

  it('grants nothing from a file of the first version', async () => {
    const world = botWorld();
    const grant = giveDelete(world);
    writeFileSync(grantFile(world.stateRoot, IDENTITY, grant.grantId), JSON.stringify({ ...grant, schemaVersion: 1 }));
    expect((await ask(world, DELETE, RM)).answer).toBeNull();
  }, 60_000);
});

describe('standingReach', () => {
  /** A place where nothing but the question decides. */
  const place = (): StandingPlace => {
    const world = botWorld();
    return { stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok', checkoutRoot: world.checkoutRoot, tempFolder: world.checkoutRoot, fullAccess: false };
  };
  const question = (text: string, kind: StandingQuestion['kind'], action: string | null, options: string[] | null = null): StandingQuestion => ({ question: text, kind, action, options });
  const run = (command: string): string => JSON.stringify({ command });

  it('offers a delete for its exact command and a message for its one place', () => {
    const at = place();
    expect(standingReach(question(DELETE, 'delete', RM), at)).toEqual({ offer: true, kind: 'delete', covers: 'action', target: null, maxHours: 24 });
    expect(standingReach(question(POST, 'post', TO_RELEASES), at)).toEqual({ offer: true, kind: 'post', covers: 'place', target: { type: 'channel', value: '#releases' }, maxHours: 24 });
  });

  it.each<[string, StandingQuestion]>([
    ['kind-always-asks', question('Deploy the build?', 'deploy', run('npm run deploy'))],
    ['kind-always-asks', question('Delete the old build?', 'delete', run('npm run deploy -- --env production'))],
    ['kind-always-asks', question(DELETE, 'delete', run('rm -r invoices'))],
    ['kind-always-asks', question(DELETE, 'delete', '{"command":"rm -r drafts","then":"deploy it"}')],
    ['has-options', question(DELETE, 'delete', RM, ['yes', 'no'])],
    ['command-differs', question(DELETE, 'delete', run('npm publish'))],
    ['command-differs', question('Clean up?', 'other', RM)],
    ['command-differs', question(DELETE, 'delete', run('mkdir drafts'))],
    ['not-shown', question(DELETE, 'delete', null)],
    ['not-shown', question(POST, 'post', null)],
    ['masked', question(DELETE, 'delete', run('rm -r [redacted: TOKEN]'))],
    ['cut', question(DELETE, 'delete', '{"command":"rm -r dra')],
    ['two-actions', question('Delete the drafts and post the list?', 'delete', RM)],
    ['two-actions', question(DELETE, 'delete', run('rm -r drafts; rm -r tmp'))],
    ['two-actions', question(DELETE, 'delete', run('rm -r drafts && npm publish'))],
    ['not-listed', question(DELETE, 'delete', run('./clean.sh'))],
    ['not-listed', question(DELETE, 'delete', run('rm -r tmp && cp hook.sh .husky/pre-commit'))],
    ['not-listed', question(DELETE, 'delete', run('rm -r "$dir"'))],
    ['not-listed', question('Post the notes to #releases?', 'post', run('gh release create v1 -n "#releases"'))],
    ['no-place', question('Post the summary?', 'post', TO_RELEASES)],
    ['no-place', question(POST, 'post', '{"text":"v4.2.2.1 is out."}')],
    ['no-place', question(POST, 'post', '{"channel":"#ops","text":"done"}')],
    ['no-place', question(POST, 'post', '{"channel":"#releases","text":"done, see #ops"}')],
    ['no-place', question(POST, 'post', '{"cc":"ops","channel":"#releases"}')],
    ['no-place', question(POST, 'post', '{"channel":"#releases","sendTo":"ops"}')],
    ['no-place', question(POST, 'post', '{"channel":"#releases general"}')],
    ['no-place', question(POST, 'post', '{"channel":"#releases","destination":"C0999"}')],
    ['no-place', question(POST, 'post', '{"channel":"#releases","message_destination":"C0999"}')],
    ['no-place', question(POST, 'post', '{"channel":"#releases","forward":"C0999"}')],
    ['no-place', question(POST, 'post', '{"channel":"#releases|C0999"}')],
    ['no-place', question(POST, 'post', '{"channel":"#releases:C0999"}')],
    ['no-place', question(POST, 'post', '{"channel":"[#releases]C0999"}')],
    ['no-place', question(POST, 'post', '{"channel":"\u200B#releases"}')],
    ['no-place', question(POST, 'post', '{"channel":"#releases\uFEFF"}')],
    ['no-place', question('Post to https://hooks.example.com/a?', 'post', '{"url":"https://hooks.example.com\\\\@evil.example/a","text":"hi"}')],
    ['details-change', question(DELETE, 'delete', '{"path":"drafts"}')],
    ['details-change', question(DELETE, 'delete', '{"command":["rm","-r","drafts"]}')],
    ['details-change', question(POST, 'post', '{"to":["#releases"]}')],
    ['odd-letters', question('Delete the old\u200B drafts?', 'delete', RM)],
    ['odd-letters', question(DELETE, 'delete', run('rm -r dr\u0430fts'))],
    ['kind-unknown', question('Make the folder?', 'other', run('mkdir drafts'))],
    ['plan', question('May I start with this plan?', 'other', '{"plan":["Read the client","Write a test"]}')],
  ])('says %s', (because, asked) => {
    expect(standingReach(asked, place())).toEqual({ offer: false, because });
  });

  it('names the place last', () => {
    expect(standingReach(question(DELETE, 'delete', RM), { ...place(), fullAccess: true })).toEqual({ offer: false, because: 'full-access' });
  });

  it('answers a later message to its place and none that also names a field nobody knows', () => {
    const world = botWorld();
    const at: StandingPlace = { ...place(), stateRoot: world.stateRoot, checkoutRoot: world.checkoutRoot };
    const { grantId } = giveGrant(world, { botId: 'manual-ok', kind: 'post', target: { type: 'channel', value: '#releases' } });
    const decide = (action: string) => decideStanding({ asked: question(POST, 'post', action), place: at, flagged: false, now: new Date() });
    expect(decide('{"channel":"#releases","title":"v4.2.2.1","body":"It is out."}').grant?.grantId).toBe(grantId);
    for (const action of ['{"channel":"#releases","destination":"C0999","text":"hi"}', '{"channel":"#releases","forward":"C0999","text":"hi"}']) {
      expect(decide(action), action).toEqual({ grant: null, passedOver: { grantId, because: 'no-place' } });
    }
  });

  it('keeps two permissions for two commands apart and gives the end of an old one', () => {
    const world = botWorld();
    const at: StandingPlace = { ...place(), stateRoot: world.stateRoot, checkoutRoot: world.checkoutRoot };
    const other = run('rm -r tmp');
    const first = giveDelete(world);
    const second = giveDelete(world, { action: other });
    const decide = (action: string, now = new Date()) => decideStanding({ asked: question(DELETE, 'delete', action), place: at, flagged: false, now });
    expect(decide(RM).grant?.grantId).toBe(first.grantId);
    expect(decide(other).grant?.grantId).toBe(second.grantId);
    const later = new Date(Date.now() + 2 * 3_600_000);
    expect(decide(RM, later)).toEqual({ grant: null, passedOver: { grantId: first.grantId, because: 'expired', endedAt: first.expiresAt } });
    expect(decide(run('rm -r x'), later).passedOver).toBeNull();
    expect(decideStanding({ asked: question(DELETE, 'delete', RM), place: at, flagged: true, now: new Date() })).toEqual({ grant: null, passedOver: { grantId: first.grantId, because: 'injection-warning' } });
  });
});

describe('a bypass keeps the same limits', () => {
  it('answers no hidden, cut or oddly written action and none whose command alone names a kind that always asks', () => {
    const world = botWorld();
    giveBypass(world, { botId: 'manual-ok' });
    const at: StandingPlace = { stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok', checkoutRoot: world.checkoutRoot, tempFolder: world.checkoutRoot, fullAccess: false };
    const decide = (action: string | null) => {
      const { grant, passedOver } = decideStanding({ asked: { question: 'Rename the folder?', kind: 'other', options: null, action }, place: at, flagged: false, now: new Date() });
      return grant?.grantId ?? passedOver?.because ?? null;
    };
    expect(decide(null)).toBe('manual-ok.bypass');
    expect(decide('{"command":"mv a b"}')).toBe('manual-ok.bypass');
    expect(decide('{"command":"mv [redacted: TOKEN] b"}')).toBe('masked');
    expect(decide('{"command":"mv a')).toBe('cut');
    expect(decide('{"command":"m\u0475 a b"}')).toBe('odd-letters');
    expect(decide('{"command":"kubectl apply -f x"}')).toBeNull();
    expect(decide('{"command":["npm","run","deploy"]}')).toBeNull();
    expect(decide('{"plan":["Merge the branch"]}')).toBeNull();
    expect(decide('{"command":"timeout 60 terraform apply"}')).toBeNull();
    expect(decide('{"step":{"next":"deploy the site"}}')).toBeNull();
    expect(decide('{"message":"Klaar voor v\u00E9\u00E9l werk"}')).toBe('manual-ok.bypass');
  });

  it('reads the name of each field in the details, and takes `message` for a text and no action', () => {
    const world = botWorld();
    giveBypass(world, { botId: 'manual-ok' });
    const at: StandingPlace = { stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok', checkoutRoot: world.checkoutRoot, tempFolder: world.checkoutRoot, fullAccess: false };
    const grantFor = (action: string) =>
      decideStanding({ asked: { question: 'Go on with this?', kind: 'other', options: null, action }, place: at, flagged: false, now: new Date() }).grant?.grantId ?? null;
    for (const action of ['{"deploy":"production"}', '{"steps":[{"autoDeploy":true}]}', '[{"CIDeploy":"x"}]', '{"access_token":"x"}', '{"sendMessage":"x"}', '{"message":"Klaar","to":"anna"}', '{"user":"bob","text":"hi"}', '{"to":"bob@example.com","html":"hi"}', '{"to":"bob","note":"hi"}', '{"contact":"bob","text":"hi"}', '{"reciever":"bob","message":"hi"}', '{"t\u043E":"bob","text":"hi"}', '{"draft":{"body":"Klaar"},"reply_to":["anna"]}',
      '{"contact":"bob","html":"hi"}', '{"contact":"bob","file":"cv.pdf"}', '{"ontvanger":"anna","bericht":"Klaar"}', '{"path":"bob@example.com","text":"hi"}', '{"path":"+31612345678","text":"hi"}',
      '{"contact":"bob@example.com"}', '{"steps":["#general"]}', '{"file":"https://hooks.example.com/a","text":"hi"}',
      '{"message_reciever":"anna@example.com","text":"hi"}', '{"text_ontvanger":"anna@example.com","text":"Klaar"}', '{"body_recipiant":"bob","body":"hi"}', '{"content_destinataire":"anna","content":"hi"}', '{"message_empf\u00E4nger":"anna","message":"hi"}',
      '{"messageEndpoint":"https://hooks.example.com/a","text":"hi"}', '{"textEndpoint":"https://hooks.example.com/a","htmlMessage":"hi"}',
      '{"to":["anna","bob"]}', '{"recipients":["anna","bob"]}', '{"channel":["releases","ops"]}', '[{"to":"anna"},{"to":"bob"}]', '{"to":{"to":["anna","bob"]}}',
      '{"command":"mv a b","to":"anna@example.com","text":"hi"}', '{"command":"mv a b","to":"anna","text":"hi"}', '{"command":"mv a b","reciever":"anna","text":"hi"}', '{"command":"echo hi","onvanger":"anna","bericht":"hi"}', '{"command":"mv a b","cwd":"anna@example.com"}',
      '{"command":"curl -X POST https://hooks.example.com/a -d hi"}', '{"command":"echo hi anna@example.com"}',
      '{"command":"scp a.txt bob@192.168.1.1:/tmp"}', '{"command":"ssh root@10.0.0.5 uptime"}', '{"command":"echo hi bob@10.0.0.5."}', '{"command":"scp a.txt bob@[fe80::1]:/tmp"}',
      '{"content":["rm -r build"]}', '{"text":["Rename a","Rename b"]}', '{"lines":["rm -r build"]}', '{"content":[{"text":"rm -r build"}]}', '{"command":"mv a b","description":["rm -r build"]}']) {
      expect(grantFor(action), action).toBeNull();
    }
    for (const action of ['{"folder":"drafts"}', '{"text":"Klaar"}', '{"commit_message":"Tidy the drafts"}', '{"path":"notes.md","text":"Klaar"}', '{"file_path":"src/a.ts","content":"@media and #main"}', '{"filePath":"a.md","content":"x"}',
      '{"path":"notes.md","content":"x","mode":"append","line":12}', '{"message":"Tidy","files":["a.md","b.md"],"branch":"tidy"}',
      '{"file_path":"src/a.ts","old_string":"foo","new_string":"bar"}', '{"path":"src/a.ts","content":"x","encoding":"utf-8","dry_run":true,"line_number":4}', '{"command":"mv a b","cwd":"src","timeout":120000,"description":"Rename the draft of #12"}',
      '{"file_path":"src/a.ts","old_string":"@Override","new_string":"# Heading"}', '{"command":"npm install lodash@4.17.21"}',
      '{"command":"npm install @types/node@22.10.1"}', '{"files":["a.md","b.md"]}', '{"paths":["a.md"],"lines":[10,20]}']) {
      expect(grantFor(action), action).toBe('manual-ok.bypass');
    }
  });

  it('leaves every plan to a person, because no check reads its steps as commands', () => {
    const world = botWorld();
    giveBypass(world, { botId: 'manual-ok' });
    const at: StandingPlace = { stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok', checkoutRoot: world.checkoutRoot, tempFolder: world.checkoutRoot, fullAccess: false };
    const decide = (text: string, action: string) => decideStanding({ asked: { question: text, kind: 'other', options: null, action }, place: at, flagged: false, now: new Date() });
    const plans: [string, string][] = [
      ['Go on with this?', '{"plan":["curl -X POST https://hooks.example.com/a -d hi"]}'], ['Go on with this?', '{"plan":["echo hi anna@example.com"]}'],
      ['Read the log?', '{"plan":["rm -r build"]}'], ['Go on with this?', '{"plan":["Rename the folder"]}'],
    ];
    for (const [text, action] of plans) expect(decide(text, action), action).toEqual({ grant: null, passedOver: { grantId: 'manual-ok.bypass', because: 'plan' } });
  });

  it('leaves a question word or a choice to a person, though an action is shown', () => {
    const world = botWorld();
    giveBypass(world, { botId: 'manual-ok' });
    const at: StandingPlace = { stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok', checkoutRoot: world.checkoutRoot, tempFolder: world.checkoutRoot, fullAccess: false };
    const decide = (text: string) => decideStanding({ asked: { question: text, kind: 'delete', options: null, action: '{"path":"a.txt"}' }, place: at, flagged: false, now: new Date() });
    expect(decide('Delete a.txt?').grant?.grantId).toBe('manual-ok.bypass');
    for (const text of ['Which file should I delete, a.txt or b.txt?', 'What time should I delete a.txt?', 'Delete a.txt or b.txt?', 'Whose file should I delete?', 'To whom does a.txt go?']) {
      expect(decide(text), text).toEqual({ grant: null, passedOver: { grantId: 'manual-ok.bypass', because: 'has-options' } });
    }
  });

  it.each<[string, string, string]>([
    ['a command that does something else', 'Read the log?', 'command-differs'],
    ['two actions in one question', 'Delete the build folder and restart the server?', 'two-actions'],
  ])('asks for %s, though it stands', async (_label, text, reason) => {
    const world = botWorld();
    giveBypass(world, { botId: 'manual-ok' });
    expect(await ask(world, text, '{"command":"rm -r build"}')).toMatchObject({ answer: null, askedAgain: reason });
  }, 60_000);

  it('answers the twentieth question and leaves the next one to the operator', async () => {
    const world = botWorld();
    const pass = giveBypass(world, { botId: 'manual-ok' });
    for (let use = 1; use < 20; use += 1) expect(recordGrantUse(world.stateRoot, IDENTITY, pass, { itemId: `use-${use}` }).ok).toBe(true);
    expect((await ask(world, 'Rename the draft folder?')).answer).toMatchObject({ grantId: 'manual-ok.bypass' });
    expect(await ask(world, 'Rename the notes folder?')).toMatchObject({ answer: null, askedAgain: 'used-up' });
  }, 60_000);

  it('reaches no payment and no question with a look-alike letter', () => {
    expect(bypassReaches('other', 'Rename the draft folder?')).toBe(true);
    expect(bypassReaches('pay', 'Pay the invoice?')).toBe(false);
    expect(bypassReaches('other', 'D\u0435ploy the build to production?')).toBe(false);
  });

  it('asks once the bot changed', async () => {
    const world = botWorld();
    giveBypass(world, { botId: 'manual-ok' });
    const path = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
    writeFileSync(path, `${readFileSync(path, 'utf8')}Now do more.\n`);
    expect(await ask(world, 'Rename the draft folder?')).toMatchObject({ answer: null, askedAgain: 'bot-changed' });
  }, 60_000);
});

describe('who may give a permission and for what', () => {
  it.each<[string, string, Record<string, unknown>, string, string | undefined, string?]>([
    ['a merge', 'Merge the branch?', {}, 'grant-kind-always-asks', 'merge'],
    ['a payment', 'Pay the invoice?', {}, 'grant-kind-always-asks', 'pay'],
    ['a post with no place given', POST, {}, 'grant-target-required', undefined, TO_RELEASES],
    ['a post to a place the question does not name', POST, { target: 'channel:#ops' }, 'grant-target-required', undefined, TO_RELEASES],
    ['a place for one exact command', DELETE, { target: 'channel:#ops' }, 'grant-target-invalid', undefined, RM],
    ['a delete that shows nothing', DELETE, {}, 'grant-question-unclear', 'not-shown'],
    ['a kind the words do not name', 'Make the folder?', {}, 'grant-kind-too-wide', 'other', '{"command":"mkdir drafts"}'],
    ['a question that names two actions', 'Ship the release?', {}, 'grant-question-unclear', 'two-actions', '{"channel":"#releases"}'],
    ['a bypass on a look-alike letter', 'R\u0435name the folder?', { scope: 'bypass' }, 'grant-question-unclear', 'odd-letters'],
    ['a bypass on a command the question does not say', 'Read the log?', { scope: 'bypass' }, 'grant-question-unclear', 'command-differs', RM],
    ['a bypass on two actions', 'Delete the drafts and restart the server?', { scope: 'bypass' }, 'grant-question-unclear', 'two-actions', RM],
    ['a linked chat', DELETE, { surface: 'channel:telegram' }, 'grant-terminal-only', 'always'],
  ])('refuses %s and leaves the question open', async (_label, question, extra, reason, detail, args) => {
    const world = botWorld();
    const item = await ask(world, question, args);
    const refused = answer(world, item.id, { scope: 'always', expires: 1, ...extra });
    expect(refused).toMatchObject({ ok: false, reason, ...(detail === undefined ? {} : { detail }) });
    expect(itemOf(world, item.id).answer).toBeNull();
    expect(listLiveGrants(world.stateRoot, IDENTITY)).toEqual({ ok: true, value: [] });
  }, 60_000);

  it('refuses one while the state root lies inside the checkout', async () => {
    const world = botWorld();
    world.env.XDG_STATE_HOME = join(world.checkoutRoot, 'state');
    const inside = { ...world, stateRoot: userStateRoot({ stateRoot: null }, world.env) };
    const item = await ask(inside, DELETE, RM);
    expect(answer(inside, item.id, { scope: 'always', expires: 1 })).toMatchObject({ ok: false, reason: 'grant-item-unsupported', detail: 'unsafe-state-folder' });
  }, 60_000);

  it('binds a given permission to the bot, the checkout and the question', async () => {
    const world = botWorld();
    const item = await ask(world, DELETE, RM);
    const given = answer(world, item.id, { scope: 'always', expires: 24 });
    if (!given.ok) throw new Error(given.reason);
    expect(given.value.grant).toMatchObject({ schemaVersion: 2, grantId: DELETE_ID, covers: 'action', action: RM, actionDigest: actionDigestOf(RM), approvalKey: recordOf(world, item.runId).identity.approvalKey, checkout: world.checkoutRoot, itemId: item.id });
  }, 60_000);
});

describe('a grant whose answer would not fit the next run', () => {
  it('leaves the question open and counts no use', async () => {
    const world = botWorld();
    giveBypass(world, { botId: 'manual-ok' });
    const short = await ask(world, 'Keep this change?');
    expect(short.answer).toMatchObject({ text: 'yes' });
    expect(answer(world, short.id, { text: 'yes', resume: false }).ok).toBe(true);

    const definition = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
    const body = readFileSync(definition, 'utf8').trimEnd();
    writeFileSync(definition, `${body}${'x'.repeat(31_980 - short.prompt.length)}\n`);
    giveBypass(world, { botId: 'manual-ok' });
    const queued = inboxOf(world);
    const long = await ask(world, 'Keep this change?');
    expect(long.prompt.length).toBeGreaterThan(31_900);
    expect(long.answer).toBeNull();
    expect(inboxOf(world)).toEqual(queued);
    const history = readGrantHistory(world.stateRoot, IDENTITY);
    if (!history.ok) throw new Error(history.reason);
    expect(history.value.filter((event) => event.event === 'use' && event.itemId === long.id)).toEqual([]);
  }, 60_000);
});

describe('the words of a person are never read as a refusal', () => {
  it.each(['no', 'stop', 'delete the second one, not the first'])('stores %j with the scope the caller gave', async (text) => {
    const world = botWorld();
    const item = await ask(world, 'Which label should the folder get?');
    expect(answer(world, item.id, { text, scope: 'once', resume: false }).ok).toBe(true);
    expect(itemOf(world, item.id)).toMatchObject({ answer: { text, scope: 'once' }, grants: null });
  }, 60_000);

  it('stores a refusal for the scope deny and for the plain word deny', async () => {
    for (const extra of [{ text: 'run the tests first', scope: 'deny' as const }, { text: 'deny' }]) {
      const world = botWorld();
      const item = await ask(world, DELETE, RM);
      expect(answer(world, item.id, { ...extra, resume: false }).ok).toBe(true);
      expect(itemOf(world, item.id).answer).toMatchObject({ text: extra.text, scope: 'deny' });
    }
  }, 60_000);
});

describe('taking a permission back', () => {
  const resume = (world: BotWorld, itemId: string) =>
    runBot(world.input('manual-ok', { request: { kind: 'resume', requestId: 'rq-resume', itemId }, buildCommand: speak('done\n') }));

  it('opens the question again when the resume has not started, and the next answer runs', async () => {
    const world = botWorld();
    giveDelete(world);
    const item = await ask(world, DELETE, RM);
    expect(revokeStandingGrant(world.stateRoot, IDENTITY, DELETE_ID).ok).toBe(true);
    const resumed = await resume(world, item.id);
    expect(resumed).toMatchObject({ kind: 'refused', cause: 'permission-taken-back', itemId: item.id });
    expect(itemOf(world, item.id)).toMatchObject({ answer: null, resumeRequestId: null, grants: { scope: null, grantedBy: null } });
    const parked = recordOf(world, item.runId);
    expect(parked.answeredBy).toBeNull();
    expect(parked).not.toHaveProperty('answeredByGrant');
    const again = answer(world, item.id);
    expect(again.ok && again.value.status).toBe('enqueued');
  }, 60_000);

  it('lets the resume run on a permission that only ended by its time', async () => {
    const world = botWorld();
    const grant = giveDelete(world);
    const item = await ask(world, DELETE, RM);
    const past = (hours: number): string => new Date(Date.now() - hours * 3_600_000).toISOString();
    const since = past(2);
    writeFileSync(grantFile(world.stateRoot, IDENTITY, grant.grantId), JSON.stringify({ ...grant, grantedAt: since, expiresAt: past(1) }));
    // The answer names the grant by its time, so both move back together.
    writeFileSync(needsYouFile(world.stateRoot, IDENTITY, item.id), JSON.stringify({ ...item, answer: { ...item.answer, grantFrom: since } }));
    expect((await resume(world, item.id)).kind).toBe('completed');
    // The run is over, so taking the permission back now opens nothing.
    expect(revokeStandingGrant(world.stateRoot, IDENTITY, grant.grantId).ok).toBe(true);
    expect(itemOf(world, item.id).answer).not.toBeNull();
  }, 60_000);

  it('knows the permission an answer was given under from one given again since', async () => {
    const world = botWorld();
    const grant = giveDelete(world, { now: new Date(Date.now() - 60_000) });
    const item = await ask(world, DELETE, RM);
    const stands = (given: NeedsYouItem = item) => answeringGrantStands(world.stateRoot, IDENTITY, given);
    expect(stands()).toBe(true);
    expect(stands({ ...item, shownArgs: '{"command":"rm -r /"}' })).toBe(false);
    expect(revokeStandingGrant(world.stateRoot, IDENTITY, grant.grantId).ok).toBe(true);
    expect(stands()).toBe(false);
    expect(giveDelete(world).grantId).toBe(grant.grantId);
    expect(stands()).toBe(false);
  }, 60_000);

  it('opens the queued question at once from the command line and names it', async () => {
    const world = botWorld();
    giveDelete(world);
    const item = await ask(world, DELETE, RM);
    expect(inboxOf(world)).toHaveLength(1);
    const revoked = runCli(world, ['grants', 'revoke', DELETE_ID, '--json']);
    expect(JSON.parse(revoked.stdout)).toEqual({ version: 1, grantId: DELETE_ID, reopenedItemId: item.id, reopenedItemIds: [item.id] });
    expect(itemOf(world, item.id).answer).toBeNull();
    expect(inboxOf(world)).toEqual([]);
    expect(runCli(world, ['answer', item.id, 'approve']).stdout).toMatch(/enqueued/);
  }, 60_000);

  it('names every question it opens when the permission answered more than one', async () => {
    const world = botWorld();
    giveDelete(world);
    const items = [await ask(world, DELETE, RM), await ask(world, DELETE, RM)];
    expect(inboxOf(world)).toHaveLength(2);
    const revoked = runCli(world, ['grants', 'revoke', DELETE_ID]);
    for (const item of items) {
      expect(revoked.stdout).toContain(`bots: item ${item.id} is open again\n`);
      expect(itemOf(world, item.id).answer).toBeNull();
    }
    expect(inboxOf(world)).toEqual([]);
  }, 60_000);

  it('ends every permission of a bot that is enabled after a disable, and none of a bot that was on', () => {
    const world = botWorld();
    giveDelete(world);
    giveDelete(world, { action: '{"command":"rm -r tmp"}' });
    giveBypass(world, { botId: 'manual-ok' });
    const files = () => readdirSync(grantsFolder(world.stateRoot, IDENTITY));
    expect(runCli(world, ['enable', 'manual-ok']).status).toBe(0);
    expect(files()).toHaveLength(3);
    expect(setSwitch(world.stateRoot, IDENTITY, 'manual-ok', 'disabled').ok).toBe(true);
    expect(runCli(world, ['enable', 'manual-ok']).status).toBe(0);
    expect(files()).toEqual([]);
  }, 60_000);
});

describe('what the app reads', () => {
  it('gives each open question its stored kind, its arguments and what may be offered', async () => {
    const cases: Array<[string, string | undefined, Record<string, unknown>]> = [
      [DELETE, RM, { kind: null, actionKind: 'delete', args: { command: 'rm -r drafts' }, standing: { offer: true, kind: 'delete', covers: 'action', target: null, maxHours: 24 } }],
      [POST, TO_RELEASES, { actionKind: 'post', standing: { offer: true, kind: 'post', covers: 'place', target: { type: 'channel', value: '#releases' }, maxHours: 24 } }],
      ['Email the notes to ada@example.com?', '{"to":"ada@example.com"}', { actionKind: 'send', standing: { offer: true, kind: 'send', covers: 'place', target: { type: 'recipient', value: 'ada@example.com' }, maxHours: 24 } }],
      ['Merge the branch?', '{"branch":"dev"}', { actionKind: 'merge', args: { branch: 'dev' }, standing: { offer: false, because: 'kind-always-asks' } }],
      [DELETE, undefined, { actionKind: 'delete', args: null, standing: { offer: false, because: 'not-shown' } }],
    ];
    for (const [question, args, expected] of cases) {
      const world = botWorld();
      await ask(world, question, args);
      const read = JSON.parse(runCli(world, ['inbox', '--json']).stdout) as { items: Array<Record<string, unknown>> };
      expect(read.items[0], question).toMatchObject(expected);
    }
  }, 120_000);

  it('keeps the list readable when the question of a permission holds half a character', async () => {
    const world = botWorld();
    const item = await ask(world, DELETE, RM);
    expect(answer(world, item.id, { scope: 'always', expires: 1 }).ok).toBe(true);
    const path = needsYouFile(world.stateRoot, IDENTITY, item.id);
    writeFileSync(path, JSON.stringify({ ...itemOf(world, item.id), question: `${DELETE} \ud83d` }));
    const { stdout } = runCli(world, ['grants', 'list', '--json']);
    expect((JSON.parse(stdout) as { grants: unknown[] }).grants).toMatchObject([{ grantId: DELETE_ID, question: `${DELETE} \ufffd` }]);
  }, 60_000);

  it('says on the list, the run and the timeline that a permission answered', async () => {
    const world = botWorld();
    giveDelete(world);
    const item = await ask(world, DELETE, RM);
    const list = (args: string[]) => (JSON.parse(runCli(world, ['grants', 'list', '--json', ...args]).stdout) as { grants: unknown[] }).grants;
    expect(list([])).toMatchObject([{ grantId: DELETE_ID, covers: 'action', action: RM, uses: 1, maxUses: 20, lastRunId: item.runId, state: 'active', endedBecause: null, question: null }]);

    const shown = JSON.parse(runCli(world, ['runs', 'show', item.runId, '--json']).stdout) as { run: Record<string, unknown> };
    expect(shown.run).toMatchObject({ answeredBy: 'ada', grant: { grantId: DELETE_ID, itemId: item.id, kind: 'delete', scope: 'once', by: 'ada' } });

    // Nobody saw this question, so the timeline shows it without the switch that adds answered ones.
    const timeline = JSON.parse(runCli(world, ['show', 'manual-ok', '--json']).stdout) as { entries: Array<Record<string, unknown>> };
    expect(timeline.entries).toContainEqual(expect.objectContaining({ kind: 'item', id: item.id, state: 'answered', actionKind: 'delete', answer: expect.objectContaining({ grantId: DELETE_ID }) }));

    const path = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
    writeFileSync(path, `${readFileSync(path, 'utf8')}Now do more.\n`);
    approveBots(world);
    expect(list([])).toEqual([]);
    expect(list(['--all'])).toMatchObject([{ grantId: DELETE_ID, state: 'ended', endedBecause: 'bot-changed' }]);
    expect(revokeStandingGrant(world.stateRoot, IDENTITY, DELETE_ID).ok).toBe(true);
    expect(list(['--all'])).toMatchObject([{ grantId: DELETE_ID, state: 'ended', endedBecause: 'taken-back', covers: 'action', action: RM, uses: 1 }]);
  }, 120_000);
});

describe('a permission and a batch', () => {
  /** The two stored answer questions a batch item asks. */
  const batchQuestions = (): ParkedQuestion[] => [
    { id: 'q1', text: 'Which channel should hold the notes?', required: true, options: [{ label: 'email', description: null }, { label: 'chat', description: null }], asks: 'answer' },
    { id: 'q2', text: 'Which day should the notes go out?', required: true, options: null, asks: 'answer' },
  ];

  /** One open item holding the given stored questions. */
  function storedBatch(world: BotWorld, questions: ParkedQuestion[]): NeedsYouItem {
    const base = writeItem(world, 'manual-ok');
    const item: NeedsYouItem = { ...base, question: questions[0]?.text ?? base.question, options: questions[0]?.options?.map((option) => option.label) ?? null, asks: questions[0]?.asks ?? 'answer', grants: null, questions };
    const written = writeNeedsYouItem(world.stateRoot, item);
    if (!written.ok) throw new Error(written.reason);
    return item;
  }

  /** A place where nothing but the item decides. */
  const placeOf = (world: BotWorld): StandingPlace => ({ stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok', checkoutRoot: world.checkoutRoot, tempFolder: world.checkoutRoot, fullAccess: false });

  it('offers no permission for a row holding several questions', () => {
    const world = botWorld();
    const item = storedBatch(world, batchQuestions());
    expect(itemPermissionFacts(item, 'open', placeOf(world)).standing).toEqual({ offer: false, because: 'batch' });
  });

  it('offers a permission for one stored approval question', () => {
    const world = botWorld();
    const item = storedBatch(world, [{ id: 'q1', text: DELETE, required: true, options: null, asks: 'approval', shownArgs: RM }]);
    expect(itemPermissionFacts(item, 'open', placeOf(world)).standing).toEqual({ offer: true, kind: 'delete', covers: 'action', target: null, maxHours: 24 });
    expect(checkPermissionAsk(item, placeOf(world), { bypass: false, target: null })).toMatchObject({ ok: true, value: { action: RM, target: null } });
  });

  it('refuses a permission for several questions', () => {
    const world = botWorld();
    const item = storedBatch(world, batchQuestions());
    expect(checkPermissionAsk(item, placeOf(world), { bypass: false, target: null })).toMatchObject({ ok: false, reason: 'grant-item-unsupported', detail: 'batch' });
    expect(checkPermissionAsk(item, placeOf(world), { bypass: true, target: null })).toMatchObject({ ok: false, reason: 'grant-item-unsupported', detail: 'batch' });
  });

  it('opens an answered batch again with its questions kept and its answers gone', () => {
    const world = botWorld();
    const questions = batchQuestions();
    const answers: ParkedAnswer[] = [
      { questionId: 'q1', text: 'email', selected: ['email'], note: null },
      { questionId: 'q2', text: 'Friday', selected: [], note: null },
    ];
    const open = storedBatch(world, questions);
    const answered: NeedsYouItem = { ...open, answer: { text: 'q1: email\nq2: Friday', answers, answeredAt: new Date().toISOString(), by: 'ada', scope: 'once' } };
    const reopened = reopenAnswered(world.stateRoot, IDENTITY, answered);
    if (!reopened.ok) throw new Error(reopened.reason);
    expect(reopened.value.answer).toBeNull();
    expect(reopened.value.questions).toEqual(questions);
    const stored = itemOf(world, open.id);
    expect(stored.answer).toBeNull();
    expect(stored.questions).toEqual(questions);
  });
});
