export const INVALID_INPUT_MESSAGE = 'Invalid input. Please enter a number.';

/**
 * Converts one input string to a finite number.
 * @param {string} value
 * @returns {number|null} The number, or null if the input is empty or not finite.
 */
function parseOperand(value) {
  const trimmed = value.trim();
  // Number('') is 0, so empty input must be rejected explicitly.
  if (trimmed === '') return null;
  const number = Number(trimmed);
  return Number.isFinite(number) ? number : null;
}

/**
 * Validates and converts both operands. Arithmetic rules are left to the backend.
 * @param {string} firstValue
 * @param {string} secondValue
 * @returns {{valid: true, a: number, b: number} |
 *   {valid: false, error: string, invalidField: 'first'|'second'}}
 */
export function parseOperands(firstValue, secondValue) {
  const a = parseOperand(firstValue);
  if (a === null) {
    return { valid: false, error: INVALID_INPUT_MESSAGE, invalidField: 'first' };
  }

  const b = parseOperand(secondValue);
  if (b === null) {
    return { valid: false, error: INVALID_INPUT_MESSAGE, invalidField: 'second' };
  }

  return { valid: true, a, b };
}
