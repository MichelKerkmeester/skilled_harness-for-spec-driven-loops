# Token count

Bytes of the five files a plain question about a board reads, before and after the short docs work.

Measured in this worktree. The before column is `git show HEAD:<file> | wc -c` at commit cfaa0b89d96, the state this work started from. The after column is `wc -c < <file>` on the working tree.

| File | Before | After |
| --- | --- | --- |
| .skilled/skills/sk-design/SKILL.md | 8,251 | 2,809 |
| .skilled/skills/sk-design/ROUTER.md | 11,942 | 5,356 |
| .skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md | 9,770 | 2,579 |
| .skilled/skills/sk-design/sk-design-loop-artifact/ROUTER.md | 6,174 | 2,349 |
| .skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md | 3,540 | 2,819 |
| **Total** | **39,677** | **15,912** |

## Why the before total differs from the packet text

The packet text says 39,649. That total was true at the commit the packet was written against. Later commits raised it: 39,660 when the one command landed, and 39,677 at HEAD when main was taken into this branch. The table measures HEAD because that is the state the shortening started from.

## The limit

The five files together stay under 16,000 bytes. The after total is 15,912 bytes, which leaves 88 bytes of room.
