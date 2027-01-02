'use strict';

const http = require('http');

const { handleApiRequest } = require('./api-handler.js');
const { handleStaticRequest } = require('./static-handler.js');

/** Sends the JSON response for a request that no handler owns. */
function sendNotFound(res) {
  res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: 'Not found' }));
}

/**
 * Creates the application server without starting it; the caller calls listen().
 *
 * @returns {import('node:http').Server} Server that delegates to the API and static handlers.
 */
function createApp() {
  return http.createServer((req, res) => {
    if (handleApiRequest(req, res) === true) {
      return;
    }
    if (handleStaticRequest(req, res) === true) {
      return;
    }
    sendNotFound(res);
  });
}

module.exports = { createApp };
