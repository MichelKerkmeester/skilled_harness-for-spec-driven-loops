'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const { parseDuration } = require('../src/parse-duration.cjs');

test('reads milliseconds', () => {
  assert.equal(parseDuration('500ms'), 500);
});

test('reads seconds', () => {
  assert.equal(parseDuration('2s'), 2000);
});

test('reads minutes', () => {
  assert.equal(parseDuration('1m'), 60000);
});

test('reads hours', () => {
  assert.equal(parseDuration('1h'), 3600000);
});
