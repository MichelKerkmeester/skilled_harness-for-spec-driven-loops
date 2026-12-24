// A scripted stand-in: it plays fixed invented replies, so Pi draws real screens with no model and no network.
import { createAssistantMessageEventStream } from "@earendil-works/pi-ai";
const T = (text: string) => ({ k: "think", text });
const S = (text: string) => ({ k: "text", text });
const C = (name: string, args: any) => ({ k: "call", name, args });
const Q = { questions: [
  { header: "Discount rule", question: "How should two codes on one cart combine?", options: [
    { label: "Best code wins", description: "Only the code that saves the customer most is applied." },
    { label: "Add them up", description: "Every code counts once, on the full price." },
    { label: "Refuse the second", description: "The cart keeps the first code and says why." } ] },
  { header: "Where", question: "Which places should show the discount?", multiSelect: true, options: [
    { label: "Cart page", description: "Under the item list." },
    { label: "Checkout", description: "Above the total." },
    { label: "Receipt mail", description: "As its own line." } ] },
  { header: "Wording", question: "Which line should the customer read?", options: [
    { label: "Short", description: "One line, no code.", preview: "Total          90.00 EUR\nDiscount      -10.00 EUR" },
    { label: "With the code", description: "Names the code that was used.", preview: "Total          90.00 EUR\nSPRING10      -10.00 EUR\nYou save 10% today" } ] },
] };
const OLD = "  for (const discount of discounts) {\n    if (discount.active) {\n      total = total - total * discount.rate;\n    }\n  }";
const NEW = "  const seen = new Set<string>();\n  for (const discount of discounts) {\n    if (discount.active && !seen.has(discount.code)) {\n      seen.add(discount.code);\n      total = total - total * discount.rate;\n    }\n  }";
const PLAY: Record<string, any[][]> = {
  fix: [
    [T("The total is wrong only when the same code is entered twice. I should look at how the discounts are applied before I touch the checkout."), C("read", { path: "src/cart/discount.ts" }), C("read", { path: "src/cart/checkout.ts" }), C("bash", { command: "grep -rn applyDiscounts src" })],
    [T("applyDiscounts walks the whole list and never asks whether a code was already used."), S("The loop applies every entry in the list, so the same code counts twice. I will count each code once."), C("edit", { path: "src/cart/discount.ts", edits: [{ oldText: OLD, newText: NEW }] })],
    [C("bash", { command: "./scripts/test.sh" })],
    [S("A code now counts once, even when it is entered twice.\n\n- **Changed:** `src/cart/discount.ts` keeps a set of the codes it has used.\n- **Checked:** all 66 tests pass.\n\nThe checkout still calculates the total two times. That is slow, not wrong, so I left it alone.")],
  ],
  run: [ [T("The change touches every price, so the whole suite has to run."), C("bash", { command: "./scripts/test.sh 3" })], [S("All 66 tests pass.")] ],
  think: [ [T("The receipt prints the discount after the tax line. For a gross price that is the wrong way round, because the tax is part of the price the customer sees. I need to know which of the two the shop shows before I move the line. The settings file names the price type, so I can read it there instead of asking.")], ],
  ask: [ [S("Two codes on one cart can be handled in more than one way, so I need your choice."), C("ask_user_question", Q)], [S("Thanks. I will apply the best code only and show it on the cart page and at the checkout.")] ],
  fail: [ [C("bash", { command: "ls config/prices.json" }), C("read", { path: "config/prices.json" })], [S("There is no price file yet.")] ],
};
const sleep = (n: number) => new Promise((r) => setTimeout(r, n));
export default function (pi: any) {
  pi.registerProvider("stub", { name: "Demo", baseUrl: "http://127.0.0.1:9", apiKey: "none", api: "stub-api",
    models: [{ type: "chat", id: "demo", name: "Demo model", reasoning: true, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 200000, maxTokens: 8000 }],
    streamSimple: (model: any, context: any, options: any) => {
      const stream = createAssistantMessageEventStream();
      const msgs = context.messages; let u = msgs.length - 1; while (u >= 0 && msgs[u].role !== "user") u--;
      const raw = msgs[u]?.content; const text = (typeof raw === "string" ? raw : (raw ?? []).map((b: any) => b.text ?? "").join(" ")).toLowerCase();
      const key = /ask/.test(text) ? "ask" : /suite/.test(text) ? "run" : /receipt/.test(text) ? "think" : /price file/.test(text) ? "fail" : "fix";
      const turn = msgs.slice(u + 1).filter((m: any) => m.role === "assistant").length;
      const blocks = PLAY[key][Math.min(turn, PLAY[key].length - 1)];
      const slow = Number(process.env.STUB_MS ?? 12);
      const out: any = { role: "assistant", content: [], api: model.api, provider: model.provider, model: model.id, timestamp: Date.now(), stopReason: "pending",
        usage: { input: 18400, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 18400, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } } };
      (async () => {
        stream.push({ type: "start", partial: out });
        for (let i = 0; i < blocks.length; i++) { const b = blocks[i];
          if (options?.signal?.aborted) break;
          if (b.k === "call") { const c: any = { type: "toolCall", id: `call_${Date.now()}_${i}`, name: b.name, arguments: {} }; out.content.push(c);
            stream.push({ type: "toolcall_start", contentIndex: i, partial: out }); await sleep(slow * 6); c.arguments = b.args; 
            stream.push({ type: "toolcall_delta", contentIndex: i, delta: JSON.stringify(b.args), partial: out }); stream.push({ type: "toolcall_end", contentIndex: i, toolCall: c, partial: out }); continue; }
          const th = b.k === "think"; const n = th ? "thinking" : "text"; const block: any = th ? { type: "thinking", thinking: "" } : { type: "text", text: "" }; out.content.push(block);
          stream.push({ type: `${n}_start`, contentIndex: i, partial: out });
          for (const w of b.text.match(/\S+\s*/g)) { if (options?.signal?.aborted) break; await sleep(slow); block[n] += w; out.usage.output += 2; stream.push({ type: `${n}_delta`, contentIndex: i, delta: w, partial: out }); }
          stream.push({ type: `${n}_end`, contentIndex: i, content: block[n], partial: out });
        }
        if (options?.signal?.aborted) { out.stopReason = "aborted"; out.errorMessage = "Stopped"; stream.push({ type: "error", reason: "aborted", error: out }); }
        else { out.stopReason = blocks.some((b) => b.k === "call") ? "toolUse" : "stop"; out.usage.totalTokens += out.usage.output; stream.push({ type: "done", reason: out.stopReason, message: out }); }
        stream.end();
      })();
      return stream;
    } });
}
