# Iteration 6: Reuse rights for the four proposals

## Focus
What does the AGPL-3.0-only license of hapimatic-core (with MIT happy-cli parts under cli/) allow Skilled to copy, and which recommendations must therefore be taken as ideas only?

## Actions Taken
1. Checked the pinned clone, manifests, license text and notices against Skilled’s license.
2. Deduplicated Hapimatic blob paths in prior finding rows and checked SPDX headers. Reopened only headers to classify the earlier behavioral evidence.
3. Compared the license conditions with SPDX, OSI and the US Copyright Office’s distinction between ideas and expression.

## Findings
1. Skilled distributes under MIT. Hapimatic’s root and CLI manifests both specify AGPL-3.0-only. The CLI carries some MIT material. Neither the separate toolkit nor the gateway exclusion grants rights to core code. [SOURCE: LICENSE:1] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/package.json#L6] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/package.json#L6] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/NOTICE#L7-L20] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/README.md#L255]

2. AGPL permits copying under conditions. Preserve notices and supply the license for verbatim source. When conveying modified source, mark changes and dates and license the covered work as a whole under AGPL. Separate independent works in an aggregate remain distinct. Object distribution requires a corresponding source route under §6. Under §13 a modified version supporting remote interaction must prominently offer those users free network access to its corresponding source. Merely running the unmodified program does not trigger that modification clause. [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/LICENSE#L148] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/LICENSE#L186-L241] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/LICENSE#L543-L549] [SOURCE: https://spdx.org/licenses/AGPL-3.0-only.html]

3. The CLI notice identifies ancestry by historical path. MIT AND AGPL means both apply to their respective contributions. Later files in listed directories may be AGPL alone. Moved original MIT material can retain MIT rights. For reuse, verify the exact passage against a pinned MIT upstream revision and retain Kirill Dubovitskiy’s copyright and permission notice in copies or substantial portions. Keep the full MIT text. No specific passage was verified here. [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/NOTICE#L4-L30] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/NOTICE#L57-L70] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/THIRD-PARTY-NOTICES.md#L11] [SOURCE: https://opensource.org/license/mit]

4. Across unique pinned code paths in the first five finding deltas, 56 headers say AGPL alone and five combine MIT and AGPL. The mixed files are apiSession, startHappyServer, claudeRemote, SDK query and claudeRemoteLauncher. None carries MIT alone. The count excludes the README and describes this sample only. [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/api/apiSession.ts#L1] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/utils/startHappyServer.ts#L1] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/claudeRemote.ts#L1] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/sdk/query.ts#L1] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/claudeRemoteLauncher.ts#L1] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/deltas/iter-001.jsonl:2] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/deltas/iter-002.jsonl:2] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/deltas/iter-003.jsonl:2] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/deltas/iter-004.jsonl:2] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/deltas/iter-005.jsonl:2]

5. Use only the behavior for quota resets and successor handoffs. The detector and recovery service carry AGPL headers, as do the message route and service. Independently extend Skilled’s queue deadline and distinguish successor enqueue failure from predecessor success. The mixed client files do not clear either server implementation for MIT distribution. [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/utils/rateLimitDetector.ts#L1] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/services/autoRecoveryService.ts#L1] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/messages.ts#L1] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/messageService.ts#L1] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/iterations/iteration-002.md:21] [SOURCE: https://www.copyright.gov/help/faq/faq-protect.html] [INFERENCE: applying the packet’s no-AGPL-copy constraint to the cited headers and earlier proposals]

6. Use only the behavior for pricing and search. Both the shared runner and Codex launcher carry AGPL headers, as does transcript storage. Write Skilled’s own rate lookup metadata and match logical messages across terminal wraps using existing local data. The wrap fix is a Skilled inference. There is no need to port an index or adapter. [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/agent/runners/runAgentSession.ts#L1] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/extensions/agent-codex/codex/codexRemoteLauncher.ts#L1] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/store/transcriptIndexStore.ts#L1] [SOURCE: https://www.copyright.gov/help/faq/faq-protect.html] [INFERENCE: applying the packet’s no-AGPL-copy constraint to the cited headers and earlier proposals]

## Questions Answered
What does the AGPL-3.0-only license of hapimatic-core (with MIT happy-cli parts under cli/) allow Skilled to copy, and which recommendations must therefore be taken as ideas only?

Implement all four independently. Copy only demonstrably MIT material under its terms if needed. No candidate requires it.

## Questions Remaining
None in the strategy. A future copying request would need a specific upstream revision and passage comparison.

## Ruled Out
A directory name cannot establish MIT permission. Even the listed Claude tree includes an AGPL-only rate detector.

## Dead Ends
No further directory-level classification would resolve passage provenance.

## Edge Cases
- Ambiguity. The assessment assumes Skilled keeps MIT distribution and follows the packet exclusion of AGPL copying. [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/deep-research-strategy.md:78]
- Apparent conflict. The directory list describes origins. The notice explicitly explains later modifications and moved code. [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/NOTICE#L57-L70]
- Missing dependency. The GNU URL was unavailable through the web tool. The pinned license and SPDX text supplied the terms.
- Partial success. No gap for the four dispositions. This is a source review, not legal clearance of any excerpt.

## Sources Consulted
The pinned links above identify Hapimatic files at dea4b466. Local delta references identify the sample inputs. The legal references are [AGPL v3](https://spdx.org/licenses/AGPL-3.0-only.html), [MIT](https://opensource.org/license/mit) and [US Copyright Office guidance](https://www.copyright.gov/help/faq/faq-protect.html).

## Assessment
- New information ratio: 0.83. Four new findings and two partial findings. The root license and earlier advice on quota recovery were already known.
- Questions addressed and answered: the licensing question above.

## Reflection
- File headers distinguished later additions from inherited code.
- Package notices alone could not assign rights to individual lines.
- For any future reuse review, start from the original MIT source and compare only the proposed excerpt.

## Recommended Next Focus
Synthesize the four proposals with their decision checks and static verification limits. Keep the quota signal conditional on a trusted executor fixture.

