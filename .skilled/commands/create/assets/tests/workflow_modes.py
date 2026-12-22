#!/usr/bin/env python3
# ───────────────────────────────────────────────────────────────
# COMPONENT: CREATE WORKFLOW MODE PROJECTION
# ───────────────────────────────────────────────────────────────

"""Read a create workflow file the way one execution mode reads it.

Each create command keeps one workflow file for :auto and :confirm. A block
marked ``applies_to`` runs in that mode only, and a ``mode_overrides.<mode>``
value replaces the value at the same path. ``project`` applies both rules, so a
test can check what a single mode really gets.
"""

import copy
from pathlib import Path

import yaml


ASSET_ROOT = Path(__file__).resolve().parents[1]
MODES = ("auto", "confirm")


def load_workflow(command):
    """Load the workflow file of one create command."""
    return yaml.safe_load((ASSET_ROOT / f"create-{command}.yaml").read_text(encoding="utf-8"))


def _other_mode(node, mode):
    return isinstance(node, dict) and node.get("applies_to") in MODES and node["applies_to"] != mode


def _strip(node, mode):
    if isinstance(node, dict):
        return {
            key: _strip(value, mode)
            for key, value in node.items()
            if key != "applies_to" and not _other_mode(value, mode)
        }
    if isinstance(node, list):
        return [_strip(value, mode) for value in node if not _other_mode(value, mode)]
    return node


def _override(base, extra):
    for key, value in extra.items():
        if isinstance(value, dict) and isinstance(base.get(key), dict):
            _override(base[key], value)
        else:
            base[key] = value


def project(workflow, mode):
    """Return the workflow as the given mode executes it."""
    view = copy.deepcopy(workflow)
    overrides = view.pop("mode_overrides", {}).get(mode, {})
    view = _strip(view, mode)
    _override(view, overrides)
    return view


def workflow_steps(view):
    """Return the step map of a workflow or of one of its mode views."""
    return view.get("workflow") or view["readme_workflow"]
