---
title: Accepted Exceptions
description: How a project accepts a style that the scan reports, through ignoreRules and ignorePaths.
trigger_phrases:
  - "accepted exceptions config"
  - "ignoreRules and ignorePaths"
  - "allow a flagged design style"
importance_tier: important
contextType: implementation
version: 1.0.0.0
---

# Accepted Exceptions

Open this when a project chose a style on purpose and the scan keeps reporting it.

## 1. The config file

Accepted exceptions live in the project's `.unslop-anything/config.json`. Two keys matter:

- `ignoreRules` holds rule ids the scan should not report.
- `ignorePaths` holds paths the scan should skip.

## 2. Example

```json
{
  "ignoreRules": ["welcome-back"],
  "ignorePaths": ["src/legacy/"]
}
```

## 3. When to add an exception

Add an exception only when the person says the style is a real choice for their product. Do not add one to silence a finding you disagree with.

## 4. In the report

Name every exception you relied on in the report, so the person sees what the scan did not cover.
