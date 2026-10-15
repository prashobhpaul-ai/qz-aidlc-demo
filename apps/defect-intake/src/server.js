'use strict';

const path = require('node:path');
const { createApp } = require('./app');
const { createFileStore } = require('./defects/store');

const port = Number(process.env.PORT) || 3000;
const store = createFileStore(path.join(__dirname, '..', 'data', 'defects.json'));

createApp({ store }).listen(port, () => {
  process.stdout.write(`QualiZeal Defect Intake running at http://localhost:${port}\n`);
});
