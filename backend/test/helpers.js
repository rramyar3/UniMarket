const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../src/app');

const url = process.env.TEST_DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/unimarket_test';
const config = { jwtSecret: 'test-secret', jwtExpiresIn: '1h', bcryptRounds: 4, emailDomain: '', clientOrigin: '*' };

/** Fresh database for every test file: drops and recreates all tables, adds the categories. */
async function setup() {
  const db = new Pool({ connectionString: url });
  const sql = (f) => fs.readFileSync(path.join(__dirname, '..', 'db', f), 'utf8');
  await db.query(sql('schema.sql'));
  await db.query(sql('seed.sql'));
  const app = createApp({ db, config });
  return { db, app, api: request(app) };
}

let counter = 0;
/** Registers a student through the API and logs in. Returns { token, user, auth } where auth is the header value. */
async function student(api, name = 'Test Student') {
  const email = `student${++counter}@example.com`;
  const password = 'Password1';
  const reg = await api.post('/api/auth/register').send({ name, email, password });
  if (reg.status !== 201) throw new Error('register failed: ' + JSON.stringify(reg.body));
  const login = await api.post('/api/auth/login').send({ email, password });
  return { ...login.body, email, password, auth: 'Bearer ' + login.body.token };
}

async function admin(api, db) {
  const email = `admin${++counter}@example.com`;
  const hash = await bcrypt.hash('Password1', 4);
  await db.query(`INSERT INTO users (role, name, email, password_hash) VALUES ('administrator', 'Admin', $1, $2)`, [email, hash]);
  const login = await api.post('/api/auth/login').send({ email, password: 'Password1' });
  return { ...login.body, auth: 'Bearer ' + login.body.token };
}

const validListing = (over = {}) => ({
  title: 'Calculus textbook', description: 'Eighth edition, light highlighting only.',
  price: 15, condition: 'Good', categoryId: 1, ...over,
});

async function createListing(api, who, over = {}) {
  const res = await api.post('/api/listings').set('Authorization', who.auth).send(validListing(over));
  if (res.status !== 201) throw new Error('create failed: ' + JSON.stringify(res.body));
  return res.body.listingId;
}

module.exports = { setup, student, admin, validListing, createListing };
