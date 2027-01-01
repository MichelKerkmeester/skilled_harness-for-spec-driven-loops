#!/usr/bin/env python3
# ───────────────────────────────────────────────────────────────
# COMPONENT: CREATE-MANUAL-TESTING-PLAYBOOK BENCHMARK FAMILY REGISTRY PARITY
# ───────────────────────────────────────────────────────────────
"""Validate benchmark family routing and resource parity in the owner packet.

Usage: python3 test_create_benchmark_family_registry.py
Output: A PASS line or an assertion describing the first registry mismatch.
"""

import ast
import re
from pathlib import Path


LANE_OWNED_TEMPLATE_PATTERN = re.compile(
    r"(?:^|[_-])(runner|rubric|scorer|adapter|reducer)(?:[_-]|$)",
    re.IGNORECASE,
)
BENCHMARK_INTENTS = frozenset({"MCP_PROMOTION", "BEHAVIOR_BENCHMARK"})


def _extract_families(router_text: str) -> tuple[str, ...]:
    """Return the literal FAMILIES discriminator from the owner router."""
    match = re.search(r"FAMILIES\s*=\s*(\[[^\]]+\])", router_text, re.DOTALL)
    assert match, "owner ROUTER.md has no literal FAMILIES list"
    families = ast.literal_eval(match.group(1))
    assert isinstance(families, list) and all(
        isinstance(family, str) for family in families
    ), "FAMILIES must be a literal list of strings"
    assert len(families) == len(set(families)), "FAMILIES contains duplicate keys"
    return tuple(families)


def _extract_family_table(router_text: str) -> str:
    """Return only the benchmark family table section."""
    match = re.search(
        r"### Benchmark Families\n(?P<table>.*?)\n### Routing Decision",
        router_text,
        re.DOTALL,
    )
    assert match, "owner ROUTER.md has no Benchmark Families table"
    return match.group("table")


def _extract_intent_model(router_text: str) -> dict:
    """Return the INTENT_MODEL dict from the router pseudocode."""
    match = re.search(
        r"INTENT_MODEL\s*=\s*(\{.*?\n\})\n", router_text, re.DOTALL
    )
    assert match, "owner ROUTER.md has no INTENT_MODEL block"
    return ast.literal_eval(match.group(1))


def _extract_resource_map(router_text: str) -> dict:
    """Return the RESOURCE_MAP dict from the router pseudocode."""
    match = re.search(
        r"RESOURCE_MAP\s*=\s*(\{.*?\n\})\n\nUNKNOWN_FALLBACK", router_text, re.DOTALL
    )
    assert match, "owner ROUTER.md has no RESOURCE_MAP block"
    return ast.literal_eval(match.group(1))


def validate_registry() -> None:
    """Assert router, resources, projections, and ownership boundaries agree."""
    sk_doc_root = Path(__file__).resolve().parents[2]
    owner_root = sk_doc_root / "sk-create-manual-testing-playbook"
    assets_root = owner_root / "assets"
    references_root = owner_root / "references"
    benchmark_references = references_root / "benchmark"
    benchmark_assets = assets_root / "benchmark"

    assert owner_root.is_dir(), f"owner packet missing: {owner_root}"
    assert benchmark_references.is_dir(), f"benchmark references missing: {benchmark_references}"
    assert benchmark_assets.is_dir(), f"benchmark assets missing: {benchmark_assets}"

    router_text = (owner_root / "ROUTER.md").read_text(encoding="utf-8")
    families = _extract_families(router_text)
    family_table = _extract_family_table(router_text)
    intent_model = _extract_intent_model(router_text)
    resource_map = _extract_resource_map(router_text)

    # FAMILIES carries exactly the two benchmark family keys.
    assert set(families) == {"behavior_benchmark", "mcp_promotion"}, (
        f"FAMILIES must be exactly behavior_benchmark and mcp_promotion, got {families}"
    )

    # Both benchmark intents exist in the intent model at weight 4.
    for intent in BENCHMARK_INTENTS:
        assert intent in intent_model, f"intent '{intent}' missing from INTENT_MODEL"
        assert intent_model[intent]["weight"] == 4, (
            f"intent '{intent}' must fire at weight 4"
        )
        assert intent in resource_map, f"intent '{intent}' missing from RESOURCE_MAP"

    # "scenario contract" stays a benchmark phrase, not a playbook phrase.
    behavior_keywords = intent_model["BEHAVIOR_BENCHMARK"]["keywords"]
    assert "scenario contract" in behavior_keywords, (
        "'scenario contract' must stay a BEHAVIOR_BENCHMARK keyword"
    )
    for intent, cfg in intent_model.items():
        if intent in BENCHMARK_INTENTS:
            continue
        for kw in cfg["keywords"]:
            assert kw != "scenario contract", (
                f"'scenario contract' must not appear in playbook intent '{intent}'"
            )

    # Every family key appears in the family table.
    for family in families:
        token = f"`{family}`"
        assert token in family_table, (
            f"family '{family}' is missing from the ROUTER family table"
        )

    # Every RESOURCE_MAP path exists on disk.
    for intent, paths in resource_map.items():
        for rel_path in paths:
            full_path = owner_root / rel_path
            assert full_path.is_file(), (
                f"RESOURCE_MAP path missing on disk: {rel_path} (intent '{intent}')"
            )

    # Every file in references/benchmark/ and assets/benchmark/ is routed by at
    # least one benchmark intent.
    routed = set()
    for intent in BENCHMARK_INTENTS:
        routed.update(resource_map.get(intent, []))

    for root in (benchmark_references, benchmark_assets):
        for path in sorted(root.rglob("*.md")):
            rel = path.relative_to(owner_root).as_posix()
            assert rel in routed, (
                f"benchmark file not routed by any intent: {rel}"
            )

    # No lane-owned template (runner, rubric, scorer, adapter, reducer) in assets/benchmark.
    for template_path in benchmark_assets.rglob("*template*"):
        if not template_path.is_file():
            continue
        assert not LANE_OWNED_TEMPLATE_PATTERN.search(template_path.stem), (
            "family assets must not template lane-owned runners, rubrics, scorers, "
            f"adapters, or reducers: {template_path}"
        )

    benchmark_file_count = len(
        list(benchmark_references.rglob("*.md"))
    ) + len(list(benchmark_assets.rglob("*.md")))

    print(
        "PASS: benchmark family registry parity "
        f"({len(families)} families, {len(BENCHMARK_INTENTS)} benchmark intents, "
        f"{benchmark_file_count} benchmark files routed)"
    )


if __name__ == "__main__":
    validate_registry()
