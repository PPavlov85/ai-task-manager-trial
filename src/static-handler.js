'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

const HTML = 'text/html; charset=utf-8';
const CSS = 'text/css; charset=utf-8';
const JAVASCRIPT = 'text/javascript; charset=utf-8';

// Explicit allowlist: file paths are fixed here and never built from user input.
const ROUTES = new Map(
  [
    ['/', 'index.html', HTML],
    ['/public/styles.css', 'public/styles.css', CSS],
    ['/public/js/validation.mjs', 'public/js/validation.mjs', JAVASCRIPT],
    ['/public/js/api-client.mjs', 'public/js/api-client.mjs', JAVASCRIPT],
    ['/public/js/controller.mjs', 'public/js/controller.mjs', JAVASCRIPT],
    ['/public/js/main.mjs', 'public/js/main.mjs', JAVASCRIPT],
  ].map(([url, file, contentType]) => [url, { filePath: path.join(ROOT, file), contentType }])
);

function send(res, status, contentType, body) {
  res.writeHead(status, {
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function sendError(res, status, message) {
  send(res, status, 'application/json; charset=utf-8', JSON.stringify({ error: message }));
}

function handleStaticRequest(req, res) {
  if (req.method !== 'GET') {
    return false;
  }

  const route = ROUTES.get(req.url.split('?')[0]);
  if (!route) {
    return false;
  }

  // Read on each request so that missing files do not break startup.
  fs.readFile(route.filePath, (error, content) => {
    if (!error) {
      send(res, 200, route.contentType, content);
    } else if (error.code === 'ENOENT') {
      sendError(res, 404, 'Not found');
    } else {
      sendError(res, 500, 'Could not read file.');
    }
  });

  return true;
}

module.exports = { handleStaticRequest };
