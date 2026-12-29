---
title: "system-skilled-bots Router"
description: "Stage-two control document for system-skilled-bots. hub-router.json selects the bot mode; this file maps the request to the packet-local leaves that mode loads."
trigger_phrases:
  - "system-skilled-bots router"
  - "system-skilled-bots routing"
importance_tier: normal
contextType: general
version: 1.0.23.0
router_state: active
skill_pointer: SKILL.md
---

# system-skilled-bots Router

The stage-two control document for [`SKILL.md`](./SKILL.md). `hub-router.json` selects the bot mode. This file maps the request to the exact packet-local leaves that mode loads.

---

## 1. OVERVIEW

Routing has two stages. `hub-router.json` scores the request and selects one workflow mode, an ordered bundle or a defer outcome, and `mode-registry.json` maps that mode to its packet folder. This file then picks the leaves inside the selected packet. It never re-decides the mode.

Every path below is packet-qualified (`<packet>/references/...`, where `<packet>` is the mode's `mode-registry.json` `packet` field), resolves on disk and is listed in the generated `leaf-manifest.json`.

---

## 2. INTENT MODEL

Nearly every bot keyword names a bot or the bot-only term needs-you, so a bare verb like run, schedule or status fires nothing here and the hub defers. The exceptions name one thing that only bots have: a standing grant, an approved workflow, a channel link such as `link my slack channel`, a channel listener and the software factory. The cloud keywords name a server job with a narrow phrase, so deploy to the server, restart the server, cloud storage and server error fire nothing here either.

- **Create leaves.** Writing or editing a `BOT.md` loads the bot definition reference: the layout, the template, the `apps` list a bot may reach and the check command that `/doctor:bots` runs. `~set up bot` covers a request to set one up.
- **Run leaves.** Starting a bot run, queueing or draining runs, or answering a bot's needs-you item loads the run reference. Chat, channels, remember and skill proposals route here too. `bots answer` routes here. `~chat bot` covers a chat request that names a bot without the word the. `~stop bot` ends a run. It is an ordered keyword, so "stop the bot schedule" keeps its one mode. A request about a bot in your own code, such as "stop the bot in our game from walking through walls", matches `~stop bot` too, and that is a known cost.
- **Schedule leaves.** Installing or removing a bot's schedule, one bot channel's kept-alive listener job, the Signal daemon job or the WhatsApp tunnel job, or enabling, disabling, pausing or resuming a bot, loads the schedule lifecycle reference. `schedule the bot` and `~schedule bot` cover a schedule request that names a bot between the verb and the noun.
- **Status leaves.** Reading bot status, the last bot run, a channel listener's state, the needs-you inbox or whether a bot's schedule needs a reinstall loads the status and inbox reference. Activity, routines, where a run happened and the bots ui screen route here too. `bots inbox` routes here. `installed bots` names the installed set. A question about a bot that failed or did not run routes here, because the timeline and the inbox hold the reason. `~set up bot`, `~bot fail` and `~bot failed` are ordered keywords only. As phrases they would hand the advisor the bare words "up" and "failed", and "the request failed" would then reach this hub.
- **Cloud leaves.** Running a normal task on the operator's server without a bot file, handing a task to an agent on the server, fetching the job from the server or reading what is running on the server loads the cloud job reference and the fetched commits reference. `bots cloud` and its setup, start, list, show, tell, open, stop, fetch, remove and app forms route here. Fetched commits stay untrusted under `refs/cloud/<job>` until read, and landing and pushing go through `sk-git` on the Mac.

---

## 3. MACHINE-READABLE ROUTER (replay / benchmark source)

The single machine-readable projection of the intent model above. Keep the two in sync: when a row changes above, update the matching entry here. `INTENT_SIGNALS` and `RESOURCE_MAP` carry the same keys.

```python
# No always-loaded preamble: a route loads only the selected mode's leaves, and
# a request that fires no intent takes the hub's defer fallback.
DEFAULT_RESOURCE = []

SHARED_CONTROL_RESOURCES = []

INTENT_SIGNALS = {
    "CREATE":   {"weight": 4, "keywords": ["author a bot", "write a bot", "create a bot", "new bot.md", "bot definition", "edit a bot", "bot.md", "new bot", "bot template", "bots:create", "bot recipe", "a bot from a recipe", "make a bot that triggers when", "factory bot", "factory recipe", "~set up bot", "define a bot", "make a bot", "make me a bot"]},
    "RUN":      {"weight": 4, "keywords": ["run the bot", "run a bot", "drain the bot queue", "drain the bot", "enqueue a bot run", "answer the bot", "bots answer", "bot's pending request", "~bots run", "bots drain", "bots enqueue", "bot run request", "answer a needs-you", "bot's needs-you", "run the nightly-digest bot", "run my nightly bot", "run the nightly bot", "kick off the nightly-digest bot", "queue a bot run", "bots chat", "chat with the bot", "chat with my bot", "send a chat message to the bot", "bot conversation", "bots channel", "link the bot to", "link a chat channel to the bot", "bot messaging channel", "bot channel roster", "bot answers on", "bots remember", "make the bot remember", "the bot remember", "bot memory", "fact for this bot", "bots skill propose", "bot skill proposal", "propose a bot skill from the run", "add a skill to my bot", "manage bot channels", "remember for the bot", "propose a bot skill", "bot's memory", "in the bot's memory", "keep the bot thread", "bot once now", "run the bot once", "bot once", "skill from the finished bot run", "skill from the bot run", "software factory", "setup factory", "~drain bot", "~run bot", "~start the bot", "~launch the bot", "~answer needs-you", "~talk bot", "~chat the bot", "~chat bot", "~link chat", "~bot memory", "~bot remember", "bots grants", "standing grant", "revoke the grant", "bots workflow approve", "approve the workflow", "bots stop", "stop the bot run", "link my slack channel", "link my telegram chat", "link my signal chat", "link my whatsapp chat", "link my ntfy topic", "link my discord chat", "link my teams chat", "link my webpush chat", "link my imessage chat", "link my sms chat", "link my email thread", "link my matrix room", "bots:run", "~stop bot", "run my bot", "bots steer", "steer the bot", "steer my bot", "steer the running bot", "question the bot is waiting on", "the bot is waiting on", "bot is waiting for approval", "my bot asked me", "the bot asked me", "bot needs permission", "connect my bot to", "connect the bot to", "link my bot to", "channel for my bot", "channel for the bot"]},
    "SCHEDULE": {"weight": 4, "keywords": ["schedule a bot", "schedule the bot", "pause the bot", "resume the bot", "enable the bot", "disable the bot", "bots schedule", "bot schedule", "launchd bot", "bot on a schedule", "cron bot", "pause the nightly-digest bot", "schedule for the nightly-digest bot", "bot on a launchd", "~bot schedule", "~schedule bot", "~pause bot", "~resume bot", "~enable bot", "~disable bot", "channel listener", "listener job for the bot", "bots:schedule", "change when my bot runs", "change when the bot runs", "when my bot is scheduled", "when the bot is scheduled", "reschedule my bot", "reschedule the bot"]},
    "STATUS":   {"weight": 4, "keywords": ["bot status", "bots status", "last bot run", "bots runs", "which bots are installed", "installed bots", "bot inbox", "bots inbox", "what do the bots need from me", "open bot needs-you items", "bot runs", "bot needs-you", "bot needs me", "status of my bots", "needs-you inbox", "bot's schedule needs", "bots activity", "bot activity", "bot activity feed", "what the bot did", "what is every bot doing", "what did the bots do", "bots routines", "bot routines", "routine bots", "which bot routines are enabled", "bot routine failure streak", "bots ui", "bots terminal screen", "bots ui key bindings", "bots ui glyphs", "bots ui too small", "terminal screen for the bots", "what every bot is doing", "routine bots with their failure streak", "where the bot ran", "~bot doing", "~installed bots", "bots list", "list my bots", "bots show", "bot timeline", "bots:status", "~bot fail", "~bot failed", "~bot not run", "which bots failed", "bots that failed", "status of my local bots"]},
    "CLOUD":    {"weight": 4, "keywords": ["bots cloud", "run this on the server", "run this task on my server", "run this task on the server", "hand this to an agent on the server", "hand this task to the server", "fetch the job from the server", "fetch the cloud job", "what is running on the server", "what is running on my server", "start a job on the server", "list the jobs on the server", "put this task on the server", "cloud job", "cloud jobs", "review the fetched commits", "land the fetched commits", "claude app switch", "bots:cloud", "bots cloud setup", "bots cloud start", "bots cloud list", "bots cloud show", "bots cloud tell", "bots cloud open", "bots cloud stop", "bots cloud fetch", "bots cloud remove", "bots cloud app", "refs/cloud", "my cloud job", "my cloud jobs", "the cloud job", "the cloud jobs", "a cloud job", "commits under refs/cloud"]},
}

RESOURCE_MAP = {
    "CREATE": [
        "skilled-bot-creation/references/bot-definition.md"
    ],
    "RUN": [
        "skilled-bot-execution/references/approval-ladder.md",
        "skilled-bot-execution/references/messaging-channels.md",
        "skilled-bot-execution/references/run-queue-and-answer.md"
    ],
    "SCHEDULE": [
        "skilled-bot-scheduling/references/schedule-lifecycle.md"
    ],
    "STATUS": [
        "skilled-bot-status/references/status-and-inbox.md",
        "skilled-bot-status/references/terminal-screen.md"
    ],
    "CLOUD": [
        "skilled-bot-cloud/references/cloud-jobs.md",
        "skilled-bot-cloud/references/fetched-commits.md"
    ],
}
```

---

## 4. HOW TO READ THIS

- One dominant intent routes to one leaf set.
- Two near-tied intents, such as a request to schedule a bot and show its status, route to both leaf sets in `hub-router.json` tie-break order: skilled-bot-status, skilled-bot-creation, skilled-bot-scheduling, skilled-bot-execution, skilled-bot-cloud.
- No keyword match is the hub's defer fallback: confirm the bot mode before loading anything.
- A keyword that starts with `~` lists whole words that must appear in order, each at most three words after the one before, so `~pause bot` matches "pause the triage bot" but not "pause the robot". A hyphenated name such as `release-notes` counts as one word, and so does a word with an apostrophe inside it, such as "michel's". A possessive "'s" is dropped, so `~bot schedule` matches "the bot's schedule" but not "the robot's schedule". Ordered keywords count only when no contiguous keyword matched any mode, and they never reach the advisor, because the intent-signal generator carries only phrases that start with a letter or digit.
- Ordered keywords also stay out of a prompt that holds one of the `orderedKeywordBlockers` in `hub-router.json`: "authoring", "building", "creating" and "writing". A request to write a bot uses the same verb and noun as a request to run one, so "start writing the bot" defers instead of reaching the run mode, which starts an executor. "build", "write" and "create" are not listed, because "the build bot" names a bot and "run the triage bot to write a summary" asks for a run.

---

## 5. RELATED RESOURCES

- [`hub-router.json`](./hub-router.json): stage-one policy, signals, and vocabulary classes.
- [`mode-registry.json`](./mode-registry.json): the mode registry that maps each `workflowMode` to its packet.
- [`leaf-manifest.json`](./leaf-manifest.json): the generated inventory of routed leaves.
- [`SKILL.md`](./SKILL.md): the hub routing entry point.
- [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md): the files in this skill that lift code or rules from a third-party project, with each source path, licence and change.

---

## MACHINE ROUTER

The hub's routing directive. The stage-two maps live in section 3, so no second map belongs in this section.

> **Compiled routing (default-on, flag-gated, additive).** Resolve the mode via the compiled router contract first:
> ```bash
> node .skilled/bin/compiled-route.cjs --hub system-skilled-bots --prompt-file <task-file>
> ```
> Write the task to `<task-file>` with your file-write tool first. Never pass it through a heredoc, because a task line that matches the delimiter ends it and runs the lines after it as shell.
> Follow the returned decision: `route` uses its `targets`, `clarify` and `defer` ask for disambiguation, and `reject` refuses. On a `{"servingAuthority":"legacy"}` sentinel or any error, use the registry routing in `hub-router.json`. Set `SPECKIT_COMPILED_ROUTING=0` to force legacy routing for every hub.

`system-skilled-bots` serves compiled routing by default, so the directive above returns a compiled decision. The legacy sentinel appears only when the kill flag is set, when the hub's activation manifest is stale or missing, or when the engine errors, and routing then uses `hub-router.json` and the maps in section 3.

```python
UNKNOWN_FALLBACK_CHECKLIST = [
    "Name the outcome: write a BOT.md, run a bot, change its schedule, read status and the inbox, or run, follow or fetch a cloud job on the operator's server",
    "Name the bot id, or the needs-you item id for an answer",
    "Confirm whether the request may run an executor or install a launchd agent",
    "A secret request is the operator's own terminal step: run `bots secret set`, `bots secret list` or `bots secret forget`, because no mode runs the vault",
]
UNKNOWN_FALLBACK = {
    "load_level": "UNKNOWN_FALLBACK",
    "needs_disambiguation": True,
    "resources": [],
    "checklist": UNKNOWN_FALLBACK_CHECKLIST,
}
```
