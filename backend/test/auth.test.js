const test = require('node:test');
const assert = require('node:assert/strict');
const { setup, student, createListing } = require('./helpers');

let t;
test.before(async () => { t = await setup(); });
test.after(async () => { await t.db.end(); });

test('US-01 AC1: valid registration creates an account and the student can log in', async () => {
  const r = await t.api.post('/api/auth/register').send({ name: 'Sara', email: 'sara@example.com', password: 'Secret123' });
  assert.equal(r.status, 201);
  assert.equal(r.body.user.role, 'student');
  assert.equal(r.body.user.passwordHash, undefined);
  const l = await t.api.post('/api/auth/login').send({ email: 'sara@example.com', password: 'Secret123' });
  assert.equal(l.status, 200);
  assert.ok(l.body.token);
});

test('NFR-02: the password is stored as a bcrypt hash, not as text', async () => {
  const { rows } = await t.db.query(`SELECT password_hash FROM users WHERE email = 'sara@example.com'`);
  assert.notEqual(rows[0].password_hash, 'Secret123');
  assert.match(rows[0].password_hash, /^\$2[aby]\$/);
});

test('US-01 AC2: duplicate email and invalid fields are refused with a message', async () => {
  const dup = await t.api.post('/api/auth/register').send({ name: 'Other', email: 'SARA@example.com', password: 'Secret123' });
  assert.equal(dup.status, 409);
  const bad = await t.api.post('/api/auth/register').send({ name: '', email: 'nope', password: 'short' });
  assert.equal(bad.status, 400);
  assert.ok(bad.body.errors.name && bad.body.errors.email && bad.body.errors.password);
});

test('US-01 AC3: wrong password is refused and does not say which field was wrong', async () => {
  const wrongPw = await t.api.post('/api/auth/login').send({ email: 'sara@example.com', password: 'Wrong1234' });
  const wrongEmail = await t.api.post('/api/auth/login').send({ email: 'nobody@example.com', password: 'Secret123' });
  assert.equal(wrongPw.status, 401);
  assert.equal(wrongEmail.status, 401);
  assert.equal(wrongPw.body.error, wrongEmail.body.error);
});

test('protected routes answer 401 without a token or with a bad token', async () => {
  assert.equal((await t.api.get('/api/listings')).status, 401);
  assert.equal((await t.api.get('/api/listings/mine').set('Authorization', 'Bearer not.a.token')).status, 401);
  assert.equal((await t.api.get('/api/auth/me')).status, 401);
});

test('university email domain is enforced when configured', async () => {
  const { createApp } = require('../src/app');
  const request = require('supertest');
  const api = request(createApp({ db: t.db, config: { jwtSecret: 's', jwtExpiresIn: '1h', bcryptRounds: 4, emailDomain: 'ukh.edu.krd', clientOrigin: '*' } }));
  const bad = await api.post('/api/auth/register').send({ name: 'Lana', email: 'lana@gmail.com', password: 'Secret123' });
  assert.equal(bad.status, 400);
  const ok = await api.post('/api/auth/register').send({ name: 'Lana', email: 'lana@ukh.edu.krd', password: 'Secret123' });
  assert.equal(ok.status, 201);
});

test('US-13 AC2: a wrong password does not record a deletion request', async () => {
  const s = await student(t.api);
  const r = await t.api.post('/api/account/deletion-request').set('Authorization', s.auth).send({ password: 'Wrong1234' });
  assert.equal(r.status, 400);
  const { rows } = await t.db.query('SELECT deletion_requested_at FROM users WHERE user_id = $1', [s.user.userId]);
  assert.equal(rows[0].deletion_requested_at, null);
});

test('US-13 AC1: with the right password the request is recorded, listings are hidden and login stops working', async () => {
  const s = await student(t.api);
  const id = await createListing(t.api, s);
  const r = await t.api.post('/api/account/deletion-request').set('Authorization', s.auth).send({ password: s.password });
  assert.equal(r.status, 204);
  const { rows } = await t.db.query('SELECT status FROM listings WHERE listing_id = $1', [id]);
  assert.equal(rows[0].status, 'Removed');
  assert.equal((await t.api.get('/api/auth/me').set('Authorization', s.auth)).status, 401); // old token stops working
  assert.equal((await t.api.post('/api/auth/login').send({ email: s.email, password: s.password })).status, 403);
});
