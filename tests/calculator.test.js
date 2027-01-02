'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { calculate, CalculationError } = require('../src/calculator.js');

// assert.strict.equal uses Object.is, so an expected -0 is written as -0.
const exactCases = [
  ['add', 2, 3, 5],
  ['add', -2, -3, -5],
  ['add', -2, 3, 1],
  ['add', 2.5, 3, 5.5],
  ['add', 0, 7, 7],
  ['add', 7, 0, 7],
  ['add', 0, 0, 0],
  ['subtract', 10, 4, 6],
  ['subtract', -10, -4, -6],
  ['subtract', 4, 10, -6],
  ['subtract', 5.5, 2.25, 3.25],
  ['subtract', 0, 7, -7],
  ['subtract', 7, 0, 7],
  ['subtract', 0, 0, 0],
  ['multiply', 6, 7, 42],
  ['multiply', -6, 7, -42],
  ['multiply', -6, -7, 42],
  ['multiply', 2.5, 4, 10],
  ['multiply', -1.5, 2.5, -3.75],
  ['multiply', 0, 5, 0],
  ['multiply', 5, 0, 0],
  ['multiply', 0, -5, -0],
  ['divide', 8, 2, 4],
  ['divide', -9, 3, -3],
  ['divide', 9, -3, -3],
  ['divide', -9, -3, 3],
  ['divide', 5.5, 2, 2.75],
  ['divide', 0, 5, 0],
  ['divide', 0, -5, -0],
];

for (const [operation, a, b, expected] of exactCases) {
  test(`${operation}(${a}, ${b}) returns ${Object.is(expected, -0) ? '-0' : expected}`, () => {
    assert.equal(calculate(operation, a, b), expected);
  });
}

const inexactCases = [
  ['add', 0.1, 0.2, 0.3],
  ['subtract', 0.3, 0.1, 0.2],
  ['multiply', 0.1, 3, 0.3],
  ['divide', 0.3, 0.1, 3],
];

for (const [operation, a, b, expected] of inexactCases) {
  test(`${operation}(${a}, ${b}) is close to ${expected}`, () => {
    const result = calculate(operation, a, b);
    assert.ok(Math.abs(result - expected) < 1e-12, `unexpected result: ${result}`);
  });
}

function assertCalculationError(args, code, message) {
  assert.throws(
    () => calculate(...args),
    (error) => {
      assert.ok(error instanceof CalculationError);
      assert.equal(error.code, code);
      assert.equal(error.message, message);
      return true;
    },
  );
}

const errorGroups = [
  {
    code: 'DIVISION_BY_ZERO',
    message: 'Cannot divide by zero.',
    cases: [
      ['1 / 0', ['divide', 1, 0]],
      ['1 / -0', ['divide', 1, -0]],
      ['0 / 0', ['divide', 0, 0]],
    ],
  },
  {
    code: 'INVALID_OPERATION',
    message: 'Invalid operation.',
    cases: [
      ['unknown operation', ['modulo', 1, 2]],
      ['"toString" as operation', ['toString', 1, 2]],
    ],
  },
  {
    code: 'INVALID_INPUT',
    message: 'Invalid input. Please enter a number.',
    cases: [
      ['string left operand', ['add', '1', 2]],
      ['string right operand', ['add', 1, '2']],
      ['null left operand', ['add', null, 2]],
      ['null right operand', ['add', 1, null]],
      ['undefined left operand', ['add', undefined, 2]],
      ['undefined right operand', ['add', 1, undefined]],
      ['NaN left operand', ['add', NaN, 2]],
      ['NaN right operand', ['add', 1, NaN]],
      ['Infinity left operand', ['add', Infinity, 2]],
      ['Infinity right operand', ['add', 1, Infinity]],
      ['-Infinity operand', ['add', -Infinity, 2]],
    ],
  },
  {
    code: 'RESULT_OUT_OF_RANGE',
    message: 'Result is out of range.',
    cases: [
      ['positive multiplication overflow', ['multiply', Number.MAX_VALUE, 2]],
      ['negative multiplication overflow', ['multiply', -Number.MAX_VALUE, 2]],
      ['addition overflow', ['add', Number.MAX_VALUE, Number.MAX_VALUE]],
      ['subtraction overflow', ['subtract', -Number.MAX_VALUE, Number.MAX_VALUE]],
      ['division overflow', ['divide', Number.MAX_VALUE, 0.5]],
    ],
  },
];

for (const { code, message, cases } of errorGroups) {
  for (const [label, args] of cases) {
    test(`${label} throws ${code}`, () => {
      assertCalculationError(args, code, message);
    });
  }
}
