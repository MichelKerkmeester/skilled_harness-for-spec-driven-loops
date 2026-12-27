// ───────────────────────────────────────────────────────────────────
// MODULE: Payload Contract
// ───────────────────────────────────────────────────────────────────
//
// The read verbs the terminal screen draws from, list and show and the older
// status, activity, inbox and routines, and the ui verb that refuses a screen
// binary built for another major, all read this one number, so a payload change
// cannot land in one verb and not in another. A screen built before list and
// show existed speaks an older major, so it is refused rather than left calling
// reads in a form they no longer promise.

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The payload contract major every --json read verb prints as `version`, and the terminal screen's binary reports. */
export const PAYLOAD_CONTRACT = 2;
