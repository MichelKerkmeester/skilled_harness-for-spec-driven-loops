'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const { double } = require('../src/double.cjs');

test('doubles a positive integer', () => {
  assert.equal(double(2), 4);
});

test('doubles a negative integer', () => {
  assert.equal(double(-3), -6);
});
