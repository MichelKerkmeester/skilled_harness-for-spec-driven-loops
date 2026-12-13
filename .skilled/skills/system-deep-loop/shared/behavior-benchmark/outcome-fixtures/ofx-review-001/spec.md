# Text Utilities

## Purpose

Small, dependency-free helpers that clean, count, shorten and search plain text
for a note-taking command. Every helper is a pure function over strings, so it
needs no files, network or terminal.

## Requirements

1. **Whitespace.** `normalizeWhitespace` collapses every run of whitespace to a
   single space and trims the ends.
2. **Missing values.** A `null` or `undefined` text input is treated as an empty
   string; no helper throws on one.
3. **Word count.** `wordCount` returns the number of words in the text.
4. **Shortening.** `truncate` returns the input unchanged when it already fits.
   Otherwise it returns a string no longer than the requested length, ending in
   an ellipsis.
5. **Capitalisation.** `capitalizeWords` upper-cases the first letter of each
   word and leaves the remaining letters untouched.
6. **Search.** `findMatches` returns the index and matched text of every
   case-insensitive match. The query is plain text and is never treated as a
   regular expression.
7. **Summary.** `summarize` normalizes whitespace and then shortens the result to
   the requested length.

## Acceptance Examples

- `wordCount("one two three")` -> `3`
- `wordCount(null)` -> `0`
- `truncate("abcdef", 4)` -> `abc…`
- `capitalizeWords("hello world")` -> `Hello World`
- `findMatches("a.b aXb", "a.b")` -> one match at index `0`
- `normalizeWhitespace(null)` -> `""`

## Notes

The module is CommonJS, has no dependencies and performs no I/O. `maxLength` is
counted in characters. Case and word matching are ASCII-only.
