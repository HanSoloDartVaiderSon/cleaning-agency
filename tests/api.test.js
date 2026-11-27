const request = require('supertest');
const { createApp } = require('../src/server');

let app;

beforeEach(() => {
  app = createApp({ dbPath: ':memory:' });
});

describe('Тарифы (tariffs)', () => {
  test('возвращает список тарифов с посевом', async () => {
    const res = await request(app).get('/api/tariffs');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0]).toHaveProperty('name');
    expect(res.body[0]).toHaveProperty('price');
    expect(res.body[0]).toHaveProperty('hours');
  });

  test('создаёт тариф', async () => {
    const res = await request(app)
      .post('/api/tariffs')
      .send({ name: 'Чистка мебели', price: 5000, hours: 4 });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Чистка мебели');
    expect(res.body.price).toBe(5000);
  });

  test('отклоняет тариф без названия', async () => {
    const res = await request(app).post('/api/tariffs').send({ price: 100 });
    expect(res.status).toBe(400);
  });

  test('отклоняет отрицательную цену', async () => {
    const res = await request(app)
      .post('/api/tariffs')
      .send({ name: 'X', price: -5 });
    expect(res.status).toBe(400);
  });

  test('обновляет тариф', async () => {
    const created = await request(app)
      .post('/api/tariffs')
      .send({ name: 'Старт', price: 100, hours: 1 });
    const res = await request(app)
      .put(`/api/tariffs/${created.body.id}`)
      .send({ price: 250, hours: 2 });
    expect(res.status).toBe(200);
    expect(res.body.price).toBe(250);
    expect(res.body.hours).toBe(2);
  });

  test('удаляет тариф (204)', async () => {
    const created = await request(app)
      .post('/api/tariffs')
      .send({ name: 'Удалить', price: 50, hours: 1 });
    const res = await request(app).delete(`/api/tariffs/${created.body.id}`);
    expect(res.status).toBe(204);
  });
});

describe('Заказы (orders)', () => {
  test('создаёт заказ', async () => {
    const t = (await request(app).get('/api/tariffs')).body[0];
    const res = await request(app)
      .post('/api/orders')
      .send({ client_name: 'Ирина', address: 'ул. Ленина, 12', tariff_id: t.id, due_date: '2026-12-05' });
    expect(res.status).toBe(201);
    expect(res.body.client_name).toBe('Ирина');
    expect(res.body.address).toBe('ул. Ленина, 12');
    expect(res.body.tariff_name).toBe(t.name);
    expect(res.body.status).toBe('new');
  });

  test('отклоняет заказ без адреса', async () => {
    const t = (await request(app).get('/api/tariffs')).body[0];
    const res = await request(app)
      .post('/api/orders')
      .send({ client_name: 'Ирина', tariff_id: t.id, due_date: '2026-12-05' });
    expect(res.status).toBe(400);
  });

  test('отклоняет заказ с неверной датой', async () => {
    const t = (await request(app).get('/api/tariffs')).body[0];
    const res = await request(app)
      .post('/api/orders')
      .send({ client_name: 'Ирина', address: 'ул. Ленина, 12', tariff_id: t.id, due_date: '05.12.2026' });
    expect(res.status).toBe(400);
  });

  test('меняет статус заказа', async () => {
    const t = (await request(app).get('/api/tariffs')).body[0];
    const created = await request(app)
      .post('/api/orders')
      .send({ client_name: 'Ирина', address: 'ул. Ленина, 12', tariff_id: t.id, due_date: '2026-12-06' });
    const res = await request(app)
      .patch(`/api/orders/${created.body.id}/status`)
      .send({ status: 'done' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('done');
  });

  test('отклоняет недопустимый статус', async () => {
    const t = (await request(app).get('/api/tariffs')).body[0];
    const created = await request(app)
      .post('/api/orders')
      .send({ client_name: 'Ирина', address: 'ул. Ленина, 12', tariff_id: t.id, due_date: '2026-12-06' });
    const res = await request(app)
      .patch(`/api/orders/${created.body.id}/status`)
      .send({ status: 'lost' });
    expect(res.status).toBe(400);
  });

  test('отменяет заказ', async () => {
    const t = (await request(app).get('/api/tariffs')).body[0];
    const created = await request(app)
      .post('/api/orders')
      .send({ client_name: 'Ирина', address: 'ул. Ленина, 12', tariff_id: t.id, due_date: '2026-12-06' });
    const res = await request(app).delete(`/api/orders/${created.body.id}`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('cancelled');
  });

  test('фильтрует заказы по дате', async () => {
    const t = (await request(app).get('/api/tariffs')).body[0];
    await request(app)
      .post('/api/orders')
      .send({ client_name: 'Ирина', address: 'ул. Ленина, 12', tariff_id: t.id, due_date: '2026-12-05' });
    const res = await request(app).get('/api/orders?date=2026-12-05');
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
  });
});