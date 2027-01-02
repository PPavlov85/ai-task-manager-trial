'use strict';

/** Domain error raised by the calculator, identified by a stable `code`. */
class CalculationError extends Error {
  /**
   * @param {string} code Machine-readable error code.
   * @param {string} message Human-readable description.
   */
  constructor(code, message) {
    super(message);
    this.name = 'CalculationError';
    this.code = code;
  }
}

// A Map has no inherited keys, so names such as "toString" are not operations.
const operations = new Map([
  ['add', (a, b) => a + b],
  ['subtract', (a, b) => a - b],
  ['multiply', (a, b) => a * b],
  ['divide', (a, b) => a / b],
]);

/**
 * Applies an arithmetic operation to two finite numbers, without rounding.
 *
 * @param {string} operation One of "add", "subtract", "multiply" or "divide".
 * @param {number} a Left operand.
 * @param {number} b Right operand.
 * @returns {number} The finite result.
 * @throws {CalculationError} If the operation or an operand is invalid, the
 *   divisor is zero, or the result is not finite.
 */
function calculate(operation, a, b) {
  const apply = operations.get(operation);
  if (apply === undefined) {
    throw new CalculationError('INVALID_OPERATION', 'Invalid operation.');
  }

  // Number.isFinite does not coerce, so numeric strings are rejected.
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    throw new CalculationError('INVALID_INPUT', 'Invalid input. Please enter a number.');
  }

  // The strict comparison also matches -0.
  if (operation === 'divide' && b === 0) {
    throw new CalculationError('DIVISION_BY_ZERO', 'Cannot divide by zero.');
  }

  const result = apply(a, b);
  if (!Number.isFinite(result)) {
    throw new CalculationError('RESULT_OUT_OF_RANGE', 'Result is out of range.');
  }

  return result;
}

module.exports = { calculate, CalculationError };
