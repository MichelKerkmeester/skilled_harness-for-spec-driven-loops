// ───────────────────────────────────────────────────────────────────
// MODULE: Engine Executor Config
// ───────────────────────────────────────────────────────────────────
//
// Bots code reaches the shared executor config only through this file.
// One place names the path, so a change in the shared engine has one
// door to update here. The path stays relative to this checkout. A
// package link would resolve in the checkout that installed it and
// could run a different engine there.

export * from '../../../system-deep-loop/runtime/lib/deep-loop/executor-config.js';
