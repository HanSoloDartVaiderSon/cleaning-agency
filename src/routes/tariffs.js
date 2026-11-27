const express = require('express');

function createTariffRouter(db) {
  const router = express.Router();

  // Список тарифов
  router.get('/', (req, res) => {
    const rows = db.prepare('SELECT * FROM tariffs ORDER BY name').all();
    res.json(rows);
  });

  // Один тариф
  router.get('/:id', (req, res) => {
    const row = db.prepare('SELECT * FROM tariffs WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Тариф не найден' });
    res.json(row);
  });

  // Создать тариф
  router.post('/', (req, res) => {
    const { name, price, hours = 2 } = req.body || {};
    if (!name || typeof name !== 'string' || name.trim() === '') {
      return res.status(400).json({ error: 'Название тарифа обязательно' });
    }
    if (!Number.isFinite(price) || price < 0) {
      return res.status(400).json({ error: 'Цена должна быть неотрицательным числом' });
    }
    if (!Number.isInteger(hours) || hours <= 0) {
      return res.status(400).json({ error: 'Число часов должно быть положительным целым' });
    }
    const info = db
      .prepare('INSERT INTO tariffs (name, price, hours) VALUES (?, ?, ?)')
      .run(name.trim(), price, hours);
    const row = db.prepare('SELECT * FROM tariffs WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json(row);
  });

  // Обновить тариф
  router.put('/:id', (req, res) => {
    const existing = db.prepare('SELECT * FROM tariffs WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Тариф не найден' });
    const { name = existing.name, price = existing.price, hours = existing.hours } = req.body || {};
    if (typeof name !== 'string' || name.trim() === '') {
      return res.status(400).json({ error: 'Название тарифа некорректно' });
    }
    if (price < 0) return res.status(400).json({ error: 'Цена некорректна' });
    if (hours <= 0) return res.status(400).json({ error: 'Число часов некорректно' });
    db.prepare('UPDATE tariffs SET name = ?, price = ?, hours = ? WHERE id = ?')
      .run(name.trim(), price, hours, req.params.id);
    res.json(db.prepare('SELECT * FROM tariffs WHERE id = ?').get(req.params.id));
  });

  // Удалить тариф
  router.delete('/:id', (req, res) => {
    const info = db.prepare('DELETE FROM tariffs WHERE id = ?').run(req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'Тариф не найден' });
    res.status(204).end();
  });

  return router;
}

module.exports = { createTariffRouter };