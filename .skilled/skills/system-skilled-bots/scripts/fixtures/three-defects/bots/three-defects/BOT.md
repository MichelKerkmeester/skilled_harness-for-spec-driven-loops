---
id: three-defects
trigger: {kind: cron, expression: "0 9 * * *"}
runtime: {kind: cli-codex}
budget: {maxIterations: 0, timeoutSeconds: 600}
isolaton: shared
enabled: "no"
delivery: local-only
---
Summarize the commits merged since the last run into a short digest.
