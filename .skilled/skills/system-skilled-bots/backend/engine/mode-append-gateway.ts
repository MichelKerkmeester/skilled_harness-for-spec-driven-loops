// ───────────────────────────────────────────────────────────────────
// MODULE: Engine Mode Append Gateway
// ───────────────────────────────────────────────────────────────────
//
// Bots code reaches the shared mode append gateway only through this
// file. One place names the path, so a change in the shared engine has
// one door to update here. The path stays relative to this checkout. A
// package link would resolve in the checkout that installed it and
// could run a different engine there.

export * from '../../../system-deep-loop/runtime/lib/mode-append-gateway/index.js';
