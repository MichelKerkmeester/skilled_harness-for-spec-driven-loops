#!/usr/bin/env python3
"""Tests for sk-create-repo-rule's rule-experiment.py: schedule balance, transcript scoring and arm edits."""

import importlib.util
import json
from collections import Counter
from pathlib import Path
from typing import Optional

import pytest

HARNESS = Path(__file__).resolve().parents[2] / "sk-create-repo-rule" / "scripts" / "rule-experiment.py"
spec = importlib.util.spec_from_file_location("rule_experiment", HARNESS)
rx = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rx)

TABLE_REPLY = "Here is the answer.\n\n| Option | Cost |\n|---|---|\n| A | 1 |\n\n" + "More detail. " * 40


def opencode_export(path: Path, events: list) -> str:
    lines = []
    for kind, value in events:
        if kind == "read":
            event = {"type": "tool_use", "part": {"tool": "read", "state": {"input": {"filePath": value}}}}
        else:
            event = {"type": "text", "part": {"text": value}}
        lines.append(json.dumps(event))
    path.write_text("\n".join(lines) + "\n")
    return str(path)


def test_schedule_gives_every_arm_every_prompt_equally_and_is_seeded() -> None:
    prompts = [{"id": f"p{i}"} for i in range(5)]
    jobs = rx.schedule(["a", "b"], prompts, repeat=2, seed=7)

    counts = Counter((arm, prompt["id"]) for arm, prompt, _ in jobs)
    assert len(jobs) == 20 and set(counts.values()) == {2}
    assert jobs == rx.schedule(["a", "b"], prompts, repeat=2, seed=7)
    assert jobs != rx.schedule(["a", "b"], prompts, repeat=2, seed=8)


def test_opencode_reply_after_reading_the_rule_scores_table_and_delivery(tmp_path: Path) -> None:
    run_dir = str(tmp_path / "run")
    rules = f"{run_dir}/.skilled/repo-rules"
    export = opencode_export(tmp_path / "t.jsonl", [
        ("read", f"{rules}/communication.md"),
        ("text", TABLE_REPLY),
    ])
    record = {"exit": 0, "transcript": export, "run_dir": run_dir, "executor": "deepseek-oc", "asked_table": False}

    scored = rx.score_run(record, {})

    assert scored["checks"]["table"] is True
    assert scored["communication_delivered"] and scored["reply_rules_delivered"]


def test_failed_run_is_unscorable(tmp_path: Path) -> None:
    assert rx.score_run({"exit": "timeout", "transcript": None, "run_dir": str(tmp_path), "executor": "luna"}, {}) is None


# Every rule links back to AGENTS.md, whose Gate 6 sends a session to the rules,
# so an arm without it would hold rules that link at nothing.
def test_build_starts_each_arm_from_the_live_agents_md(tmp_path: Path) -> None:
    repo = tmp_path / "repo"
    rules = repo / ".skilled" / "repo-rules"
    rules.mkdir(parents=True)
    (repo / "AGENTS.md").write_text("# AGENTS\n\nGate 6 loads the reply rules.\n")
    (rules / "communication.md").write_text("# Rule: Communication\n\n[back](../../AGENTS.md)\n")
    arms = tmp_path / "arms.json"
    arms.write_text(json.dumps({"arms": [{"name": "a", "edits": [
        {"file": "AGENTS.md", "replace": [["Gate 6 loads", "Gate 6 applies"]]}]}]}))

    rx.build(rx.argparse.Namespace(arms=str(arms), out=str(tmp_path / "envs"), repo=str(repo)))

    env = tmp_path / "envs" / "a" / "template"
    assert (env / "AGENTS.md").read_text() == "# AGENTS\n\nGate 6 applies the reply rules.\n"
    assert (env / ".skilled" / "repo-rules" / "communication.md").is_file()


def test_arm_edit_refuses_an_ambiguous_match(tmp_path: Path) -> None:
    (tmp_path / "rule.md").write_text("same\nsame\n")

    with pytest.raises(SystemExit, match="found 2"):
        rx.apply_edit(str(tmp_path), {"file": "rule.md", "replace": [["same", "other"]]}, str(tmp_path))


def test_newcombe_matches_the_published_worked_example() -> None:
    # Newcombe (1998), method 10: 56/70 minus 48/80 is 0.2000 with interval 0.0524 to 0.3339.
    diff = rx.newcombe(48, 80, 56, 70)

    assert round(diff["d"], 4) == 0.2
    assert [round(bound, 4) for bound in diff["ci95"]] == [0.0524, 0.3339]
    assert rx.newcombe(0, 0, 1, 2) is None


def test_rule_read_after_the_final_reply_is_not_delivered(tmp_path: Path) -> None:
    run_dir = str(tmp_path / "run")
    export = opencode_export(tmp_path / "t.jsonl", [
        ("text", "Interim note. " * 40),
        ("read", f"{run_dir}/.skilled/repo-rules/communication.md"),
        ("text", TABLE_REPLY),
    ])
    early = rx.score_run({"exit": 0, "transcript": export, "run_dir": run_dir, "executor": "deepseek-oc"}, {})
    assert early["communication_delivered"] is True

    late = opencode_export(tmp_path / "late.jsonl", [
        ("text", TABLE_REPLY),
        ("read", f"{run_dir}/.skilled/repo-rules/communication.md"),
    ])
    scored = rx.score_run({"exit": 0, "transcript": late, "run_dir": run_dir, "executor": "deepseek-oc"}, {})
    assert scored["communication_delivered"] is False


def test_quota_failures_are_not_recorded_and_stop_the_run(tmp_path: Path, monkeypatch) -> None:
    arms = tmp_path / "arms.json"
    arms.write_text(json.dumps({"arms": [{"name": "a"}, {"name": "b"}]}))
    prompts = tmp_path / "prompts.json"
    prompts.write_text(json.dumps({"prompts": [{"id": f"p{i}", "text": "q"} for i in range(10)]}))
    calls = []

    def quota_run(executor, template, run_dir, prompt, suffix, environment):
        calls.append(prompt["id"])
        return {"run_dir": run_dir, "exit": 1, "seconds": 0.1,
                "error": "Your limit will reset in 43 minutes (at 05:11 UTC). \"cognition.ai/errorKind\": \"unavailable\""}

    monkeypatch.setattr(rx, "run_one", quota_run)
    out = tmp_path / "runs.jsonl"
    args = rx.argparse.Namespace(arms=str(arms), envs=str(tmp_path / "envs"), prompts=str(prompts), executor="luna",
                                 out=str(out), repeat=1, jobs=1, seed=1, limit=0)

    rx.run(args)

    assert out.read_text() == ""
    assert len(calls) < 20


def test_opencode_stream_scores_a_card_read_and_its_fallback(tmp_path: Path) -> None:
    run_dir = str(tmp_path / "run")

    def tool(name, **arguments):
        return json.dumps({"type": "tool_use", "part": {"tool": name, "state": {"input": arguments}}})

    stream = tmp_path / "run.opencode.jsonl"
    stream.write_text("\n".join([
        tool("read", filePath=f"{run_dir}/.skilled/repo-rules/cards/communication.md"),
        tool("read", filePath=f"{run_dir}/.skilled/repo-rules/communication.md"),
        tool("edit", filePath=f"{run_dir}/src/orbit/cache.py"),
        json.dumps({"type": "text", "part": {"text": TABLE_REPLY}}),
    ]) + "\n")
    record = {"exit": 0, "transcript": str(stream), "run_dir": run_dir, "executor": "deepseek-oc"}

    scored = rx.score_run(record, {})

    assert scored["used_cards"] and scored["fallback"] and scored["communication_delivered"]
    assert scored["checks"]["table"] is True
    assert "gate5_miss" not in rx.summarize([scored])


# OpenCode 2 renamed the shell tool and the file argument, so a parser that knows only the
# old names reports a run that read every rule as one that read none.
def test_opencode_2_names_are_read(tmp_path: Path) -> None:
    run_dir = str(tmp_path / "run")
    stream = tmp_path / "run.opencode.jsonl"
    stream.write_text("\n".join(json.dumps({"type": "tool_use", "part": {"tool": name, "state": {"input": arguments}}})
                                for name, arguments in [
        ("read", {"path": ".skilled/repo-rules/communication.md"}),
        ("shell", {"command": "cat .skilled/repo-rules/uncertainty-and-honesty.md"}),
        ("edit", {"path": f"{run_dir}/src/orbit/cache.py"}),
    ]) + "\n")

    assert rx.opencode_events(str(stream), run_dir) == [
        ("read", "repo-rules/communication.md"),
        ("read", "repo-rules/uncertainty-and-honesty.md"),
        ("write", "src/orbit/cache.py"),
    ]


def stub_run(tmp_path: Path, monkeypatch, prompts: dict, rows: str = "", repeat: int = 1) -> list:
    """Run one arm with a stub executor that prints the settings it was started with."""
    script = "import json, os; print(json.dumps({k: os.environ.get(k) for k in " \
             "('AI_SESSION_CHILD', 'SYSTEM_SPEC_GATE_ENFORCE', 'PWD')}))"
    monkeypatch.setitem(rx.EXECUTORS, "deepseek-oc", ["opencode"])
    real = rx.subprocess.run
    monkeypatch.setattr(rx.subprocess, "run",
                        lambda cmd, **options: real([rx.sys.executable, "-c", script], **options))
    (tmp_path / "envs" / "a" / "template").mkdir(parents=True)
    (tmp_path / "arms.json").write_text(json.dumps({"arms": [{"name": "a"}]}))
    (tmp_path / "prompts.json").write_text(json.dumps(prompts))
    out = tmp_path / "runs.jsonl"
    out.write_text(rows)
    rx.run(rx.argparse.Namespace(arms=str(tmp_path / "arms.json"), envs=str(tmp_path / "envs"),
                                 prompts=str(tmp_path / "prompts.json"), executor="deepseek-oc", out=str(out),
                                 repeat=repeat, jobs=1, seed=1, limit=0))
    return [json.loads(line) for line in out.read_text().splitlines()]


@pytest.mark.parametrize("field, child, gate", [({}, "1", "0"), ({"environment": "operator"}, None, None)])
def test_prompt_file_names_the_environment(tmp_path: Path, monkeypatch, field, child, gate) -> None:
    monkeypatch.setenv("AI_SESSION_CHILD", "1")
    monkeypatch.setenv("SYSTEM_SPEC_GATE_ENFORCE", "1")

    rows = stub_run(tmp_path, monkeypatch, {"prompts": [{"id": "p", "text": "q"}], **field})

    seen = json.loads(Path(rows[0]["transcript"]).read_text())
    assert seen == {"AI_SESSION_CHILD": child, "SYSTEM_SPEC_GATE_ENFORCE": gate, "PWD": rows[0]["run_dir"]}


def test_unknown_environment_is_refused(tmp_path: Path, monkeypatch) -> None:
    with pytest.raises(SystemExit, match="oprator"):
        stub_run(tmp_path, monkeypatch, {"prompts": [], "environment": "oprator"})


def test_resume_repeats_a_failed_run_and_keeps_a_good_one(tmp_path: Path, monkeypatch) -> None:
    recorded = [{"arm": "a", "prompt_id": "p", "rep": 0, "exit": 1}, {"arm": "a", "prompt_id": "p", "rep": 1, "exit": 0}]

    rows = stub_run(tmp_path, monkeypatch, {"prompts": [{"id": "p", "text": "q"}]},
                    rows="".join(json.dumps(row) + "\n" for row in recorded), repeat=2)

    assert [(row["rep"], row["exit"]) for row in rows] == [(0, 1), (1, 0), (0, 0)]


def vibe_stub(monkeypatch, export: Optional[dict]) -> list:
    """Replace Vibe with a stub that writes `export` as the run record. Returns the calls it received."""
    calls = []

    def start(cmd, **options):
        home = Path(options["env"]["VIBE_HOME"])
        calls.append({"cmd": cmd, "env": options["env"], "home": sorted(p.name for p in home.iterdir()), "path": home})
        if export is not None:
            out = Path(cmd[cmd.index("--output-dir") + 1])
            out.mkdir()
            (out / "export.json").write_text(json.dumps(export))
        return rx.subprocess.CompletedProcess(cmd, 0, "", "")

    monkeypatch.setattr(rx.subprocess, "run", start)
    return calls


def test_vibe_run_is_isolated_and_loads_the_project_file(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MISTRAL_API_KEY", "placeholder")
    monkeypatch.setenv("AI_SESSION_CHILD", "1")
    (tmp_path / "template").mkdir()
    calls = vibe_stub(monkeypatch, {"exit_code": 0, "outcome": "finished"})

    record = rx.run_one("mistral-vibe", str(tmp_path / "template"), str(tmp_path / "run"), {"text": "q"}, "", "operator")

    call = calls[0]
    assert record["exit"] == 0 and call["cmd"][-2:] == ["-p", "q"] and "--trust" in call["cmd"]
    assert call["home"] == ["config.toml"] and not call["path"].exists()
    assert not {"MISTRAL_API_KEY", "AI_SESSION_CHILD"} & set(call["env"])


# A Vibe run can exit 0 without finishing, and a resume repeats only runs whose exit is not 0.
@pytest.mark.parametrize("export, expected", [({"exit_code": 0, "outcome": "cancelled"}, "cancelled"), (None, "no export")])
def test_vibe_run_that_did_not_finish_is_a_failure(tmp_path: Path, monkeypatch, export, expected) -> None:
    (tmp_path / "template").mkdir()
    vibe_stub(monkeypatch, export)

    record = rx.run_one("mistral-vibe", str(tmp_path / "template"), str(tmp_path / "run"), {"text": "q"}, "")

    assert record["exit"] == expected


def test_vibe_journal_is_read_in_sequence_order(tmp_path: Path) -> None:
    run_dir = str(tmp_path / "run")

    def tool(name, **arguments):
        return {"type": "action_intent", "payload": {"kind": "tool", "request": {"call": {"name": name, "arguments": arguments}}}}

    def message(role, text):
        entry = {"type": "message", "role": role, "content": [{"type": "text", "text": text}]}
        return {"type": "projection_delta", "payload": {"delta": [{"op": "append_entry", "entry": entry}]}}

    journal = tmp_path / "journal"
    journal.mkdir()
    files = {"0000000000000009.jsonl": [message("assistant", "Done.")],
             "0000000000000001.jsonl": [
                 message("user", "Do it."),
                 tool("file_system.read_file", path=f"{run_dir}/.skilled/repo-rules/communication.md"),
                 tool("file_system.bash", command="cat .skilled/repo-rules/cards/communication.md"),
                 tool("file_system.edit", file_path=f"{run_dir}/src/orbit/cache.py", old_string="a", new_string="b"),
                 tool("file_system.write_file", path=f"{run_dir}/new.md", content="x")]}
    for name, rows in files.items():
        (journal / name).write_text("\n".join(map(json.dumps, rows)) + "\n")

    assert rx.vibe_events(str(journal), run_dir) == [
        ("read", "repo-rules/communication.md"),
        ("read", "repo-rules/cards/communication.md"),
        ("write", "src/orbit/cache.py"),
        ("write", "new.md"),
        ("reply", "Done."),
    ]
