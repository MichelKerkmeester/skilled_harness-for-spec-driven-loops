#!/usr/bin/env python3
"""Writes the mockup world: the payloads shots 130 to 133 read through the shim's world=mockup key.

The data is the data the crate's golden mockup builders draw from (tests/golden.rs), timed against
the fixture evening, 25 Nov at 21:14 UTC. The shim moves every such stamp by the distance from that
evening to the moment of the read, so the ages read as the mockups do on whatever day the pictures
are taken. A schedule's next fire is a clock time on a coming day, so it is written as a token the
shim fills in local time: "@day+N@HH:MM" for N days from today, "@weekday@HH:MM" for the next
Monday to Friday at that time.

Run it from anywhere; it writes beside itself into payloads/ and touches nothing else.
"""

import json
import os
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "payloads")
EVENING = datetime(2026, 11, 25, 21, 14, 0, tzinfo=timezone.utc)


def ago(minutes, seconds=0):
    """The stamp that many minutes and seconds before the fixture evening."""
    stamp = EVENING - timedelta(minutes=minutes, seconds=seconds)
    return stamp.strftime("%Y-%m-%dT%H:%M:%S.000Z")


def run_id(stamp, tail):
    return stamp[:19].replace("-", "").replace(":", "") + "Z-" + tail


def write(name, doc):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as handle:
        json.dump(doc, handle, indent=2, ensure_ascii=False)
        handle.write("\n")


# Each age carries half a minute over its whole minutes, so it reads the same for the whole shot.
HELLO_AT = ago(8, 30)
DIGEST_AT = ago(3, 30)
NIGHTLY_AT = ago(12, 30)
ARCHIVE_AT = ago(61, 30)
HELLO_RUN = run_id(HELLO_AT, "7c1e9a40")
DIGEST_RUN = run_id(DIGEST_AT, "3f9d2b11")
NIGHTLY_RUN = run_id(NIGHTLY_AT, "5e1a8b39")
ARCHIVE_RUN = run_id(ARCHIVE_AT, "9d2c7e15")


def bot(bot_id, state, run, at, reason, klass, needs=None, delivery=None):
    return {
        "kind": "bot",
        "identity": "skilled-scratch/hello",
        "botId": bot_id,
        "state": state,
        "flags": [state],
        "path": "/Users/ada/code/hello",
        "pathState": "present",
        "previousPath": None,
        "installed": True,
        "labels": [],
        "launchd": [],
        "reinstall": [],
        "fix": None,
        "heldBy": needs,
        "lastRun": {
            "runId": run,
            "dispatchedAt": at,
            "exitReason": reason,
            "exitClass": klass,
            "needsYouItemId": needs,
            "delivery": delivery or [],
            "branch": None,
            "worktreePath": None,
        },
    }


def needs_row(bot_id, item, at, expires):
    return {
        "kind": "needs-you",
        "identity": "skilled-scratch/hello",
        "itemId": item,
        "botId": bot_id,
        "runId": item,
        "state": "needs-you",
        "createdAt": at,
        "expiresAt": expires,
    }


# Hello's question is due a little over twelve minutes after the read, so Mockup 2's card reads
# Expires in 12m for the half minute a shot takes.
HELLO_EXPIRES = ago(-12, -30)
DIGEST_EXPIRES = ago(-24 * 60 + 3)

status = {
    "version": 1,
    "indexPath": "/Users/ada/.local/state/system-skilled-bots/index/status.sqlite",
    "builtAt": ago(12 * 60),
    "updatedAt": ago(0, 4),
    "stale": False,
    "staleIdentities": [],
    "rows": [
        bot("archive", "ok", ARCHIVE_RUN, ARCHIVE_AT, "completed", None),
        bot("hello", "held", HELLO_RUN, HELLO_AT, "awaiting-decision", "operator", HELLO_RUN),
        bot("digest", "held", DIGEST_RUN, DIGEST_AT, "awaiting-decision", "operator", DIGEST_RUN),
        bot(
            "nightly-report",
            "ok",
            NIGHTLY_RUN,
            NIGHTLY_AT,
            "Upload timed out",
            "environment",
            delivery=[{"channel": "telegram", "state": "failed"}],
        ),
        needs_row("hello", HELLO_RUN, HELLO_AT, HELLO_EXPIRES),
        needs_row("digest", DIGEST_RUN, DIGEST_AT, DIGEST_EXPIRES),
    ],
    "duplicateRoots": [],
    "notes": [],
    "listeners": [
        {"identity": "skilled-scratch/hello", "channel": "telegram", "state": "up", "since": ago(13 * 60)}
    ],
}


def item(item_id, bot_id, question, at, expires, options):
    return {
        "id": item_id,
        "botId": bot_id,
        "kind": None,
        "question": question,
        "state": "open",
        "at": at,
        "options": options,
        "createdAt": at,
        "expiresAt": expires,
        "answer": None,
    }


inbox = {
    "version": 1,
    "items": [
        item(HELLO_RUN, "hello", "Ship the release?", HELLO_AT, HELLO_EXPIRES, None),
        item(DIGEST_RUN, "digest", "Which channel?", DIGEST_AT, DIGEST_EXPIRES, ["email", "chat"]),
    ],
}


def act_row(bot_id, state, at, run, schedule=None):
    return {
        "botId": bot_id,
        "identity": "skilled-scratch/hello",
        "state": state,
        "at": at,
        "actor": "ada",
        "runId": run,
        "schedule": schedule,
    }


# Nothing stands in the Working group, so nightly-report's preview reads No retry in progress.
activity = {
    "version": 1,
    "groups": [
        {
            "id": "needs_you",
            "title": "Needs you",
            "rows": [
                act_row("hello", "needs_you", HELLO_AT, HELLO_RUN),
                act_row("digest", "needs_you", DIGEST_AT, DIGEST_RUN),
            ],
        },
        {"id": "working", "title": "Working", "rows": []},
        {
            "id": "done",
            "title": "Done",
            "rows": [act_row("archive", "done", ARCHIVE_AT, ARCHIVE_RUN)],
        },
        {
            "id": "failed",
            "title": "Failed",
            "rows": [act_row("nightly-report", "failed", NIGHTLY_AT, NIGHTLY_RUN)],
        },
    ],
}


def part(doc):
    return {"code": 0, "stdout": json.dumps(doc, indent=2) + "\n", "stderr": ""}


refresh = {"version": 1, "parts": {"inbox": part(inbox), "activity": part(activity), "status": part(status)}}


def show(bot_id, entries):
    return {
        "version": 1,
        "botId": bot_id,
        "transcript": "ok",
        "runs": "ok",
        "items": "ok",
        "truncated": False,
        "entries": entries,
    }


def message_entry(at, run, text, role="bot", by="bot"):
    return {
        "kind": "message",
        "id": "msg-" + at[:19].replace("-", "").replace(":", "") + "Z",
        "at": at,
        "role": role,
        "by": by,
        "text": text,
        "runId": run,
    }


def run_entry(at, run, state, **fields):
    entry = {
        "kind": "run",
        "at": at,
        "runId": run,
        "state": state,
        "trigger": None,
        "durationMs": None,
        "actor": "schedule",
        "reason": None,
        "detail": None,
        "progress": None,
    }
    entry.update(fields)
    return entry


# Archive's scheduled run finished just over fifteen minutes before its conversation.
ARCHIVE_EVENT = ago(15)
show_archive = show(
    "archive",
    [
        {"kind": "schedule", "summary": "Weekdays 09:00 UTC", "nextFireAt": "@weekday@09:00"},
        run_entry(
            ARCHIVE_EVENT,
            ARCHIVE_RUN,
            "done",
            trigger="schedule",
            durationMs=12000,
            detail="Archived 18 files. No files skipped.",
        ),
        message_entry(ago(14, 48), ARCHIVE_RUN, "18 files archived"),
    ],
)

show_hello = show("hello", [{"kind": "schedule", "summary": None, "nextFireAt": None}])

show_nightly = show(
    "nightly-report",
    [
        {"kind": "schedule", "summary": "Daily 02:00 UTC", "nextFireAt": "@day+1@02:00"},
        message_entry(ago(14), NIGHTLY_RUN, "Started on schedule"),
        message_entry(ago(13), NIGHTLY_RUN, "Generated report"),
        run_entry(ago(12), NIGHTLY_RUN, "failed", reason="Upload timed out after 60s"),
    ],
)

show_digest = show("digest", [{"kind": "schedule", "summary": "Every 6 hours", "nextFireAt": "@day+1@00:15"}])

runs_nightly = {
    "version": 2,
    "run": {
        "identity": "skilled-scratch/hello",
        "botId": "nightly-report",
        "runId": NIGHTLY_RUN,
        "source": "schedule",
        "dispatchedAt": NIGHTLY_AT,
        "exit": {"reason": "Upload timed out", "class": "environment", "detail": "Upload timed out after 60s", "refusal": None},
        "durationMinutes": 2.0,
        "costUsd": 0.0041,
        "costSource": "executor",
        "noUpdate": False,
        "delivery": [{"channel": "telegram", "target": "ops", "state": "failed", "evidence": None}],
        "runFolder": "",
        "worktree": None,
        "answer": "Report generated.",
        "sinceApproval": None,
    },
}

# Mockup 4's run, as the golden draws it: no answer row and no evidence row, so the run record's
# duration line fits the frame.
run_failed = {
    "version": 2,
    "run": {
        "identity": "skilled-scratch/hello",
        "botId": "hello",
        "runId": "20261124T205000Z-aa11bb22",
        "source": "schedule",
        "dispatchedAt": "2026-11-24T20:50:00.000Z",
        "exit": {
            "reason": "postcheck-failed",
            "class": "environment",
            "detail": "The remote branch changed while this run was working.",
            "refusal": None,
        },
        "durationMinutes": 4.2,
        "costUsd": 0.0123,
        "costSource": "executor",
        "noUpdate": False,
        "delivery": [{"channel": "telegram", "target": "ops", "state": "sent", "evidence": "message 4411"}],
        "runFolder": "",
        "worktree": {
            "path": "/trees/hello-aa11bb22",
            "branch": "bots/hello-aa11bb22",
            "keptReason": "for inspection",
            "diffStat": "2 files changed, 14 insertions",
        },
        "answer": None,
        "sinceApproval": {"approvedAt": "2026-11-24T20:00:00.000Z", "done": 2, "failed": 1},
    },
}


def turn(bot_id, role, text, at, by):
    return {
        "schemaVersion": 1,
        "id": "msg-" + bot_id + "-" + at[:19].replace("-", "").replace(":", "") + "Z",
        "conversationId": bot_id,
        "botId": bot_id,
        "role": role,
        "text": text,
        "at": at,
        "runId": None,
        "by": by,
    }


def transcript(bot_id, messages):
    return {"version": 1, "conversationId": bot_id, "messages": messages}


TABLE_REPLY = (
    "Shadow traffic was faster at all three percentiles.\n\n"
    "Percentile      Legacy      Queue v2\n"
    "p50             120 ms         96 ms\n"
    "p95             410 ms        350 ms\n"
    "p99             980 ms        890 ms\n\n"
    "Wait for the canary results before calling this a win."
)

# Yesterday's turns stand above the window, so the cut lands on the Today line and that line
# carries the page-up marker with the count of lines it hides.
EARLIER = [
    ("Which folders did the last run skip?", "None. Every folder was archived."),
    ("How large is the archive now?", "4.2 GB across 1,318 files."),
    ("Did any file fail its checksum?", "No. All checksums matched."),
    (
        "How many runs finished this week?",
        "Five scheduled runs, all finished:\n\n- Monday in 12s\n- Tuesday in 41s\n- Wednesday in 13s",
    ),
    ("Why was Tuesday slower?", "The bucket throttled uploads for half a minute."),
    ("Thanks, leave it for now.", "Leaving the skip list as it is."),
]
archive_turns = []
minute = 24 * 60 + 60
for question, reply in EARLIER:
    archive_turns.append(turn("archive", "human", question, ago(minute), "ada"))
    archive_turns.append(turn("archive", "bot", reply, ago(minute - 1), "bot"))
    minute -= 3
archive_turns.append(turn("archive", "human", "How did queue latency compare last week?", ago(1), "ada"))
archive_turns.append(turn("archive", "bot", TABLE_REPLY, ago(0, 30), "bot"))

hello_turns = [
    turn("hello", "human", "What changed on main since yesterday?", ago(2), "ada"),
    turn("hello", "bot", "Three merges: lint fix, changelog and CI cache update.", ago(1), "bot"),
]

os.makedirs(OUT, exist_ok=True)
write("mockup-status.json", status)
write("mockup-inbox.json", inbox)
write("mockup-activity.json", activity)
write("mockup-refresh.json", refresh)
write("mockup-show-archive.json", show_archive)
write("mockup-show-hello.json", show_hello)
write("mockup-show-nightly-report.json", show_nightly)
write("mockup-show-digest.json", show_digest)
write("mockup-runs-" + NIGHTLY_RUN + ".json", runs_nightly)
write("mockup-run-failed.json", run_failed)
write("mockup-chat-transcript-archive.json", transcript("archive", archive_turns))
write("mockup-chat-transcript-hello.json", transcript("hello", hello_turns))
write("mockup-chat-transcript-digest.json", transcript("digest", []))
write("mockup-chat-transcript-nightly-report.json", transcript("nightly-report", []))
print("wrote the mockup world into", OUT)
