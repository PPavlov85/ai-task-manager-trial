'use strict';

const { calculate, CalculationError } = require('./calculator.js');

const MAX_BODY_BYTES = 16 * 1024;
const INVALID_INPUT_MESSAGE = 'Invalid input. Please enter a number.';

// Each route turns a parsed JSON object into the body of a successful response.
// A Map has no inherited keys, so only these exact paths are owned.
const routes = new Map([
  ['/api/calculate', ({ operation, a, b }) => ({ result: calculate(operation, a, b) })],
  ['/api/sum', ({ a, b }) => ({ sum: calculate('add', a, b) })],
]);

/**
 * Computes the response for a complete request body, without touching HTTP objects.
 *
 * @param {(input: object) => object} route Route computation.
 * @param {string} text Decoded request body.
 * @returns {{status: number, body: object}} Response status and JSON body.
 */
function evaluate(route, text) {
  const invalidInput = { status: 400, body: { error: INVALID_INPUT_MESSAGE } };
  let input;
  try {
    input = JSON.parse(text);
  } catch {
    return invalidInput;
  }

  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return invalidInput;
  }

  try {
    return { status: 200, body: route(input) };
  } catch (error) {
    if (error instanceof CalculationError) {
      return { status: 400, body: { error: error.message } };
    }
    // Internal details are deliberately not exposed to the client.
    return { status: 500, body: { error: 'Internal server error.' } };
  }
}

/** Sends a JSON response, unless one was already sent or the connection is gone. */
function sendJson(res, status, body) {
  if (res.headersSent || res.writableEnded || res.destroyed) {
    return;
  }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

/**
 * Handles the calculation API requests.
 *
 * @param {import('node:http').IncomingMessage} req Incoming request.
 * @param {import('node:http').ServerResponse} res Server response.
 * @returns {boolean} True if this handler owns the request, otherwise false.
 */
function handleApiRequest(req, res) {
  const path = req.url.split('?', 1)[0];
  const route = routes.get(path);
  if (req.method !== 'POST' || route === undefined) {
    return false;
  }

  let chunks = [];
  let size = 0;
  let tooLarge = false;

  // The listener stays attached after the limit is exceeded, so the rest of the
  // body is read and discarded rather than buffered.
  req.on('data', (chunk) => {
    if (tooLarge) {
      return;
    }
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      tooLarge = true;
      chunks = [];
      sendJson(res, 413, { error: 'Request body is too large.' });
      return;
    }
    chunks.push(chunk);
  });

  req.on('end', () => {
    if (tooLarge) {
      return;
    }
    // Decoding once keeps multi-byte characters split across chunks intact.
    const { status, body } = evaluate(route, Buffer.concat(chunks).toString('utf8'));
    sendJson(res, status, body);
  });

  req.on('error', () => {
    chunks = [];
    sendJson(res, 400, { error: INVALID_INPUT_MESSAGE });
  });

  return true;
}

module.exports = { handleApiRequest };
