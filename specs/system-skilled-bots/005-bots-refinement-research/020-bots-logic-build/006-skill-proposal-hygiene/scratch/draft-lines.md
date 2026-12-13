# Draft lines that wrote the run folder or the placeholder

Read on `bf660fbff54`, the integration head this phase builds on, before any change.

- skill-proposal.ts:129 - `Read the run folder at ${input.runFolder}. The run recorded no steps.`
- skill-proposal.ts:131 - `Read the run folder at ${input.runFolder}. The run recorded these steps, in order:`
- skill-proposal.ts:138 - `description: "Proposed from run ${input.runId} of bot ${input.botId}. Rewrite this line before the skill goes live."`
- skill-proposal.ts:165 - `- Run folder: ${input.runFolder}`

The install wrote `.skilled/skills/<name>/SKILL.md`:

- skill-proposal.ts:104 - `targetPathFor` returned `.skilled/skills/${name}/SKILL.md`
- skill-proposal.ts:571 - `skillFolderCheck` resolved `.skilled/skills` under the Skilled tree
- skill-proposal.ts:731 - the install's only check was `loadSkills` reading the body back
