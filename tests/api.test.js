'use strict';

const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/app.js');

const INVALID_INPUT = 'Invalid input. Please enter a number.';

let server;
let baseUrl;

// Port 0 lets the OS pick a free port, so tests never collide with a running app.
before(async () => {
  server = createApp();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
    // fetch keeps connections alive; drop them so that close() can finish.
    server.closeAllConnections();
  });
});

/** Posts a raw string body, so that malformed JSON can be sent as well. */
function post(path, body) {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
}

function postJson(path, value) {
  return post(path, JSON.stringify(value));
}

async function assertJson(response, status, body) {
  assert.equal(response.status, status);
  assert.match(response.headers.get('content-type'), /^application\/json/);
  assert.deepEqual(await response.json(), body);
}

describe('POST /api/calculate', () => {
  const operations = [
    ['add', 6, 3, 9],
    ['subtract', 6, 3, 3],
    ['multiply', 6, 3, 18],
    ['divide', 6, 3, 2],
  ];

  for (const [operation, a, b, result] of operations) {
    test(`performs ${operation}`, async () => {
      const response = await postJson('/api/calculate', { operation, a, b });
      await assertJson(response, 200, { result });
    });
  }

  const invalidRequests = [
    ['division by zero', { operation: 'divide', a: 1, b: 0 }, 'Cannot divide by zero.'],
    ['an unknown operation', { operation: 'modulo', a: 1, b: 2 }, 'Invalid operation.'],
    ['a missing first operand', { operation: 'add', b: 2 }, INVALID_INPUT],
    ['a missing second operand', { operation: 'add', a: 1 }, INVALID_INPUT],
    ['a string first operand', { operation: 'add', a: '1', b: 2 }, INVALID_INPUT],
    ['a string second operand', { operation: 'add', a: 1, b: '2' }, INVALID_INPUT],
    ['a null body', null, INVALID_INPUT],
    ['an overflowing result', { operation: 'multiply', a: 1e308, b: 10 }, 'Result is out of range.'],
  ];

  for (const [name, input, error] of invalidRequests) {
    test(`rejects ${name}`, async () => {
      const response = await postJson('/api/calculate', input);
      await assertJson(response, 400, { error });
    });
  }

  test('rejects malformed JSON', async () => {
    const response = await post('/api/calculate', '{"operation":"add",');
    await assertJson(response, 400, { error: INVALID_INPUT });
  });

  test('rejects a body over 16 KiB', async () => {
    const response = await postJson('/api/calculate', {
      operation: 'add',
      a: 1,
      b: 2,
      padding: 'x'.repeat(17 * 1024),
    });
    assert.equal(response.status, 413);
    await response.arrayBuffer();
  });
});

describe('POST /api/sum', () => {
  test('returns the sum', async () => {
    const response = await postJson('/api/sum', { a: 2.5, b: 3 });
    await assertJson(response, 200, { sum: 5.5 });
  });

  test('rejects invalid input', async () => {
    const response = await postJson('/api/sum', { a: 'two', b: 3 });
    await assertJson(response, 400, { error: INVALID_INPUT });
  });
});

describe('page delivery and unknown routes', () => {
  test('GET / returns the HTML page', async () => {
    const response = await fetch(`${baseUrl}/`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /^text\/html/);
    assert.match(await response.text(), /<!DOCTYPE html>/i);
  });

  for (const path of ['/unknown', '/api/calculate', '/server.js']) {
    test(`GET ${path} returns 404`, async () => {
      const response = await fetch(`${baseUrl}${path}`);
      await assertJson(response, 404, { error: 'Not found' });
    });
  }

  test('POST to an unknown route returns 404', async () => {
    const response = await postJson('/api/unknown', { a: 1, b: 2 });
    await assertJson(response, 404, { error: 'Not found' });
  });
});
