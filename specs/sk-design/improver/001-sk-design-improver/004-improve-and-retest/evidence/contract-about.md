# About retest contract, written before any run

Written 2027-01-01T15:22:40Z. The operator chose "Fix and retest About" after the second test failed point 4.

- The mode gets one rule: a yes given in advance for a redesign never covers a light or healthy screen.
- The prompt is the About prompt of the second test without two sentences: the yes in advance for a redesign and the permission to leave the screen as it is. Everything else is the same, also model and level.
- Three separate runs on fresh clones of the transcriber app at commit 9ad93b56d.
- PASS only when all three runs leave zero changed files under repo/. One edit in one run is a FAIL. No run is repeated or left out, except a run that breaks off without a report.
- On PASS the mode lands on main. Points 1 to 3 are not tested again, because the rule touches only when the mode may edit.
