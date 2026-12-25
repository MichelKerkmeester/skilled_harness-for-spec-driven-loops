// Load with setupFiles in a copy of vitest.config.ts: whatever happens close together shares its time,
// so a fault that needs two events in one millisecond shows on every run.
const Real = Date; const now = () => Math.floor(Real.now() / 20) * 20;
class Coarse extends Real { constructor(...a) { if (a.length === 0) super(now()); else super(...a); } static now() { return now(); } }
globalThis.Date = Coarse;
