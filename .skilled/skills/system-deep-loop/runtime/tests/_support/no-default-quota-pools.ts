// ───────────────────────────────────────────────────────────────────
// MODULE: No Default Quota Pools
// ───────────────────────────────────────────────────────────────────

// The fan-out runner reads the operator's default quota pools file when a config names no
// quotaPools. A test must not reroute through the operator's real accounts, so an empty
// override turns that default off here and in every child that inherits this environment.
process.env.DEEP_LOOP_QUOTA_POOLS_FILE = '';
// The shared exhausted-account file is the operator's too, so a test keeps that state in
// memory and never marks or reads a real account.
process.env.DEEP_LOOP_QUOTA_STATE_FILE = '';
