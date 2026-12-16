#!/usr/bin/env python3
# ───────────────────────────────────────────────────────────────
# COMPONENT: COMMENT HYGIENE SCANNER
# ───────────────────────────────────────────────────────────────

"""Split one source line into comment text, carrying what spans lines.

Usage: imported by `checker.py`
Output: `comment_text()`, the comment text of one line, and the `ScanState` that carries a
block comment, a string, an interpolation, an arithmetic construct or a heredoc across lines
"""

from __future__ import annotations

# ───────────────────────────────────────────────────────────────
# 1. IMPORTS
# ───────────────────────────────────────────────────────────────

from typing import Any, Dict, List, Optional, Tuple

from .constructs import (
    CHAR_LITERAL,
    HEREDOC_OPENER,
    _arithmetic_scan,
    _hashed_regex_opener,
    _heredoc_closes,
    _raw_string_opener,
    _regex_opens,
    _skip_raw_literal,
    _skip_regex,
    _skip_string,
    _yaml_block_base,
)


# ───────────────────────────────────────────────────────────────
# 2. CONSTANTS
# ───────────────────────────────────────────────────────────────

# A string statement is comment text wherever it stands, because an expression statement's
# value is discarded and only a person reads it. Nothing but a prefix may open its logical
# line, and a prefix that holds f makes the string data, because Python evaluates an
# f-string as an expression.
DOCSTRING_PREFIXES = {"", "r", "u", "b", "rb", "br"}
# A single-line literal leaves this marker in the unfinished logical line, so the code
# beside it decides whether the line continues: a backslash after the marker still
# continues the line, and a line that ends with one ends. The literal's own text never
# decides either, because a string is never code.
LITERAL_MARKER = "0"
BLOCK_OPENER_AFTER = "([{,;=:)]}"
# A template literal's text ends at an interpolation, whose code is code, so the checker reads
# the ${ of one as a second way out of the text beside the closing backtick.
TEMPLATE_DELIMITER = "`"
INTERPOLATION_OPENER = "${"


# ───────────────────────────────────────────────────────────────
# 3. SCAN STATE
# ───────────────────────────────────────────────────────────────

class ScanState:
    """What one line leaves open for the next.

    contexts holds the constructs that run past the end of a line, the innermost last. A
    frame is ("block", depth) inside a block comment, ("string", closer, is_comment,
    templated, raw_hashes) inside a string that spans lines or a Swift single-line string
    whose interpolation spans lines, ("swift_interp", depth) inside a Swift string
    interpolation, whose paren depth counts from 1, ("swift_skip_block", depth) inside a
    block comment inside one, ("swift_regex", hashes) inside a Swift hashed regex literal,
    ("code", depth) inside a template literal's interpolation, whose brace depth counts
    from 1, or ("arith", depth) inside an arithmetic construct, whose paren depth does.
    scalar_base is the column a YAML block scalar's text must be deeper than, and heredocs
    holds the words of the bodies still open. The rest serve the families that read string
    statements: the open bracket depth, the code of the unfinished logical line, what that
    line holds so far, and the text of its literals, which stays here until the logical
    line ends.
    """

    def __init__(self) -> None:
        self.contexts = []
        self.scalar_base = None
        self.heredocs = []
        self.depth = 0
        self.statement = ""
        self.line_kind = "blank"
        self.string_text = []

    @property
    def open(self) -> Optional[Tuple[Any, ...]]:
        """The construct this line continues, or None at code scope."""
        return self.contexts[-1] if self.contexts else None

    def enter(self, context: Tuple[Any, ...]) -> None:
        """Open a construct that runs past the end of this line."""
        self.contexts.append(context)

    def leave(self) -> None:
        """Close the innermost open construct."""
        self.contexts.pop()

    def set_depth(self, depth: int) -> None:
        """Replace the depth of the innermost frame that counts one."""
        self.contexts[-1] = (self.contexts[-1][0], depth)


# ───────────────────────────────────────────────────────────────
# 4. LOGICAL LINE
# ───────────────────────────────────────────────────────────────

def _opens_bare_string(state: ScanState) -> bool:
    """Say whether the string opening now starts a bare string statement.

    A string statement opens a logical line at bracket depth 0 with nothing before it but a
    prefix, so an assignment, a return, a call and a dict entry all leave their string data.
    """
    return (state.depth == 0 and state.line_kind in ("blank", "prefix")
            and state.statement.strip().lower() in DOCSTRING_PREFIXES)


def _note_literal(state: ScanState, text: str) -> None:
    """Record one string literal that a bare string statement may gather.

    A literal joins the statement when nothing but literals or a prefix came before it on
    its logical line, and any other code makes it data.
    """
    if _opens_bare_string(state) or (state.line_kind == "strings" and state.depth == 0):
        state.string_text.append(text)
        state.line_kind = "strings"
        return
    state.line_kind = "code"


def _note_code(state: ScanState, char: str) -> None:
    """Take one code character into the logical line.

    Whitespace, a string prefix and the backslash that continues the line are all that
    may sit before a bare string statement, so any other character says the literals on
    this line are data.
    """
    if char.isspace() or char == "\\" or state.line_kind == "code":
        return
    state.line_kind = "prefix" if char in "rRuUbB" else "code"


def _end_logical_line(state: ScanState) -> List[str]:
    """Close the logical line unless a string, a bracket or a backslash continues it.

    A logical line that ends with nothing but string literals holds a bare string statement,
    so the text its literals gathered is comment text, returned here to be reported.
    """
    if state.open is not None or state.depth > 0 or state.statement.rstrip().endswith("\\"):
        state.statement += " "
        return []
    text = state.string_text if state.line_kind in ("prefix", "strings") else []
    state.statement = ""
    state.line_kind = "blank"
    state.string_text = []
    return text


# ───────────────────────────────────────────────────────────────
# 5. LINE SCANNING
# ───────────────────────────────────────────────────────────────

def _find_string_event(line: str, start: int, closer: str, escapes: bool,
                       raw_hashes: int, interpolates: bool) -> Tuple[str, int]:
    """Return the next closer or interpolation opener in a string that spans lines.

    A raw family matches only the quote followed by its own hash count. A family with
    escapes skips an escaped character before comparing the closer. An interpolation
    opener returns the index just past its ( so the caller can scan the body as code,
    and a closer returns its quote index. The result is ("none", -1) when neither
    appears on this line.
    """
    index = start
    if raw_hashes:
        hashes = "#" * raw_hashes
        opener = "\\" + hashes + "(" if interpolates else ""
        while index < len(line):
            if interpolates and line.startswith(opener, index):
                return "interp", index + len(opener)
            if line.startswith(closer, index):
                after = index + len(closer)
                if line.startswith(hashes, after):
                    end = after + raw_hashes
                    if end >= len(line) or line[end] != "#":
                        return "close", index
            index += 1
        return "none", -1
    while index < len(line):
        if escapes and line[index] == "\\":
            if interpolates and line[index + 1:index + 2] == "(":
                return "interp", index + 2
            index += 2
            continue
        if interpolates and not escapes and line.startswith("\\(", index):
            return "interp", index + 2
        if line.startswith(closer, index):
            return "close", index
        index += 1
    return "none", -1


def _find_closer(line: str, start: int, closer: str, escapes: bool,
                  opener: Optional[str] = None, raw_hashes: int = 0) -> int:
    """Return the index where the string's text ends, or -1 when it runs past this line.

    A backslash before a candidate escapes it only in the families whose language reads
    escapes in a string that spans lines, so a Go raw string ends at its first backtick. A
    raw family closes only at the quote followed by its own hash count. An opener ends the
    text too, a template literal's interpolation, and the caller tells the two apart by
    reading the token at the index returned. Whichever comes first ends the text, and
    reading on past an escaped candidate leaves it as text.
    """
    index = start
    while True:
        if raw_hashes:
            hashes = "#" * raw_hashes
            close = line.find(closer, index)
            while close >= 0:
                after = close + len(closer)
                if line.startswith(hashes, after):
                    end = after + raw_hashes
                    if end >= len(line) or line[end] != "#":
                        break
                close = line.find(closer, close + 1)
        else:
            close = line.find(closer, index)
        if opener:
            opened = line.find(opener, index)
            if 0 <= opened and (close < 0 or opened < close):
                close = opened
        if close < 0 or not escapes:
            return close
        backslashes = 0
        position = close - 1
        while position >= 0 and line[position] == "\\":
            backslashes += 1
            position -= 1
        if backslashes % 2 == 0:
            return close
        index = close + 1


def _line_comment_at(line: str, index: int, family: Dict[str, Any]) -> bool:
    for token in family["line"]:
        if line.startswith(token, index):
            if family["after_space"] and index > 0 and not line[index - 1].isspace():
                return False
            return True
    return False


def _skip_arithmetic(line: str, index: int, family: Dict[str, Any], state: ScanState) -> Optional[int]:
    """Return the index just past the arithmetic construct at index, or None.

    An expansion or a command from $(( or (( runs to the )) that closes it, and let takes
    arithmetic arguments up to the separator or the comment that ends the command. A <<
    inside either is a shift, so neither opens a heredoc. A construct that runs past the line
    end leaves its frame open, so the lines that follow are arithmetic until it closes.
    """
    if line.startswith("$((", index) or line.startswith("((", index):
        opened = index + (3 if line.startswith("$((", index) else 2)
        close, depth = _arithmetic_scan(line, opened, 0, family)
        if close < 0:
            state.enter(("arith", depth))
            return len(line)
        return close
    if not line.startswith("let", index):
        return None
    if index and not (line[index - 1].isspace() or line[index - 1] in ";|&({"):
        return None
    end = index + 3
    if end < len(line) and not (line[end].isspace() or line[end] in ";|&)"):
        return None
    while end < len(line):
        char = line[end]
        if char in "\"'":
            end = _skip_string(line, end, char, family)
            continue
        if char == "\\":
            end += 2
            continue
        if char in ";|&`":
            return end
        if char == "#" and (line[end - 1].isspace() or line[end - 1] in ";|&("):
            return end
        end += 1
    return end


def _block_comment_end(
    line: str, index: int, opener: str, closer: str, depth: int, nested: bool
) -> Tuple[int, int]:
    """Return the index past the closer that ends the comment and the depth left open.

    The depth counts openers still unmatched, so a nested family keeps the text after an
    inner closer inside the outer comment. A scan that reaches the line end returns the
    line length and the depth still open, which the next line carries.
    """
    while index < len(line):
        close = line.find(closer, index)
        if nested:
            opened = line.find(opener, index)
            if 0 <= opened and (close < 0 or opened < close):
                depth += 1
                index = opened + len(opener)
                continue
        if close < 0:
            return len(line), depth
        depth -= 1
        index = close + len(closer)
        if depth == 0:
            return index, 0
    return index, depth


def _scan_line(line: str, family: Dict[str, Any], state: ScanState) -> List[str]:
    """Split one line into comment segments, updating state in place.

    Text counts as comment text only inside a string that opens a bare string statement, so
    the body of any other string that spans lines is skipped. A template literal's
    interpolation holds code, which is read as code is, so a comment in one is comment text.
    """
    segments = []
    index = 0
    block = family["block"]
    tracks_statements = family["docstrings"]
    while index < len(line):
        context = state.open
        # A block comment and a string that spans lines take the text up to where each ends,
        # while an interpolation holds code, which the tail of this loop reads as code.
        if context is not None and context[0] not in ("code", "swift_interp"):
            if context[0] == "swift_regex":
                # A hashed regex literal is text until its own closer, so comment-like
                # content inside it never reaches the rule patterns.
                closer = "/" + "#" * context[1]
                close = line.find(closer, index)
                if close < 0:
                    return segments
                state.leave()
                index = close + len(closer)
                continue
            if context[0] == "arith":
                # Arithmetic that ran past the line end is still arithmetic, so a shift here
                # opens no heredoc and the scan resumes after the )) that closes it.
                close, depth = _arithmetic_scan(line, index, context[1], family)
                if close < 0:
                    state.set_depth(depth)
                    return segments
                state.leave()
                index = close
                continue
            if context[0] in ("block", "swift_skip_block"):
                depth = context[1] if len(context) > 1 else 1
                end, remaining = _block_comment_end(
                    line, index, block[0], block[1], depth,
                    family.get("nested_block_comments", False))
                segments.append(line[index:end])
                if remaining:
                    state.set_depth(remaining)
                    return segments
                index = end
                state.leave()
                continue
            _, closer, is_comment, templated, raw_hashes = context
            escapes = family["multiline_escapes"] and not raw_hashes
            if family.get("string_interpolation", False) and not templated:
                event, close = _find_string_event(
                    line, index, closer, escapes, raw_hashes, True)
                if event == "interp":
                    state.enter(("swift_interp", 1))
                    index = close
                    continue
                if event == "none":
                    if is_comment:
                        segments.append(line[index:])
                    return segments
            else:
                close = _find_closer(line, index, closer, escapes,
                                     INTERPOLATION_OPENER if templated else None, raw_hashes)
                if close < 0:
                    if is_comment:
                        segments.append(line[index:])
                    return segments
            if is_comment:
                segments.append(line[index:close])
            if templated and line.startswith(INTERPOLATION_OPENER, close):
                # The interpolation's code runs at brace depth 1 until the brace that closes
                # it, and a template literal nested in that code opens and closes inside it.
                state.enter(("code", 1))
                index = close + len(INTERPOLATION_OPENER)
                continue
            index = close + len(closer) + raw_hashes
            state.leave()
            continue

        char = line[index]
        # Swift extended regex literals share the hash prefix of raw strings. Only the
        # hashed form is self-delimiting here, because a bare slash after an expression
        # is a division and one line cannot safely tell the two apart.
        if family.get("raw_strings", False) and char == "#":
            regex_hashes = _hashed_regex_opener(line, index)
            if regex_hashes:
                state.enter(("swift_regex", regex_hashes))
                index += regex_hashes + 1
                continue
        # A raw string opener carries its hashes before the quote, so it is read before the
        # plain quote tokens. Only a matching hash run after the quote closes it. A family
        # whose interpolation is code keeps the literal in a frame until its interpolation
        # closes, so a nested literal can span lines.
        raw = _raw_string_opener(line, index) if family.get("raw_strings", False) else None
        if raw is not None:
            hashes, delimiter = raw
            if delimiter == '"""' or family.get("string_interpolation", False):
                state.enter(("string", delimiter, False, False, hashes))
                index += hashes + len(delimiter)
            else:
                index = _skip_raw_literal(line, index, hashes, delimiter, family)
            continue
        # A triple quote or a backtick opens a string that spans lines, and its body holds data
        # unless it opens a bare string statement.
        token = next((t for t in family["multiline"] if line.startswith(t, index)), None)
        if token:
            is_comment = tracks_statements and _opens_bare_string(state)
            if tracks_statements:
                state.line_kind = "strings" if is_comment else "code"
            templated = family["template_interpolation"] and token == TEMPLATE_DELIMITER
            state.enter(("string", token, is_comment, templated, 0))
            index += len(token)
            continue
        if family["char_literals"] and char == "'":
            literal = CHAR_LITERAL.match(line, index)
            index = literal.end() if literal else index + 1
            continue
        if char in family["quotes"]:
            if family.get("string_interpolation", False):
                # The interpolation body is code, so the literal stays open in a frame
                # and its interpolation can carry a nested literal across lines.
                state.enter(("string", char, False, False, 0))
                index += 1
                continue
            end = _skip_string(line, index, char, family)
            if tracks_statements:
                text = line[index + 1:end]
                _note_literal(state, text[:-1] if text.endswith(char) else text)
                state.statement += LITERAL_MARKER
            index = end
            continue
        # A shell arithmetic construct reads << as a shift, so no heredoc opens in one, and
        # the arguments of let are arithmetic too. The scan resumes after the construct, or
        # after the separator that ends the let, so a comment after one is still checked.
        if family["heredocs"]:
            arithmetic = _skip_arithmetic(line, index, family, state)
            if arithmetic is not None:
                index = arithmetic
                continue
        # A heredoc body holds text, and its opener queues the word on this line, so a
        # comment after the opener is still checked. A here-string opens nothing.
        if family["heredocs"] and line.startswith("<<", index):
            if (index == 0 or line[index - 1] != "<") and not line.startswith("<<<", index):
                opener = HEREDOC_OPENER.match(line, index)
                if opener:
                    word = opener.group("single") or opener.group("double") or opener.group("bare")
                    state.heredocs.append((word, opener.group("dash") == "-"))
                    index = opener.end()
                    continue
        # An opener counts only at the start of a line, after whitespace or after
        # punctuation that can end code, so a glob such as src/** in prose or an
        # escaped slash in a regex literal never opens a block comment. Swift code
        # reads a block comment after any token, because its regex forms are skipped
        # before this point.
        if block and line.startswith(block[0], index) and (
                index == 0 or line[index - 1].isspace() or line[index - 1] in BLOCK_OPENER_AFTER
                or family.get("string_interpolation", False)):
            end, remaining = _block_comment_end(
                line, index + len(block[0]), block[0], block[1], 1,
                family.get("nested_block_comments", False))
            segments.append(line[index:end])
            if remaining:
                frame = "swift_skip_block" if context is not None and context[0] == "swift_interp" else "block"
                state.enter((frame, remaining))
                return segments
            index = end
            continue
        if _line_comment_at(line, index, family):
            segments.append(line[index:])
            return segments
        # A slash that opens a regex literal is skipped as one, so the quotes and the
        # backticks inside it open nothing. A division stays code, and so does a slash whose
        # literal would reach the line end.
        if family["regex_literals"] and char == "/" and _regex_opens(line, index, block):
            end = _skip_regex(line, index)
            if end > 0:
                if tracks_statements:
                    state.statement += line[index:end]
                    _note_code(state, char)
                index = end
                continue
        # An interpolation's code ends at the brace that closes it, and a pair inside that
        # code nests, so the frame carries the depth from one line to the next. A Swift
        # string interpolation closes at the paren that balances its opener instead.
        if context is not None:
            if context[0] == "swift_interp":
                if char == "(":
                    state.set_depth(context[1] + 1)
                elif char == ")":
                    depth = context[1] - 1
                    if depth == 0:
                        state.leave()
                    else:
                        state.set_depth(depth)
                index += 1
                continue
            if char in "{}":
                depth = context[1] + (1 if char == "{" else -1)
                if depth:
                    state.set_depth(depth)
                else:
                    state.leave()
            index += 1
            continue
        if tracks_statements:
            if char in "([{":
                state.depth += 1
            elif char in ")]}":
                state.depth = max(0, state.depth - 1)
            state.statement += char
            _note_code(state, char)
        index += 1
    return segments


# ───────────────────────────────────────────────────────────────
# 6. COMMENT TEXT
# ───────────────────────────────────────────────────────────────

def comment_text(raw_line: str, family: Dict[str, Any], state: ScanState) -> str:
    """Return the comment text of one line, updating state in place.

    Args:
        raw_line: One source line from the file being scanned.
        family: The comment and string rules for the line's language.
        state: Scanner state carried between lines.

    Returns:
        The comment segments joined by spaces, or an empty string.

    A line inside a heredoc body is text, so it holds no comment, and the first body that
    is still open decides whether this line closes it. After a YAML block scalar opens,
    each following line that is blank or indented deeper than state.scalar_base is text,
    and the first other line ends it.
    """
    line = raw_line.rstrip("\n")
    if state.heredocs:
        word, strip_tabs = state.heredocs[0]
        if _heredoc_closes(line, word, strip_tabs):
            state.heredocs.pop(0)
        return ""
    if state.scalar_base is not None:
        if not line.strip() or len(line) - len(line.lstrip(" ")) > state.scalar_base:
            return ""
        state.scalar_base = None
    stripped = raw_line.strip()
    was_open = state.open is not None
    segments = _scan_line(line, family, state)
    if family["docstrings"]:
        segments += _end_logical_line(state)
    if family["block_scalars"] and state.open is None:
        state.scalar_base = _yaml_block_base(line.rstrip())
    # A star at the start of a line outside any tracked comment is read as the body of
    # a block comment, as the original JavaScript checker did.
    if family["leading_star"] and not was_open and stripped.startswith("*"):
        return stripped
    return " ".join(segment.strip() for segment in segments if segment.strip())
