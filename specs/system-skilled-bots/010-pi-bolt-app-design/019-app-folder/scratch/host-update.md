# Update of a host with the old folders

Run on 2026-12-27 in a fresh Debian container as a normal user, with a stub AI tool. Old state: c02e2605ef0 with installed packages in `runtime/node_modules` and a file at the old place of the screen. New state: 3dd84f3da0c of the build copy.

1. Before the update `bots run tidy` ended with `completed` and exit 0.
2. After `git checkout` of the new state only the ignored folders `runtime/node_modules` and `runtime/bots-tui/target` stayed behind.
3. `bots run tidy` then ended with exit 70 and this line: `bots: packages-missing: the npm packages are missing in /work/r/.skilled/skills/system-skilled-bots/backend. Run bots setup to install them.`
4. `bots ui` ended with exit 4 and `ui-not-built`, with the new place and the build command.
5. `bots setup --check` named the two missing installs and exit 1.
6. `bots setup` with one typed yes installed both package folders.
7. `bots run tidy` ended with `completed` and exit 0, and `bots runs` lists the run from before the update beside the new one.

8. The command from the message of `bots ui` built the screen at the new place in 43 seconds. The screen showed the bot `tidy` and closed after `Ctrl+D` twice, exit 0.
9. With the old folder `runtime` deleted, `bots run tidy` ended with `completed` and exit 0.

Not covered here: the setup stopped at its config question, because the trial answered no there.
