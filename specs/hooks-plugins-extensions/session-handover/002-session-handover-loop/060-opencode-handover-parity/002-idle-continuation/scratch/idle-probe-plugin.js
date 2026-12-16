// A throwaway OpenCode 2.5.1 plugin that records, to the file IDLE_PROBE_LOG names, the order
// of context hooks and step-ended events, what experimental.idle reports, and whether a
// synthetic message admitted from that hook starts another turn. Inert when the variable is unset.
import fs from 'node:fs';

const LOG = process.env.IDLE_PROBE_LOG;

function log(entry) {
  if (!LOG) return;
  try {
    fs.appendFileSync(LOG, `${JSON.stringify({ t: Date.now(), ...entry })}\n`);
  } catch {}
}

async function latestStoredUsage(ctx, sessionID) {
  try {
    const messages = await ctx.session.context({ sessionID });
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index];
      if (message?.type === 'compaction' && message.status === 'completed') return 'after-compaction';
      if (message?.type === 'assistant' && message.tokens) {
        return { id: message.id, tokens: message.tokens, completed: message.time?.completed ?? null };
      }
    }
    return null;
  } catch (error) {
    return { error: String(error?.message || error) };
  }
}

export default {
  id: 'idle-probe',
  async setup(ctx) {
    if (!LOG) return undefined;
    const registrations = [];
    const continued = new Set();
    const controller = new AbortController();

    registrations.push(await ctx.session.hook('context', async (event) => {
      log({ hook: 'context', sessionID: event.sessionID, latest: await latestStoredUsage(ctx, event.sessionID) });
    }));

    registrations.push(await ctx.session.hook('experimental.idle', async (event) => {
      log({ hook: 'experimental.idle', sessionID: event.sessionID, background: event.background });
      if (continued.has(event.sessionID)) return;
      continued.add(event.sessionID);
      try {
        const admitted = await ctx.session.synthetic({
          sessionID: event.sessionID,
          text: 'IDLE PROBE: reply with exactly the single word CONTINUED and nothing else.',
          description: 'idle probe continuation',
          delivery: 'queue',
          resume: true,
        });
        log({ synthetic: 'admitted', id: admitted?.id, delivery: admitted?.delivery });
      } catch (error) {
        log({ synthetic: 'error', message: String(error?.message || error) });
      }
    }));

    (async () => {
      try {
        const stream = ctx.event.subscribe({ signal: controller.signal });
        for await (const event of stream) {
          if (![
            'session.step.ended',
            'session.execution.started',
            'session.execution.succeeded',
            'session.idle',
          ].includes(event.type)) continue;
          log({
            event: event.type,
            sessionID: event.data?.sessionID,
            assistantMessageID: event.data?.assistantMessageID,
            tokens: event.data?.tokens,
          });
        }
      } catch (error) {
        log({ stream: 'error', message: String(error?.message || error) });
      }
    })();

    return async () => {
      controller.abort();
      for (const registration of registrations) await registration?.dispose?.();
    };
  },
};
