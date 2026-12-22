#!/usr/bin/env python3
# ───────────────────────────────────────────────────────────────
# TEST: CREATE WORKFLOW MODE CONTRACT
# ───────────────────────────────────────────────────────────────

"""Verify that every create workflow keeps its steps, gates, stop rules and
checkpoints in both modes. The fixture is the reviewed contract: change it only
together with a wanted change in a workflow.

Usage: python3 .skilled/commands/create/assets/tests/test_workflow_mode_contract.py
"""

import json
import unittest

from workflow_modes import ASSET_ROOT, MODES, load_workflow, project, workflow_steps


# The benchmark workflow marks a template with the family it belongs to, which is not a mode.
FAMILY_MARKERS = {"mcp_promotion"}
FIXTURE = ASSET_ROOT / "tests" / "fixtures" / "workflow-mode-contract.json"


def mode_markers(node):
    """Yield every mapping that carries applies_to."""
    if isinstance(node, dict):
        if "applies_to" in node:
            yield node
        for value in node.values():
            yield from mode_markers(value)
    elif isinstance(node, list):
        for value in node:
            yield from mode_markers(value)


class WorkflowModeContractTest(unittest.TestCase):
    """Protect what each execution mode gets from the one workflow file."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.contract = json.loads(FIXTURE.read_text(encoding="utf-8"))
        cls.workflows = {command: load_workflow(command) for command in cls.contract}

    def test_the_fixture_covers_every_create_workflow(self) -> None:
        on_disk = {path.stem[len("create-"):] for path in ASSET_ROOT.glob("create-*.yaml")}
        self.assertEqual(set(self.contract), on_disk)

    def test_both_modes_keep_every_step_and_hard_gate(self) -> None:
        for command, expected in self.contract.items():
            for mode in MODES:
                with self.subTest(command=command, mode=mode):
                    view = project(self.workflows[command], mode)
                    self.assertEqual(list(workflow_steps(view)), expected["steps"])
                    self.assertEqual(list(view["gate_logic"]["hard"]), expected["hardGates"])

    def test_checkpoints_run_under_confirm_only(self) -> None:
        for command, expected in self.contract.items():
            for mode, wanted in (("auto", []), ("confirm", expected["confirmCheckpoints"])):
                with self.subTest(command=command, mode=mode):
                    steps = workflow_steps(project(self.workflows[command], mode))
                    self.assertEqual([name for name, step in steps.items() if "checkpoint" in step], wanted)

    def test_the_mode_block_lists_the_checkpoints(self) -> None:
        for command, expected in self.contract.items():
            with self.subTest(command=command):
                mode_block = self.workflows[command]["execution_mode"]
                self.assertEqual(mode_block["values"], list(MODES))
                self.assertEqual(mode_block["default"], "confirm")
                self.assertEqual(mode_block["checkpoints"], expected["confirmCheckpoints"])

    def test_stop_rules_stay_with_their_mode(self) -> None:
        for command, expected in self.contract.items():
            with self.subTest(command=command):
                auto = project(self.workflows[command], "auto").get("autonomous_execution", {})
                confirm = project(self.workflows[command], "confirm").get("interactive_execution", {})
                self.assertEqual(auto.get("pause_conditions", []), expected["autoPauseConditions"])
                self.assertEqual(confirm.get("non_negotiable", []), expected["confirmNonNegotiable"])

    def test_mode_markers_name_a_real_mode(self) -> None:
        for command, workflow in self.workflows.items():
            with self.subTest(command=command):
                self.assertEqual(set(workflow["mode_overrides"]), {"confirm"})
                for node in mode_markers(workflow):
                    self.assertIn(node["applies_to"], FAMILY_MARKERS.union(MODES))


if __name__ == "__main__":
    unittest.main()
