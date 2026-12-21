#!/usr/bin/env python3
"""Writes the plain world: the mockup world with on-topic conversations, for the README pictures.

Every mockup payload is copied under the plain- prefix. Archive keeps one short exchange about its
own run and hello keeps no conversation, so a picture of either page shows only the bot itself.
Run build-mockup-world.py first; this writes beside itself into payloads/ and touches nothing else.
"""

import json
import os
import shutil

HERE = os.path.dirname(os.path.abspath(__file__))
PAY = os.path.join(HERE, "payloads")

for name in sorted(os.listdir(PAY)):
    if name.startswith("mockup-"):
        shutil.copyfile(os.path.join(PAY, name), os.path.join(PAY, "plain-" + name[len("mockup-"):]))


def turn(bot_id, role, text, at, by):
    stamp = at.replace("-", "").replace(":", "").replace(".000", "")
    return {"schemaVersion": 1, "id": "msg-" + bot_id + "-" + stamp, "conversationId": bot_id,
            "botId": bot_id, "role": role, "text": text, "at": at, "runId": None, "by": by}


def write(name, doc):
    with open(os.path.join(PAY, name), "w", encoding="utf-8") as handle:
        json.dump(doc, handle, indent=2, ensure_ascii=False)
        handle.write("\n")


write("plain-chat-transcript-archive.json", {"version": 1, "conversationId": "archive", "messages": [
    turn("archive", "human", "Did any file fail its checksum?", "2026-11-25T21:13:00.000Z", "ada"),
    turn("archive", "bot", "No. All 18 checksums matched.", "2026-11-25T21:13:30.000Z", "bot"),
]})
write("plain-chat-transcript-hello.json", {"version": 1, "conversationId": "hello", "messages": []})
