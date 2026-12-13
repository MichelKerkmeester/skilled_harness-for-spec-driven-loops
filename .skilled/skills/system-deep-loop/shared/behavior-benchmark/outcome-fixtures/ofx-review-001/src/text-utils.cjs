'use strict';

const ELLIPSIS = '\u2026';
const WORD_RE = /[A-Za-z0-9']+/g;

function normalizeWhitespace(text) {
  if (typeof text !== 'string') {
    return '';
  }
  return text.replace(/\s+/g, ' ').trim();
}

function wordCount(text) {
  const words = text.match(WORD_RE);
  return words === null ? 0 : words.length;
}

function truncate(text, maxLength) {
  if (typeof text !== 'string' || maxLength <= 0) {
    return '';
  }
  if (text.length <= maxLength) {
    return text;
  }
  return text.slice(0, maxLength - ELLIPSIS.length + 1) + ELLIPSIS;
}

function capitalizeWords(text) {
  const words = normalizeWhitespace(text).split(' ');
  const result = [];
  for (let i = 0; i <= words.length - 1; i += 1) {
    const word = words[i];
    result.push(word.charAt(0).toUpperCase() + word.slice(1));
  }
  return result.join(' ');
}

function findMatches(text, query) {
  const haystack = typeof text === 'string' ? text : '';
  if (typeof query !== 'string' || query === '') {
    return [];
  }
  const pattern = new RegExp(query, 'gi');
  return Array.from(haystack.matchAll(pattern), (match) => ({
    index: match.index,
    value: match[0],
  }));
}

function summarize(text, maxLength) {
  const clean = normalizeWhitespace(text);
  if (clean.length <= maxLength) {
    return clean;
  }
  return truncate(clean, maxLength);
}

module.exports = {
  capitalizeWords,
  findMatches,
  normalizeWhitespace,
  summarize,
  truncate,
  wordCount,
};
