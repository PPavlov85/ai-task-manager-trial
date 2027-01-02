'use strict';

const { describe, test, before } = require('node:test');
const assert = require('node:assert/strict');

let parseOperands;
let INVALID_INPUT_MESSAGE;
let createApiClient;
let createCalculatorController;

before(async () => {
  ({ parseOperands, INVALID_INPUT_MESSAGE } = await import('../public/js/validation.mjs'));
  ({ createApiClient } = await import('../public/js/api-client.mjs'));
  ({ createCalculatorController } = await import('../public/js/controller.mjs'));
});

function fakeResponse(body, ok = true) {
  return { ok, status: ok ? 200 : 400, json: async () => body };
}

function malformedResponse(ok) {
  return {
    ok,
    status: ok ? 200 : 500,
    json: async () => {
      throw new SyntaxError('Unexpected token');
    },
  };
}

function fakeElement(value = '') {
  const attributes = new Map();
  const listeners = new Map();
  return {
    value,
    textContent: '',
    dataset: {},
    focusCount: 0,
    listeners,
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    setAttribute(name, attributeValue) {
      attributes.set(name, String(attributeValue));
    },
    getAttribute(name) {
      return attributes.has(name) ? attributes.get(name) : null;
    },
    removeAttribute(name) {
      attributes.delete(name);
    },
    focus() {
      this.focusCount += 1;
    },
  };
}

function fakeEvent() {
  return {
    prevented: false,
    preventDefault() {
      this.prevented = true;
    },
  };
}

function setup(calculate, first = '6', second = '7') {
  const elements = {
    form: fakeElement(),
    firstInput: fakeElement(first),
    secondInput: fakeElement(second),
    operationSelect: fakeElement('multiply'),
    result: fakeElement(),
  };
  const calls = [];
  const apiClient = {
    calculate(request) {
      calls.push(request);
      return calculate(request);
    },
  };
  const controller = createCalculatorController(elements, apiClient);
  return { ...elements, controller, calls };
}

describe('parseOperands', () => {
  test('accepts decimals, negatives and surrounding whitespace', () => {
    assert.deepEqual(parseOperands('1.5', '-2'), { valid: true, a: 1.5, b: -2 });
    assert.deepEqual(parseOperands(' -0.25 ', ' 10 '), { valid: true, a: -0.25, b: 10 });
    assert.deepEqual(parseOperands('0', '0'), { valid: true, a: 0, b: 0 });
  });

  test('rejects blanks, text and non-finite values in either field', () => {
    for (const invalid of ['', '   ', 'abc', '12px', 'Infinity', '-Infinity', 'NaN']) {
      assert.deepEqual(parseOperands(invalid, '1'), {
        valid: false,
        error: INVALID_INPUT_MESSAGE,
        invalidField: 'first',
      });
      assert.deepEqual(parseOperands('1', invalid), {
        valid: false,
        error: INVALID_INPUT_MESSAGE,
        invalidField: 'second',
      });
    }
  });

  test('reports the first field when both are invalid', () => {
    assert.equal(parseOperands('', 'abc').invalidField, 'first');
  });
});

describe('API client', () => {
  const request = { operation: 'add', a: 2, b: 3 };

  test('sends the expected request and returns the result', async () => {
    const calls = [];
    const client = createApiClient(async (url, options) => {
      calls.push({ url, options });
      return fakeResponse({ result: 5 });
    });

    assert.equal(await client.calculate(request), 5);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, '/api/calculate');
    assert.equal(calls[0].options.method, 'POST');
    assert.deepEqual(calls[0].options.headers, { 'Content-Type': 'application/json' });
    assert.deepEqual(JSON.parse(calls[0].options.body), request);
  });

  test('throws the backend error message', async () => {
    const client = createApiClient(async () => fakeResponse({ error: 'Division by zero.' }, false));
    await assert.rejects(client.calculate(request), { message: 'Division by zero.' });
  });

  test('uses a fallback when an error response has no readable message', async () => {
    for (const response of [fakeResponse({}, false), malformedResponse(false)]) {
      const client = createApiClient(async () => response);
      await assert.rejects(client.calculate(request), {
        message: 'Calculation failed. Please try again.',
      });
    }
  });

  test('reports a network rejection', async () => {
    const client = createApiClient(async () => {
      throw new TypeError('fetch failed');
    });
    await assert.rejects(client.calculate(request), {
      message: 'Unable to reach the server. Please try again.',
    });
  });

  test('rejects malformed JSON and missing or non-numeric results', async () => {
    const responses = [
      malformedResponse(true),
      fakeResponse({}),
      fakeResponse(null),
      fakeResponse({ result: '5' }),
    ];
    for (const response of responses) {
      const client = createApiClient(async () => response);
      await assert.rejects(client.calculate(request), { message: 'Unexpected server response.' });
    }
  });
});

describe('calculator controller', () => {
  test('start registers a submit handler that prevents the default action', async () => {
    const view = setup(async () => 42);
    view.controller.start();
    const listener = view.form.listeners.get('submit');
    assert.equal(typeof listener, 'function');

    const event = fakeEvent();
    listener(event);
    await new Promise((resolve) => setImmediate(resolve));

    assert.equal(event.prevented, true);
    assert.equal(view.calls.length, 1);
    assert.match(view.result.textContent, /\b42\b/);
  });

  test('sends each operation with numeric operands and shows the result', async () => {
    const view = setup(async () => 42);
    const operations = ['add', 'subtract', 'multiply', 'divide'];

    for (const operation of operations) {
      view.operationSelect.value = operation;
      await view.controller.submit(fakeEvent());
      assert.match(view.result.textContent, /\b42\b/);
    }

    assert.deepEqual(view.calls, operations.map((operation) => ({ operation, a: 6, b: 7 })));
  });

  test('shows validation errors, focuses the invalid field and skips the API', async () => {
    for (const field of ['firstInput', 'secondInput']) {
      const view = setup(async () => 42);
      view[field].value = 'abc';
      const event = fakeEvent();

      await view.controller.submit(event);

      assert.equal(event.prevented, true);
      assert.equal(view.calls.length, 0);
      assert.ok(view.result.textContent.includes(INVALID_INPUT_MESSAGE));
      assert.ok(view.result.dataset.state);
      assert.equal(view[field].focusCount, 1);
      assert.equal(view[field].getAttribute('aria-invalid'), 'true');

      view[field].value = '7';
      await view.controller.submit(fakeEvent());

      assert.equal(view[field].getAttribute('aria-invalid'), null);
      assert.match(view.result.textContent, /\b42\b/);
    }
  });

  test('displays a division-by-zero error and recovers on the next submission', async () => {
    const responses = [
      fakeResponse({ error: 'Division by zero.' }, false),
      fakeResponse({ result: 42 }),
    ];
    const client = createApiClient(async () => responses.shift());
    const view = setup((request) => client.calculate(request), '6', '0');
    view.operationSelect.value = 'divide';

    await view.controller.submit(fakeEvent());
    const errorState = view.result.dataset.state;
    assert.ok(errorState);
    assert.ok(view.result.textContent.includes('Division by zero.'));

    view.secondInput.value = '7';
    await view.controller.submit(fakeEvent());
    assert.notEqual(view.result.dataset.state, errorState);
    assert.match(view.result.textContent, /\b42\b/);
    assert.ok(!view.result.textContent.includes('Division by zero.'));
  });

  test('shows a loading state and blocks duplicate submissions while pending', async () => {
    let resolve;
    const deferred = new Promise((done) => {
      resolve = done;
    });
    const view = setup(() => deferred);

    const first = view.controller.submit(fakeEvent());
    const loadingState = view.result.dataset.state;
    const loadingText = view.result.textContent;
    assert.ok(loadingState);
    assert.ok(loadingText);

    const duplicate = fakeEvent();
    await view.controller.submit(duplicate);
    assert.equal(duplicate.prevented, true);
    assert.equal(view.calls.length, 1);
    assert.equal(view.result.dataset.state, loadingState);
    assert.equal(view.result.textContent, loadingText);

    resolve(42);
    await first;
    assert.notEqual(view.result.dataset.state, loadingState);
    assert.match(view.result.textContent, /\b42\b/);

    await view.controller.submit(fakeEvent());
    assert.equal(view.calls.length, 2);
  });
});
