# Research: loop throughput factors

The measured torque rises with rpm across the whole range, so the motor stays in its efficient band.

Cost increases as graph depth grows, which makes deep graphs the main budget risk.

Review latency dominates the loop, so trimming review time is the first win.

Caching repeated lookups keeps the common path cheap without touching the deep cases.
