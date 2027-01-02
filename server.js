'use strict';

const { createApp } = require('./src/app.js');

const hostname = '127.0.0.1';
const port = 3000;

const server = createApp();

// Report why startup failed (for example, the port is already in use).
server.on('error', (error) => {
    console.error(`Server failed to start on ${hostname}:${port}: ${error.message}`);
    process.exitCode = 1;
});

server.listen(port, hostname, () => {
    console.log(`Server running at http://${hostname}:${port}/`);
});
