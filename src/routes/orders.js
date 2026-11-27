const express = require('express');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = ['new', 'in_progress', 'done', 'cancelled'];

function createOrderRouter(db) {
  const router = express.Router();

  // Список заказов (опционально по дате выполнения)
  router.get('/', (req, res) => {
    const { date } = req.query;
    let rows;
    if (date && DATE_RE.test(date)) {
      rows = db.prepare(
        `SELECT o.id, o.client_name, o.address, o.client_phone, o.due_date, o.status, o.created_at,
                t.name AS tariff_name, t.price, t.hours
         FROM orders o JOIN tariffs t ON t.id = o.tariff_id
         WHERE o.due_date = ? ORDER BY o.due_date`
      ).all(date);
    } else {
      rows = db.prepare(
        `SELECT o.id, o.client_name, o.address, o.client_phone, o.due_date, o.status, o.created_at,
                t.name AS tariff_name, t.price, t.hours
         FROM orders o JOIN tariffs t ON t.id = o.tariff_id
         ORDER BY o.due_date`
      ).all();
    }
    res.json(rows);
  });

  // Создать заказ
  router.post('/', (req, res) => {
    const { client_name, address, client_phone, tariff_id, due_date } = req.body || {};

    if (!client_name || typeof client_name !== 'string' || client_name.trim() === '') {
      return res.status(400).json({ error: 'Имя клиента обязательно' });
    }
    if (!address || typeof address !== 'string' || address.trim() === '') {
      return res.status(400).json({ error: 'Адрес обязателен' });
    }
    if (!Number.isInteger(tariff_id)) {
      return res.status(400).json({ error: 'tariff_id обязателен' });
    }
    if (typeof due_date !== 'string' || !DATE_RE.test(due_date)) {
      return res.status(400).json({ error: 'Формат даты: YYYY-MM-DD' });
    }

    const tariff = db.prepare('SELECT * FROM tariffs WHERE id = ?').get(tariff_id);
    if (!tariff) return res.status(404).json({ error: 'Тариф не найден' });

    const info = db
      .prepare(
        'INSERT INTO orders (client_name, address, client_phone, tariff_id, due_date) VALUES (?, ?, ?, ?, ?)'
      )
      .run(client_name.trim(), address.trim(), client_phone || null, tariff_id, due_date);

    const row = db.prepare(
      `SELECT o.id, o.client_name, o.address, o.client_phone, o.due_date, o.status, o.created_at,
              t.name AS tariff_name, t.price, t.hours
       FROM orders o JOIN tariffs t ON t.id = o.tariff_id
       WHERE o.id = ?`
    ).get(info.lastInsertRowid);

    res.status(201).json(row);
  });

  // Изменить статус заказа
  router.patch('/:id/status', (req, res) => {
    const { status } = req.body || {};
    const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Заказ не найден' });
    if (!STATUSES.includes(status)) {
      return res.status(400).json({ error: `Статус должен быть одним из: ${STATUSES.join(', ')}` });
    }
    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, req.params.id);
    res.json(db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id));
  });

  // Отменить заказ
  router.delete('/:id', (req, res) => {
    const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Заказ не найден' });
    const info = db
      .prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?")
      .run(req.params.id);
    res.json({ id: Number(req.params.id), status: 'cancelled' });
  });

  return router;
}

module.exports = { createOrderRouter };