const express = require('express');
const path = require('path');
const { openDb, migrate, seed } = require('./db');
const { createTariffRouter } = require('./routes/tariffs');
const { createOrderRouter } = require('./routes/orders');

function createApp(options = {}) {
  const db = options.db || openDb(options.dbPath);
  migrate(db);
  seed(db);

  const app = express();
  app.use(express.json());

  app.use('/api/tariffs', createTariffRouter(db));
  app.use('/api/orders', createOrderRouter(db));

  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: err.message || 'Внутренняя ошибка сервера' });
  });

  return app;
}

if (require.main === module) {
  const port = process.env.PORT || 3001;
  const app = createApp();
  app.listen(port, () => {
    console.log(`Клининговое агентство запущено: http://localhost:${port}`);
  });
}

module.exports = { createApp };