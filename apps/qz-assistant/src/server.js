'use strict';

const { createApp } = require('./app');

const port = Number(process.env.PORT) || 3200;
createApp().listen(port, () => {
  process.stdout.write(`QualiZeal Assistant running at http://localhost:${port}\n`);
});
