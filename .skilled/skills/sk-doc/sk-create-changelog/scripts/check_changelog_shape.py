#!/usr/bin/env python3
# ---------------------------------------------------------------------------
# COMPONENT: Changelog Shape Check
# ---------------------------------------------------------------------------
"""Fail a global changelog entry whose shape breaks the template's ceilings.

The template in ../assets/changelog-template.md sets the ceilings. This script
holds the same numbers, so a change to one is a change to both.

The shape rules, each an error:

  glance-order  glance rows and tagged bullets follow the order of the sections they name
  spec-line     the spec-folder line carries paths only, never a "(Level N)" label
  spec-position the spec-folder line closes the entry, after an "&nbsp;" line
  checked-section  an expanded entry carries a "How It Was Checked" section
  sentence-max  no prose sentence runs past 22 words
  sentence-mean the prose averages at most 10 words a sentence

The layout rules hold every new entry, component or release, to the layout the
published v4.1.0.0 to v4.2.2.0 releases share:

  title         one H1, "# v{VERSION}, {Editorial Title}", with the file's own version
  frontmatter   the five keys every entry carries
  sections      the fixed sections are there, once each and in order
  separator     an "&nbsp;" line before every H2 and nowhere else, and no "---" rule
  heading       items are H4, never H3
  bold          bold text only in a folded block's summary header
  one-line      one source line per paragraph and bullet
  folded        a blank line inside each end of a <details> block
  opening       compact: a summary. Expanded: 2 to 6 lead sentences, each with bullets
  tier          ten changes or a breaking change take the expanded format
  glance-table  expanded: the Change, What It Means and Section table, each row linked
  anchor        expanded: every H4 ends with a unique anchor, and every link resolves
  item          expanded: bullets under at most one lead sentence, the same in every item
  breaking      expanded: a warning box has its line in the numbered important box

The sentence rules read prose only: paragraphs and bullets, with headings,
tables, quoted lines, HTML tag lines and fenced code left out. An inline code span counts as
one word, because a reader takes a command or a path in as one thing.

The order check reads the section each glance row names. The default glance is
a table whose "Section" column names the H2, one row per change. An older entry
uses bullets that end in a "<!-- section: Topical Domain -->" comment or carry a
visible "(Topical Domain)" tag after the bold lead-in. An entry whose rows and
bullets name no section skips the check, because nothing says which section a
line summarizes.

The spec-folder line may sit inside a closing <details> block, so the entry ends
"&nbsp;", "<details>", "<summary>", the line, "</details>".

Usage: check_changelog_shape.py <entry.md> [<entry.md> ...]
       check_changelog_shape.py --staged
       check_changelog_shape.py --since <git-ref>

--staged reads the entries staged for commit and --since the entries changed
between a ref and HEAD. Both hold a new entry to every rule. An entry that was
there before fails only on what the change adds, so old entries stay editable.

Exit codes: 0 every entry passes, 1 an entry breaks a rule, 2 a usage or read error
"""

import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

# ---------------------------------------------------------------------------
# 1. CEILINGS
# ---------------------------------------------------------------------------

SENTENCE_MAX_WORDS = 22
SENTENCE_MEAN_WORDS = 10
# The section that holds the before-and-after evidence and the test results.
CHECKED_SECTION = "how it was checked"

# H2 sections every expanded entry carries. Every other H2 is a topical section.
FIXED_SECTIONS = {"why this release", "what's new at a glance", "upgrade notes", "upgrade"}
GLANCE_SECTION = "what's new at a glance"

FENCE = re.compile(r"^\s*(`{3,}|~{3,})")
H2 = re.compile(r"^##\s+(.+?)\s*#*\s*$")
H4 = re.compile(r"^####\s+\S")
BULLET = re.compile(r"^[-*]\s+")
GLANCE_TAG = re.compile(r"^[-*]\s+\*\*.+?\*\*\s*\(([^()]+)\)")
# The same tag as a trailing comment, which a rendered page and release notes do not show.
GLANCE_COMMENT_TAG = re.compile(r"<!--\s*section:\s*(.+?)\s*-->\s*$")


def glance_tag(line):
    """Return the section a glance bullet names, from its comment or its visible tag."""
    match = GLANCE_COMMENT_TAG.search(line) or GLANCE_TAG.match(line)
    return match.group(1).strip() if match else None
SPEC_LINE = re.compile(r"^>\s*Spec folders?:", re.IGNORECASE)
LEVEL_LABEL = re.compile(r"\(\s*Level\b[^)]*\)", re.IGNORECASE)
NOT_PROSE = re.compile(r"^\s*(#|>|\||&nbsp;\s*$|<.*>\s*$)")
# A details block's own tag lines may sit between the spec-folder line and the
# "&nbsp;" line before it, or after the line, without the line losing its place.
DETAILS_TAG = re.compile(r"^\s*(</?details>|<summary>.*</summary>)\s*$", re.IGNORECASE)
TABLE_RULE = re.compile(r"^\s*\|?\s*:?-{3,}")
LINK_TEXT = re.compile(r"\[([^\]]*)\]\([^)]*\)")
COMMENT = re.compile(r"<!--.*?-->")
CODE_SPAN = re.compile(r"`[^`\n]*`")
# A closing quote or bracket after the stop belongs to the sentence it ends.
# A colon does not end a sentence, or "Do this: then a long tail" would pass as two.
SENTENCE_END = re.compile(r"(?<=[.!?])[\"')\]]*\s+")
# An ordered-list number is a marker, not a word, so it is stripped like a bullet.
LIST_MARKER = re.compile(r"^(?:[-*]|\d+[.)])\s+")


# ---------------------------------------------------------------------------
# 2. PARSING
# ---------------------------------------------------------------------------

def split_body(text):
    """Return (offset, body): the lines below the frontmatter and how many lines it took."""
    lines = text.splitlines()
    if lines and lines[0].strip() == "---":
        for index in range(1, len(lines)):
            if lines[index].strip() == "---":
                return index + 1, lines[index + 1:]
    return 0, lines


def outside_fences(lines, offset):
    """Yield (file_line_number, line) for body lines outside fenced code."""
    fence = None
    for number, line in enumerate(lines, start=offset + 1):
        match = FENCE.match(line)
        if match:
            marker = match.group(1)[0]
            if fence is None:
                fence = marker
            elif marker == fence:
                fence = None
            continue
        if fence is None:
            yield number, line


def table_cells(line):
    """Split a table row into its cell texts, with links read as their text."""
    cells = line.strip().strip("|").split("|")
    return [LINK_TEXT.sub(r"\1", cell).strip() for cell in cells]


def read_shape(lines, offset):
    """Collect the headings, glance rows and spec lines the rules read.

    Each glance entry is (line_number, section_name_or_None): a table row's
    "Section" cell, or a bullet's tag.
    """
    shape = {"h2": [], "h4": 0, "glance": [], "spec": []}
    current, section_column = None, None
    for number, line in outside_fences(lines, offset):
        heading = H2.match(line)
        if heading:
            current = heading.group(1).strip()
            shape["h2"].append(current)
            section_column = None
            continue
        in_glance = current and current.lower() == GLANCE_SECTION
        if H4.match(line):
            shape["h4"] += 1
        elif in_glance and BULLET.match(line):
            shape["glance"].append((number, glance_tag(line)))
        elif in_glance and line.lstrip().startswith("|") and not TABLE_RULE.match(line):
            cells = table_cells(line)
            if section_column is None:
                lowered = [cell.lower() for cell in cells]
                section_column = lowered.index("section") if "section" in lowered else -1
            elif section_column >= 0:
                name = cells[section_column] if section_column < len(cells) else ""
                shape["glance"].append((number, name or None))
        if SPEC_LINE.match(line):
            shape["spec"].append((number, line))
    return shape


def prose_paragraphs(lines, offset):
    """Yield (first_line_number, text) for each prose paragraph or list item.

    A sentence hard-wrapped across lines is joined back first, so a wrap
    cannot split one long sentence into two short ones.
    """
    start, parts = None, []
    for number, line in outside_fences(lines, offset):
        if not line.strip() or NOT_PROSE.match(line):
            if parts:
                yield start, " ".join(parts)
            start, parts = None, []
            continue
        text = COMMENT.sub("", line).strip()
        if LIST_MARKER.match(text) and parts:
            yield start, " ".join(parts)
            start, parts = None, []
        if not parts:
            start = number
        parts.append(LIST_MARKER.sub("", text))
    if parts:
        yield start, " ".join(parts)


def prose_sentences(lines, offset):
    """Yield (file_line_number, word_count) for each sentence of prose."""
    for number, text in prose_paragraphs(lines, offset):
        text = CODE_SPAN.sub("code", text).replace("**", "")
        for sentence in SENTENCE_END.split(text):
            words = len(sentence.split())
            if words:
                yield number, words


def is_expanded(shape):
    """An entry is expanded when it carries H4 items or an Upgrade Notes section."""
    names = {name.lower() for name in shape["h2"]}
    return shape["h4"] > 0 or "upgrade notes" in names


# ---------------------------------------------------------------------------
# 3. RULES
# ---------------------------------------------------------------------------

def check_glance_order(shape):
    """Return (violations, skipped) for the tagged-bullet order rule."""
    tags = shape["glance"]
    if not any(name for _, name in tags):
        return [], True

    topical = [name for name in shape["h2"] if name.lower() not in FIXED_SECTIONS]
    position = {name.lower(): index for index, name in enumerate(topical)}
    violations = []
    last_index, last_name = -1, None
    for number, name in tags:
        if not name:
            violations.append(f"line {number}: the glance line names no section, and every other line does")
            continue
        index = position.get(name.lower())
        if index is None:
            violations.append(f"line {number}: the tag ({name}) names no topical section in this entry")
            continue
        if index < last_index:
            violations.append(
                f"line {number}: ({name}) comes after ({last_name}), but its section comes first in the body"
            )
        last_index, last_name = index, name
    return violations, False


def check_spec_position(lines, offset, spec):
    """Return violations for spec-folder lines that do not close the entry.

    A reader meets the change before the bookkeeping, so the blockquote comes
    last, after an `&nbsp;` line. Its continuation lines belong to it, and so do
    the tag lines of a details block that folds it. An entry with one block per
    dated section may follow each block with the next section's heading.
    """
    violations = []
    several = len(spec) > 1
    for number, _line in spec:
        index = number - offset - 1
        # A spec line straight under another quoted line is part of that
        # blockquote, which the line above it already placed.
        if index > 0 and lines[index - 1].startswith(">"):
            continue
        end = index + 1
        while end < len(lines) and lines[end].startswith(">"):
            end += 1
        rest = next((line for line in lines[end:] if line.strip() and not DETAILS_TAG.match(line)), None)
        if rest is not None and not (several and H2.match(rest)):
            violations.append(f"line {number}: content follows the spec-folder line. Move the line to the end of the entry")
        before = next(
            (line for line in reversed(lines[:index]) if line.strip() and not DETAILS_TAG.match(line)), None
        )
        if before is None or before.strip() != "&nbsp;":
            violations.append(f"line {number}: put an \"&nbsp;\" line before the spec-folder line")
    return violations


def check_entry(text):
    """Return (violations, notes) for one entry, each violation tagged with its rule."""
    offset, lines = split_body(text)
    shape = read_shape(lines, offset)
    expanded = is_expanded(shape)
    violations, notes = [], []

    if expanded:
        order, skipped = check_glance_order(shape)
        violations.extend(("glance-order", message) for message in order)
        if skipped:
            notes.append("glance-order skipped: no glance row or bullet names a section")

    for number, line in shape["spec"]:
        label = LEVEL_LABEL.search(line)
        if label:
            violations.append(("spec-line", f"line {number}: drop the {label.group(0)} label, the line carries paths only"))

    violations.extend(("spec-position", message) for message in check_spec_position(lines, offset, shape["spec"]))

    if expanded and CHECKED_SECTION not in {name.lower() for name in shape["h2"]}:
        violations.append(
            ("checked-section", "no \"How It Was Checked\" section: say what was measured before and after, and which tests ran")
        )

    sentences = list(prose_sentences(lines, offset))
    for number, words in sentences:
        if words > SENTENCE_MAX_WORDS:
            violations.append(
                ("sentence-max", f"line {number}: a sentence of {words} words, ceiling {SENTENCE_MAX_WORDS}. Split it")
            )
    if sentences:
        mean = sum(words for _, words in sentences) / len(sentences)
        if mean > SENTENCE_MEAN_WORDS:
            violations.append(
                ("sentence-mean", f"{mean:.1f} words a sentence on average, ceiling {SENTENCE_MEAN_WORDS}. Use more, shorter sentences")
            )

    return violations, notes


# ---------------------------------------------------------------------------
# 4. LAYOUT
# ---------------------------------------------------------------------------

OPENING_MIN_PARTS, OPENING_MAX_PARTS = 2, 6
COMPACT_MAX_CHANGES = 9
FRONTMATTER_KEYS = ("title", "description", "trigger_phrases", "importance_tier", "contextType")
COMPACT_ORDER = ("why this release", GLANCE_SECTION, CHECKED_SECTION, "upgrade")
COMPACT_REQUIRED = (GLANCE_SECTION, "upgrade")
EXPANDED_REQUIRED = ("why this release", GLANCE_SECTION, CHECKED_SECTION, "upgrade notes")
GLANCE_HEADER = ["change", "what it means", "section"]
VERSION = r"v\d+(?:\.\d+){3}"
ENTRY_NAME = re.compile(rf"(?:^|/)changelog/(?:[^/]+/)*({VERSION})\.md$")
H1 = re.compile(r"^#\s+(.+?)\s*$")
ANCHOR = re.compile(r'<a id="([^"]+)"></a>\s*$')
ANCHOR_LINK = re.compile(r"\]\(#([^)]+)\)")
BOX = re.compile(r"^>\s*\[!(\w+)\]")
NUMBERED_QUOTE = re.compile(r"^>\s*\d+\.\s")
COUNT_LINE = re.compile(r"^>\s*([A-Za-z-]+|\d+)\s+(?:breaking\s+)?changes?\b", re.IGNORECASE)
ANY_BULLET = re.compile(r"^\s*(?:[-*]|\d+[.)])\s+")
BLOCK_START = re.compile(r"^\s*(?:-{3,}\s*$|[-*]\s|\d+[.)]\s|[#>|<]|&nbsp;|`{3}|~{3})")
NUMBER_WORDS = {
    word: value for value, word in enumerate(
        "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen "
        "sixteen seventeen eighteen nineteen twenty".split()
    )
}


def blocks_of(lines):
    """Group (number, line) pairs into blank-line separated blocks."""
    block = []
    for number, line in lines:
        if line.strip():
            block.append((number, line))
        elif block:
            yield block
            block = []
    if block:
        yield block


def split_sections(numbered):
    """Return (opening, [(name, number, lines)]) for the body lines outside fences."""
    opening, sections = [], []
    for number, line in numbered:
        heading = H2.match(line)
        if heading:
            sections.append((heading.group(1).strip(), number, []))
        elif sections:
            sections[-1][2].append((number, line))
        else:
            opening.append((number, line))
    return opening, sections


def is_paragraph(block):
    return not BLOCK_START.match(block[0][1])


def check_title(numbered, version):
    titles = [(number, H1.match(line).group(1)) for number, line in numbered if H1.match(line)]
    if len(titles) != 1:
        return [("title", f"{len(titles)} H1 lines, need one: \"# {version or 'v{VERSION}'}, {{Editorial Title}}\"")]
    number, title = titles[0]
    match = re.match(rf"({VERSION}), \S", title)
    if not match:
        return [("title", f"line {number}: write the H1 as \"# {version or 'v{VERSION}'}, {{Editorial Title}}\"")]
    if version and match.group(1) != version:
        return [("title", f"line {number}: the H1 names {match.group(1)}, the file is {version}")]
    return []


def check_frontmatter(text, offset):
    head = text.splitlines()[:offset]
    return [
        ("frontmatter", f"the frontmatter has no {key}")
        for key in FRONTMATTER_KEYS if not any(line.startswith(f"{key}:") for line in head)
    ]


def check_sections(sections, expanded):
    names = [name.lower() for name, _, _ in sections]
    required = EXPANDED_REQUIRED if expanded else COMPACT_REQUIRED
    label = "an expanded" if expanded else "a compact"
    violations = [
        ("sections", f"{label} entry needs one \"## {name}\" section, this one has {names.count(name)}")
        for name in required if names.count(name) != 1 and name != CHECKED_SECTION
    ]
    fixed = [name for name in names if name in (EXPANDED_REQUIRED if expanded else COMPACT_ORDER)]
    order = [name for name in (EXPANDED_REQUIRED if expanded else COMPACT_ORDER) if name in fixed]
    if len(fixed) == len(set(fixed)) and fixed != order:
        violations.append(("sections", f"the fixed sections run {fixed}, need {order}"))
    if not expanded:
        violations.extend(
            ("sections", f"line {number}: a compact entry has no \"## {name}\" section")
            for name, number, _ in sections if name.lower() not in COMPACT_ORDER
        )
    elif GLANCE_SECTION in names and CHECKED_SECTION in names and not violations:
        topical = names[names.index(GLANCE_SECTION) + 1:names.index(CHECKED_SECTION)]
        if not topical or len(topical) + len(fixed) != len(names):
            violations.append(("sections", "the topical sections go between the glance table and How It Was Checked"))
    return violations


def check_lines(numbered):
    """The rules one line or its neighbours decide."""
    violations = []
    for index, (number, line) in enumerate(numbered):
        before = next((text for _, text in reversed(numbered[:index]) if text.strip()), "")
        after = next((text for _, text in numbered[index + 1:] if text.strip()), "")
        following = numbered[index + 1][1] if index + 1 < len(numbered) else ""
        stripped = line.strip()
        if H2.match(line) and before.strip() != "&nbsp;":
            violations.append(("separator", f"line {number}: put an \"&nbsp;\" line before this H2"))
        if stripped == "&nbsp;" and not (H2.match(after) or DETAILS_TAG.match(after) or SPEC_LINE.match(after)):
            violations.append(("separator", f"line {number}: an \"&nbsp;\" line goes before an H2 or the closing spec line only"))
        if re.match(r"^(-{3,}|\*{3,}|_{3,})$", stripped):
            violations.append(("separator", f"line {number}: no horizontal rule in the body"))
        if re.match(r"^###\s", line):
            violations.append(("heading", f"line {number}: use H4 for an item, not H3"))
        if "**" in CODE_SPAN.sub("", line):
            violations.append(("bold", f"line {number}: bold text belongs only in a folded block's summary header"))
        if stripped and following.strip() and not BLOCK_START.match(following) and (
            ANY_BULLET.match(line) or not BLOCK_START.match(line)
        ):
            violations.append(("one-line", f"line {number}: write each paragraph and bullet on one source line"))
        if stripped.startswith("<summary>"):
            if not re.fullmatch(r"<summary><b>.+</b></summary>", stripped):
                violations.append(("folded", f"line {number}: write the header as <summary><b>...</b></summary>"))
            if following.strip():
                violations.append(("folded", f"line {number}: put a blank line after the summary line"))
        if stripped == "</details>" and index and numbered[index - 1][1].strip():
            violations.append(("folded", f"line {number}: put a blank line before </details>"))
    return violations


def check_opening(opening, expanded):
    blocks = [block for block in blocks_of(opening) if not H1.match(block[0][1]) and block[0][1].strip() != "&nbsp;"]
    if not expanded:
        if any(is_paragraph(block) for block in blocks):
            return []
        return [("opening", "no summary paragraph before the first section")]
    leads = [index for index, block in enumerate(blocks) if is_paragraph(block)]
    violations = []
    if not OPENING_MIN_PARTS <= len(leads) <= OPENING_MAX_PARTS:
        violations.append((
            "opening",
            f"{len(leads)} lead sentences, need {OPENING_MIN_PARTS} to {OPENING_MAX_PARTS}, each with short bullets under it",
        ))
    for index in leads:
        if index + 1 >= len(blocks) or not BULLET.match(blocks[index + 1][0][1]):
            violations.append(("opening", f"line {blocks[index][0][0]}: put short bullets under this lead sentence"))
    return violations


def check_tier(numbered, sections):
    """A compact entry that carries a break or ten changes is in the wrong format."""
    violations = [
        ("tier", f"line {number}: a breaking change takes the expanded format")
        for number, line in numbered if BOX.match(line) and BOX.match(line).group(1).upper() in ("IMPORTANT", "WARNING")
    ]
    glance = next((lines for name, _, lines in sections if name.lower() == GLANCE_SECTION), [])
    changes = sum(1 for _, line in glance if BULLET.match(line))
    if changes > COMPACT_MAX_CHANGES:
        violations.append(("tier", f"{changes} changes take the expanded format, a compact entry holds {COMPACT_MAX_CHANGES} at most"))
    if any(name.lower() == GLANCE_SECTION for name, _, _ in sections) and not changes:
        violations.append(("tier", "a compact glance lists each change as a bullet"))
    return violations


def check_glance_table(sections):
    glance = next((lines for name, _, lines in sections if name.lower() == GLANCE_SECTION), None)
    if glance is None:
        return []
    rows = [(number, line) for number, line in glance if line.lstrip().startswith("|") and not TABLE_RULE.match(line)]
    if not rows or [cell.lower() for cell in table_cells(rows[0][1])] != GLANCE_HEADER:
        return [("glance-table", "open the glance with a table headed Change, What It Means and Section")]
    violations = [
        ("glance-table", f"line {number}: link the Change cell to its item, as in [the change](#c-item)")
        for number, line in rows[1:] if not re.match(r"^\|\s*\[.+\]\(#[^)]+\)\s*\|", line.strip())
    ]
    violations.extend(
        ("glance-table", f"line {number}: the glance is the table alone, move this line to its item")
        for number, line in glance if BULLET.match(line)
    )
    return violations


def check_anchors(numbered):
    violations, seen = [], set()
    for number, line in numbered:
        if not H4.match(line):
            continue
        match = ANCHOR.search(line)
        if not match:
            violations.append(("anchor", f"line {number}: end the H4 with <a id=\"c-item\"></a>"))
        elif match.group(1) in seen:
            violations.append(("anchor", f"line {number}: the anchor {match.group(1)} is used twice"))
        else:
            seen.add(match.group(1))
    for number, line in numbered:
        for target in ANCHOR_LINK.findall(CODE_SPAN.sub("", line)):
            if target not in seen:
                violations.append(("anchor", f"line {number}: the link #{target} names no item"))
    return violations


def check_items(sections):
    """Items are bullets, under one lead sentence in every item or in none."""
    violations, with_lead, without = [], [], []
    for name, start, lines in sections:
        if name.lower() in FIXED_SECTIONS or name.lower() == CHECKED_SECTION:
            continue
        item, opened, blocks = None, False, []
        for block in blocks_of(lines):
            if H4.match(block[0][1]):
                item = (block[0][0], [])
                blocks.append(item)
            elif item is None:
                opened = opened or is_paragraph(block)
            elif DETAILS_TAG.match(block[0][1]) or block[0][1].strip() == "&nbsp;":
                item = (0, [])
            else:
                item[1].append(block)
        if not opened:
            violations.append(("item", f"line {start}: open the section with one or two short paragraphs"))
        for number, body in blocks:
            paragraphs = [block for block in body if is_paragraph(block)]
            if not any(BULLET.match(block[0][1]) for block in body):
                violations.append(("item", f"line {number}: put the detail of this item in short bullets"))
            if len(paragraphs) > 1:
                violations.append(("item", f"line {number}: at most one lead sentence, the rest are bullets"))
            leads = bool(body) and is_paragraph(body[0])
            (with_lead if leads else without).append(number)
    if with_lead and without:
        few, what = (without, "no lead sentence") if len(without) <= len(with_lead) else (with_lead, "a lead sentence")
        violations.append((
            "item",
            f"line {few[0]}: {len(few)} of {len(with_lead) + len(without)} items have {what}. Write every item the same way",
        ))
    return violations


def check_breaking(numbered, opening):
    warnings = [number for number, line in numbered if BOX.match(line) and BOX.match(line).group(1).upper() == "WARNING"]
    boxes = [number for number, line in opening if BOX.match(line) and BOX.match(line).group(1).upper() == "IMPORTANT"]
    if not boxes:
        return [("breaking", f"line {warnings[0]}: list this break in an > [!IMPORTANT] box after the opening")] if warnings else []
    listed = [(number, line) for number, line in opening if NUMBERED_QUOTE.match(line)]
    violations = [
        ("breaking", f"line {number}: link this break to the item that explains it")
        for number, line in listed if not ANCHOR_LINK.search(line)
    ]
    counted = next((COUNT_LINE.match(line) for _, line in opening if COUNT_LINE.match(line)), None)
    word = counted.group(1).lower() if counted else ""
    count = int(word) if word.isdigit() else NUMBER_WORDS.get(word)
    if not listed:
        violations.append(("breaking", f"line {boxes[0]}: number each breaking change in the important box"))
    elif count is not None and count != len(listed):
        violations.append(("breaking", f"line {boxes[0]}: the box says {counted.group(1)} changes and lists {len(listed)}"))
    return violations


def check_layout(text, version=None):
    """Return the layout violations for one entry, each tagged with its rule."""
    offset, lines = split_body(text)
    numbered = list(outside_fences(lines, offset))
    opening, sections = split_sections(numbered)
    expanded = is_expanded(read_shape(lines, offset))
    violations = check_title(numbered, version) + check_frontmatter(text, offset)
    violations += check_sections(sections, expanded) + check_lines(numbered) + check_opening(opening, expanded)
    if not expanded:
        return violations + check_tier(numbered, sections)
    return violations + check_glance_table(sections) + check_anchors(numbered) + check_items(sections) + check_breaking(numbered, opening)


def check_all(text, name=""):
    """Return (violations, notes) of the shape and the layout rules for one entry."""
    violations, notes = check_entry(text)
    match = ENTRY_NAME.search(name)
    return violations + check_layout(text, match.group(1) if match else None), notes


# ---------------------------------------------------------------------------
# 5. CHANGED ENTRIES
# ---------------------------------------------------------------------------

def git(*args):
    # File monitoring is off so a commit hook never waits for its daemon.
    result = subprocess.run(["git", "-c", "core.fsmonitor=false", *args], capture_output=True, check=False)
    if result.returncode:
        raise OSError(result.stderr.decode("utf-8", "replace").strip() or f"git {args[0]} failed")
    return result.stdout.decode("utf-8", "replace")


def added_violations(new, old):
    """Keep the violations an edit adds. Line numbers and counts move, so both are left out of the comparison."""
    def key(violation):
        return violation[0], re.sub(r"\d+(?:\.\d+)?", "", violation[1])

    known, added = Counter(key(violation) for violation in old), []
    for violation in new:
        if known[key(violation)]:
            known[key(violation)] -= 1
        else:
            added.append(violation)
    return added


def changed_entries(base, target):
    """Yield (path, text, text_before_or_None) for each changelog entry a change touches."""
    span = ["--cached", base] if target == "" else [base, target]
    fields = git("diff", "--name-status", "-z", "--diff-filter=ACMR", "-M", *span).split("\0")
    index = 0
    while index < len(fields) and fields[index]:
        status = fields[index]
        renamed = status[0] in "RC"
        before, path = (fields[index + 1], fields[index + 2]) if renamed else (fields[index + 1], fields[index + 1])
        index += 3 if renamed else 2
        if not ENTRY_NAME.search(path) or path.startswith("specs/"):
            continue
        yield path, git("show", f"{target}:{path}"), None if status[0] == "A" else git("show", f"{base}:{before}")


def check_changed(base, target):
    """Yield (path, violations, notes) for each entry a change adds or edits."""
    for path, text, before in changed_entries(base, target):
        violations, notes = check_all(text, path)
        if before is not None:
            violations = added_violations(violations, check_all(before, path)[0])
        yield path, violations, notes


# ---------------------------------------------------------------------------
# 6. ENTRY POINT
# ---------------------------------------------------------------------------

USAGE = "Usage: check_changelog_shape.py <entry.md> [<entry.md> ...] | --staged | --since <git-ref>"


def read_entries(paths):
    for raw in paths:
        path = Path(raw)
        violations, notes = check_all(path.read_text(encoding="utf-8"), path.absolute().as_posix())
        yield raw, violations, notes


def main(argv):
    if argv == ["--staged"]:
        results = check_changed("HEAD", "")
    elif len(argv) == 2 and argv[0] == "--since":
        results = check_changed(argv[1], "HEAD")
    elif argv and not any(arg.startswith("--") for arg in argv):
        results = read_entries(argv)
    else:
        print(__doc__.strip().splitlines()[0], file=sys.stderr)
        print(USAGE, file=sys.stderr)
        return 2

    total = failed = 0
    try:
        for name, violations, notes in results:
            print(f"{'FAIL' if violations else 'PASS'} {name}")
            for rule, message in violations:
                print(f"  [{rule}] {message}")
            for note in notes:
                print(f"  note: {note}")
            total += 1
            failed += bool(violations)
    except OSError as error:
        print(f"ERROR {error.filename or 'git'}: {error.strerror or error}", file=sys.stderr)
        return 2

    print(f"SUMMARY files={total} pass={total - failed} fail={failed}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
