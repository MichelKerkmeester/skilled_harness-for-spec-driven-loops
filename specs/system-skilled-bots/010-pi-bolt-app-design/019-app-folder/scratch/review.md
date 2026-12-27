# Review of the split

A second run read the whole change from c02e2605ef0 on 2026-12-27 and found no P0, three P1 and three P2. Each was compared with the code before a repair.

| Finding | Result |
|---|---|
| P1: an old Docker image does not start on the new checkout and gives wrong advice | Repaired: the Docker README has the safe order and the install guide points to it |
| P1: the backend READMEs now count as versioned documents and three had no version | Repaired: each has a version. No special case went into the three version tools |
| P1: the changed documents did not raise their version | Repaired: `frontmatter-version.mjs bump --check --base c02e2605ef0` reads 358 changed documents, each raised |
| P2: the CI build cache kept its key while its folder moved | Repaired: new key `bots-app-` |
| P2: the check that skips the design system no longer matches a path that starts at the skill folder | Not repaired: no caller uses that form, and a wider pattern would skip `app/design-system` in other projects |
| P2: the way back named the install folder of the new version | Repaired: the step names the old folder |

No P0 or P1 is open. The repairs were not reviewed a second time.
