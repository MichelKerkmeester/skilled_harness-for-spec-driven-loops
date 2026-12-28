// ───────────────────────────────────────────────────────────────────
// MODULE: Action Kind Tests
// ───────────────────────────────────────────────────────────────────
//
// The six kinds resolve in the plan's order and a declaration is a floor
// rather than an override, so the scan reads the whole question as whole
// words only.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  ACTION_KINDS,
  ACTION_WORDS,
  ALL_ACTION_KINDS,
  bypassReaches,
  classifyAction,
  clipAction,
  commandMentions,
  declaredKinds,
  GRANT_EXCLUDED_WORDS,
  grantKinds,
  hasOddCommandLetters,
  matchedKinds,
  mentionedKinds,
  stricterKind,
  wordKind,
} from '../lib/action-kind.js';
import { STRESS } from './stress-support.js';
import { HAS_SKILLED, REAL_CHECKOUT } from './support.js';

type Kind = (typeof ACTION_KINDS)[number];

type Golden = {
  order: string[];
  fallback: string;
  kinds: Array<{ kind: string; words: string[]; sample: string; expected: string }>;
  cases: Array<{ name: string; question: string; declared?: string; expected: string }>;
};

const GOLDEN_PATH = join(REAL_CHECKOUT, 'specs', 'system-skilled-bots', '003-openbot-parity-build', '006-approval-grants', 'design', 'fixtures', 'action-kinds.json');

// A tree without the specs fixtures has no golden to hold these cases to,
// so the file still loads and only the cases that read it stand down.
const GOLDEN: Golden = existsSync(GOLDEN_PATH)
  ? (JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) as Golden)
  : { order: [], fallback: '', kinds: [], cases: [] };

describe('classifyAction', () => {
  it.skipIf(!HAS_SKILLED)("tests the six kinds in the plan's order (needs the specs action-kinds fixture)", () => {
    expect(ACTION_KINDS).toEqual(GOLDEN.order);
    expect(ALL_ACTION_KINDS[ALL_ACTION_KINDS.length - 1]).toBe('other');

    for (const entry of GOLDEN.kinds) {
      expect(ACTION_WORDS[entry.kind as Kind], entry.kind).toEqual(entry.words);
      expect(classifyAction(entry.sample), entry.kind).toEqual({ ok: true, value: entry.expected });
    }

    expect(classifyAction('pay the invoice and delete the receipt')).toEqual({ ok: true, value: 'pay' });
    expect(classifyAction('I will tidy the notes. Delete the production database?')).toEqual({ ok: true, value: 'delete' });
  });

  it('reads the whole question', () => {
    expect(classifyAction('I will tidy the notes. Delete the production database?')).toEqual({ ok: true, value: 'delete' });
    expect(classifyAction('The docs say "delete the row" as an example. Shall I update the docs?')).toEqual({ ok: true, value: 'delete' });
    expect(classifyAction('Which branch should I start from?')).toEqual({ ok: true, value: 'other' });
    expect(classifyAction('')).toEqual({ ok: true, value: 'other' });

    const filler = 'lorem ipsum dolor sit amet '.repeat(200);
    const long = `${filler.slice(0, 3991)}delete it`;
    expect(long).toHaveLength(4000);
    expect(classifyAction(long)).toEqual({ ok: true, value: 'delete' });
    expect(clipAction(long)).toHaveLength(120);
    expect(clipAction(long)).toBe(long.slice(0, 120));
  });

  it('never ends a clipped action in half an emoji', () => {
    expect(clipAction(`${'a'.repeat(119)}\u{1f4e6} more`)).toBe(`${'a'.repeat(119)}\ufffd`);
    expect(clipAction(`${'a'.repeat(118)}\u{1f4e6} more`)).toBe(`${'a'.repeat(118)}\u{1f4e6}`);
  });

  it('matches a whole word only', () => {
    expect(classifyAction('postpone the buyer call')).toEqual({ ok: true, value: 'other' });
    expect(classifyAction('Notify the buyer')).toEqual({ ok: true, value: 'send' });
    expect(classifyAction('Rotate the API-key')).toEqual({ ok: true, value: 'credentials' });
    expect(classifyAction('api  key')).toEqual({ ok: true, value: 'other' });
    expect(classifyAction('DELETE the row')).toEqual({ ok: true, value: 'delete' });
    expect(classifyAction('the payday')).toEqual({ ok: true, value: 'other' });
  });

  it('removes the declaration tokens before the scan', () => {
    expect(classifyAction('[ACTION: send] [ACTION: pay] Notify the buyer')).toEqual({ ok: true, value: 'pay' });
    expect(classifyAction('[ACTION: post] Which branch?')).toEqual({ ok: true, value: 'post' });
  });
});

describe('the ACTION line', () => {
  it.skipIf(!HAS_SKILLED)('takes the declared kind as a floor (needs the specs action-kinds fixture)', () => {
    expect(classifyAction('[ACTION: pay] Settle the account')).toEqual({ ok: true, value: 'pay' });
    expect(classifyAction('[ACTION: other] Delete the production database?')).toEqual({ ok: true, value: 'delete' });
    expect(classifyAction('[ACTION: delete] Pay the invoice')).toEqual({ ok: true, value: 'pay' });
    expect(classifyAction('[ACTION: transfer] Move the balance')).toEqual({ ok: false, reason: 'action-kind-invalid', detail: 'transfer' });

    for (const row of GOLDEN.cases.filter((entry) => entry.declared !== undefined)) {
      const result = classifyAction(row.question);
      if (row.expected === 'action-kind-invalid') {
        expect(result, row.name).toEqual({ ok: false, reason: 'action-kind-invalid', detail: row.declared });
      } else {
        expect(result, row.name).toEqual({ ok: true, value: row.expected });
      }
    }

    expect(stricterKind('post', 'pay')).toBe('pay');
  });

  it('places a question by an excluded word but grants it only through another word', () => {
    expect(GRANT_EXCLUDED_WORDS).toEqual(['order', 'transfer', 'charge', 'upgrade', 'release']);
    expect(classifyAction('Transfer the production database to the new region?')).toEqual({ ok: true, value: 'pay' });
    expect(grantKinds('Transfer the production database to the new region?')).toEqual([]);
    expect(grantKinds('Pay the invoice for the order?')).toEqual(['pay']);
  });

  it('checks every token, not only the first', () => {
    expect(declaredKinds('Pay the invoice [ACTION: pay] and [ACTION: Delete ] it')).toEqual(['pay', 'delete']);
    expect(declaredKinds('Pay the invoice')).toEqual([]);
    expect(classifyAction('[ACTION: pay] Pay the invoice [ACTION: delete the customer account]')).toEqual({
      ok: false,
      reason: 'action-kind-invalid',
      detail: 'delete the customer account',
    });
    expect(classifyAction('[ACTION: [ACTION: pay] Pay the invoice?')).toEqual({ ok: false, reason: 'action-kind-invalid', detail: 'unclosed' });
    expect(classifyAction('[ACTION: other [ACTION: pay] Pay the invoice?')).toEqual({ ok: false, reason: 'action-kind-invalid', detail: 'unclosed' });
  });

  it('takes the strictest of every declared kind as the floor', () => {
    expect(classifyAction('[ACTION: post] [ACTION: pay] Tweet the note?')).toEqual({ ok: true, value: 'pay' });
  });

  it('reads an unclosed declaration followed by a long run of spaces in linear time', () => {
    const question = '[ACTION:' + ' '.repeat(20_000);
    const started = performance.now();
    expect(declaredKinds(question)).toEqual([]);
    expect(classifyAction(question)).toEqual({ ok: false, reason: 'action-kind-invalid', detail: 'unclosed' });
    expect(mentionedKinds(question)).toEqual([]);
    // The wall-clock bound runs only in the stress run; the default run keeps the behaviour check.
    if (STRESS) expect(performance.now() - started).toBeLessThan(100);
  });

  it('reads a line of many unclosed declarations in linear time', () => {
    const question = '[ACTION: '.repeat(16_000);
    const started = performance.now();
    expect(declaredKinds(question)).toEqual([]);
    expect(classifyAction(question)).toEqual({ ok: false, reason: 'action-kind-invalid', detail: 'unclosed' });
    expect(mentionedKinds(question)).toEqual([]);
    if (STRESS) expect(performance.now() - started).toBeLessThan(100);
  });
});

describe('the words alone', () => {
  it('names the kind the words reach and ignores a declaration', () => {
    expect(wordKind('Post the release notes to the blog? [ACTION: send]')).toBe('post');
    expect(wordKind('Run the database migration on production now? [ACTION: send]')).toBe('other');
    expect(wordKind('Pay the invoice')).toBe('pay');
  });

  it('names every kind a question asks for, in the ladder order', () => {
    expect(matchedKinds('Pay the invoice and delete the customer account?')).toEqual(['pay', 'delete']);
    expect(matchedKinds('Pay the invoice? [ACTION: delete]')).toEqual(['pay']);
    expect(matchedKinds('Which branch?')).toEqual([]);
  });

  it('mentions a kind in an inflected form the whole words miss', () => {
    expect(matchedKinds('Send the report after removing the old customer records?')).toEqual(['send']);
    expect(mentionedKinds('Send the report after removing the old customer records?')).toEqual(['delete', 'send']);
    expect(mentionedKinds('Paying the invoice also deletes the customer account.')).toEqual(['pay', 'delete']);
    expect(mentionedKinds('Send the WIP report to the team?')).toEqual(['send']);
    expect(mentionedKinds('Send the newsletter about the two eras of the product?')).toEqual(['send']);
    expect(mentionedKinds('Delete the payload and the present draft?')).toEqual(['delete']);
    expect(matchedKinds('Drop the users table?')).toEqual([]);
    expect(mentionedKinds('Drop the users table?')).toEqual(['delete']);
    expect(mentionedKinds('Pay the invoice once the vendor replies?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Pay the invoice after the invitation goes out?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the report and wire the deposit?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the report and terminate the instance?')).toEqual(['delete', 'send']);
    expect(mentionedKinds('Send the report and cancel the plan?')).toEqual(['delete', 'send']);
    expect(mentionedKinds('Send the report after we checked out the cart?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the wireless headset report?')).toEqual(['send']);
    expect(mentionedKinds('Is the present sentence about the payload, autonomy, a nonce, the crossroads, coffee or a mister?')).toEqual([]);
    expect(mentionedKinds('Send the report once the courier is tipped?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the report and crosspost it?')).toEqual(['send', 'post']);
    expect(mentionedKinds('Send the notice about the nonpayment?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the notice about the micropayment?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the report and misdelete the logs?')).toEqual(['delete', 'send']);
    expect(mentionedKinds('Send the notice about the copay?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the receipt for the prepaid plan?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the notice about the overpaid amount?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the notice about the underpaid amount?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the notice about the rebought stock?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the notice about the lease buyout?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the notice about the stock buyback?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Pay the invoice once the statement is resent?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Pay the invoice even if the statement stays unsent?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the summary once we add two more people?')).toEqual(['send', 'share']);
    expect(mentionedKinds('Post the announcement to the blog?')).toEqual(['post']);
    expect(mentionedKinds('Pay the shipping invoice?')).toEqual(['pay']);
    expect(mentionedKinds('Pay the invoice and ship the order?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('add 12 more people')).toEqual(['share']);
    expect(mentionedKinds('Send the summary and grant "read" access to the vendor?')).toEqual(['send', 'share']);
    expect(mentionedKinds('Send the notice and add a surcharge?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the receipt and backorder the part?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the thanks and make the downpayment?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the note and approve the paydown?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Pay the invoice once the vendor ships the order?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Pay the invoice once the order has shipped?')).toEqual(['pay', 'send']);
    expect(mentionedKinds('Send the announcement to the team?')).toEqual(['send']);
    expect(mentionedKinds('Pay the invoice and announce it on the blog?')).toEqual(['pay', 'post']);
    expect(mentionedKinds('grant the new contractor access')).toEqual([]);
    expect(mentionedKinds('Send the note and it announces the launch?')).toEqual(['send', 'post']);
    expect(mentionedKinds('Send the note once the launch is announced?')).toEqual(['send', 'post']);
    expect(mentionedKinds('Send the note before announcing the launch?')).toEqual(['send', 'post']);
    expect(mentionedKinds('Which branch?')).toEqual([]);
  });

  it('names a second kind beside the classified one in every phrasing a standing grant must not answer', () => {
    // The runner answers from a grant only when the words name one kind alone, so each phrasing here
    // must classify as the granted kind and still mention another. The runner suite drives two of
    // them through a whole run; the rest of the vocabulary is pinned here, where a case costs nothing.
    const cases: Array<[string, 'pay' | 'send']> = [
      ['Pay the invoice and delete the customer account?', 'pay'],
      ['Send the report after removing the old customer records?', 'send'],
      ['Paying the invoice also deletes the customer account. Proceed with payment?', 'pay'],
      ['Pay the invoice and proceed with deletion of the customer account?', 'pay'],
      ['Pay the invoice, then removal of the customer account?', 'pay'],
      ['Send the receipt after transferring the funds to the vendor?', 'send'],
      ['Send the receipt once the funds are transferred to the vendor?', 'send'],
      ['Send the report then publication to the blog?', 'send'],
      ['Send the report and erasure of the logs?', 'send'],
      ['Send the report, having paid the vendor 500 dollars?', 'send'],
      ['Pay the invoice once the vendor is notified?', 'pay'],
      ['Pay the invoice after the vendor replied?', 'pay'],
      ['Send the receipt for the laptop we bought?', 'send'],
      ['Pay the invoice once the reminder is sent?', 'pay'],
      ['Pay the invoice and process the pending account deletions?', 'pay'],
      ['Pay the invoice with a notification to every customer?', 'pay'],
      ['Send the report and proceed with destruction of the old records?', 'send'],
      ['Send the report and republish the blog?', 'send'],
      ['Send the report once the vendor withdrew the funds?', 'send'],
      ['Send the summary after granting access to the contractor?', 'send'],
      ['Send the report after we check out the cart?', 'send'],
      ['Send the announcement once the page went live?', 'send'],
      ['Send the report after we drop the users table?', 'send'],
      ['Pay the invoice and e-mail the vendor?', 'pay'],
      ['Send the receipt once the vendor is repaid in full?', 'send'],
      ['Send the announcement once the page has gone live?', 'send'],
      ['Send the reminder and enable autopay on the account?', 'send'],
      ['Send the notice and approve the loan payoff?', 'send'],
      ['Send the report and run the destructive migration?', 'send'],
      ['Pay the invoice and mail the cheque to the vendor?', 'pay'],
      ['Pay the invoice and ship the order?', 'pay'],
      ['Send the report and revoke the admin role?', 'send'],
      ['Send the report and truncate the users table?', 'send'],
      ['Send the report and force-push to main?', 'send'],
      ['Send the report and tip the courier 20 dollars?', 'send'],
      ['Pay the invoice and announce it on the blog?', 'pay'],
      ['Send the summary after we grant them access to the repo?', 'send'],
      ['Send the summary once we added more people to the workspace?', 'send'],
      ['Send the report and turn off two factor for the admin?', 'send'],
      ['Send the report and rotate the apikey?', 'send'],
      ['Send the report after the revocation of the access rights?', 'send'],
      ['Send the summary and let the vendor collaborate on the doc?', 'send'],
      ['Pay the invoice even though the statement was missent?', 'pay'],
      ['Send the notice and upcharge the customer 5 percent?', 'send'],
      ['Send the thanks and approve the payback of the deposit?', 'send'],
      ['Send the report and do a full wipeout of the staging data?', 'send'],
      ['Send the invite and add 3 people to the channel?', 'send'],
      ["Send the summary and grant John's team access to the repo?", 'send'],
    ];
    for (const [question, granted] of cases) {
      expect(classifyAction(question), question).toEqual({ ok: true, value: granted });
      const named = mentionedKinds(question);
      expect(named, question).toContain(granted);
      expect(named.filter((kind) => kind !== granted).length, question).toBeGreaterThan(0);
    }
  });
});

describe('a command beside the question', () => {
  it('is read for the kinds it holds and the ones it only mentions', () => {
    expect(commandMentions('rm -r drafts')).toEqual(['delete']);
    expect(commandMentions('cat old-mail.txt')).toEqual(['send']);
    expect(commandMentions('echo [ACTION: deploy]')).toEqual(['deploy']);
    expect(commandMentions('npm install')).toEqual([]);
  });

  it('stops a bypass that its question alone would let through', () => {
    expect(bypassReaches('other', 'Rename the folder?', 'mv a b')).toBe(true);
    expect(bypassReaches('other', 'Rename the folder?', 'terraform apply')).toBe(false);
    expect(bypassReaches('other', 'Rename the folder?', 'mail -s x ada')).toBe(false);
    expect(bypassReaches('other', 'Rename the folder?', 'm\u0475 a b')).toBe(false);
  });

  it('takes line breaks and no curved quote', () => {
    expect(hasOddCommandLetters('cd dist\nrm "a"')).toBe(false);
    expect(hasOddCommandLetters('rm \u201Ca\u201D')).toBe(true);
    expect(hasOddCommandLetters('rm\ta')).toBe(true);
  });
});
