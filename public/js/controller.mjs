import { parseOperands } from './validation.mjs';

/**
 * Contract of parseOperands(firstValue, secondValue) from ./validation.mjs.
 * Both arguments are the raw input strings. It is synchronous and returns one of:
 *
 * - { valid: true, a: number, b: number }
 *   Both values are finite numbers converted from the trimmed strings.
 * - { valid: false, error: string, invalidField: 'first' }
 *   The first value is empty or not a finite number. This is also returned
 *   when both values are invalid, because the first is checked first.
 * - { valid: false, error: string, invalidField: 'second' }
 *   Only the second value is empty or not a finite number.
 *
 * `error` is the message to display. Arithmetic rules are left to the backend.
 *
 * @typedef {{valid: true, a: number, b: number} |
 *   {valid: false, error: string, invalidField: 'first'|'second'}} ParsedOperands
 */

/**
 * Connects the calculator form to validation, the API client and the result area.
 * The submit button is never disabled, so keyboard focus is retained; duplicate
 * submissions are ignored with a pending flag instead.
 * @param {{form: HTMLFormElement, firstInput: HTMLInputElement,
 *   secondInput: HTMLInputElement, operationSelect: HTMLSelectElement,
 *   result: HTMLElement}} elements
 * @param {{calculate: function({operation: string, a: number, b: number}): Promise<number>}} apiClient
 * @returns {{start: function(): void, submit: function(Event): Promise<void>}}
 */
export function createCalculatorController(
  { form, firstInput, secondInput, operationSelect, result },
  apiClient,
) {
  const inputsByField = { first: firstInput, second: secondInput };
  let pending = false;

  function showResult(state, text) {
    result.dataset.state = state;
    result.textContent = text;
  }

  async function submit(event) {
    event.preventDefault();
    if (pending) return;

    firstInput.removeAttribute('aria-invalid');
    secondInput.removeAttribute('aria-invalid');

    /** @type {ParsedOperands} */
    const operands = parseOperands(firstInput.value, secondInput.value);
    if (!operands.valid) {
      const input = inputsByField[operands.invalidField];
      showResult('error', operands.error);
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }

    pending = true;
    showResult('loading', 'Calculating...');
    form.setAttribute('aria-busy', 'true');

    try {
      const value = await apiClient.calculate({
        operation: operationSelect.value,
        a: operands.a,
        b: operands.b,
      });
      showResult('success', 'Result: ' + value);
    } catch (error) {
      showResult('error', 'Error: ' + error.message);
    } finally {
      pending = false;
      form.setAttribute('aria-busy', 'false');
    }
  }

  function start() {
    form.addEventListener('submit', submit);
  }

  return { start, submit };
}
