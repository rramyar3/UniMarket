const test = require('node:test');
const assert = require('node:assert/strict');
const { setup, student, createListing } = require('./helpers');

let t, s, buyer;
const titles = (r) => r.body.listings.map((l) => l.title);
const get = (q) => t.api.get('/api/listings' + q).set('Authorization', buyer.auth);

test.before(async () => {
  t = await setup(); s = await student(t.api, 'Seller'); buyer = await student(t.api, 'Buyer');
  await createListing(t.api, s, { title: 'Calculus book', description: 'Thomas calculus, good condition.', price: 20, categoryId: 1 });
  await new Promise((r) => setTimeout(r, 20));
  await createListing(t.api, s, { title: 'Casio calculator', description: 'Scientific calculator, works well.', price: 12, categoryId: 3 });
  await new Promise((r) => setTimeout(r, 20));
  await createListing(t.api, s, { title: 'Desk lamp', description: 'LED lamp with 50% brightness steps_ok', price: 8, categoryId: 2 });
  const sold = await createListing(t.api, s, { title: 'Sold calculus notes', description: 'Already gone, do not show.', price: 5, categoryId: 1 });
  await t.api.patch(`/api/listings/${sold}/status`).set('Authorization', s.auth).send({ status: 'Sold' });
  const reserved = await createListing(t.api, s, { title: 'Reserved calculus workbook', description: 'On hold for someone.', price: 6, categoryId: 1 });
  await t.api.patch(`/api/listings/${reserved}/status`).set('Authorization', s.auth).send({ status: 'Reserved' });
});
test.after(async () => { await t.db.end(); });

test('US-04 AC1: keyword search returns matching Available and Reserved listings, newest first, never Sold', async () => {
  const r = await get('?q=calculus');
  assert.equal(r.status, 200);
  assert.deepEqual(titles(r), ['Reserved calculus workbook', 'Calculus book']);
});

test('search matches the description too and is not case sensitive', async () => {
  assert.deepEqual(titles(await get('?q=SCIENTIFIC')), ['Casio calculator']);
});

test('US-04 AC1: category and price filters narrow the results', async () => {
  assert.deepEqual(titles(await get('?categoryId=3')), ['Casio calculator']);
  assert.deepEqual(titles(await get('?minPrice=10')), ['Casio calculator', 'Calculus book']);
  assert.deepEqual(titles(await get('?maxPrice=8')), ['Reserved calculus workbook', 'Desk lamp']);
  assert.deepEqual(titles(await get('?q=calc&minPrice=15&maxPrice=25')), ['Calculus book']);
});

test('US-04 AC2: nothing matches gives an empty list', async () => {
  assert.deepEqual((await get('?q=submarine')).body.listings, []);
});

test('US-04 AC3: minimum price higher than the maximum is rejected', async () => {
  const r = await get('?minPrice=50&maxPrice=10');
  assert.equal(r.status, 400);
  assert.ok(r.body.errors.minPrice);
});

test('invalid criteria are rejected; % and _ in the search text are treated as plain characters', async () => {
  assert.equal((await get('?minPrice=abc')).status, 400);
  assert.equal((await get('?categoryId=1.5')).status, 400);
  assert.equal((await get('?q=' + 'x'.repeat(101))).status, 400);
  assert.deepEqual((await get('?q=%25')).body.listings.map((l) => l.title), ['Desk lamp']);
  assert.deepEqual((await get('?q=steps_ok')).body.listings.map((l) => l.title), ['Desk lamp']);
  assert.deepEqual((await get('?q=s_eps')).body.listings, []);
});

test('no filters returns all active listings (Available and Reserved only)', async () => {
  assert.equal((await get('')).body.listings.length, 4);
});

test('search needs a login', async () => {
  assert.equal((await t.api.get('/api/listings?q=calculus')).status, 401);
});

test('NFR-01 smoke check: 1,000 listings, search answers in under 2 seconds', async () => {
  await t.db.query(
    `INSERT INTO listings (title, description, price, condition, status, seller_id, category_id)
     SELECT 'Bulk item ' || g, 'Bulk description number ' || g, 1 + (g % 50), 'Good', 'Available', $1, 1 + (g % 8)
     FROM generate_series(1, 1000) g`, [s.user.userId]);
  const start = Date.now();
  const r = await get('?q=bulk&categoryId=2&maxPrice=40');
  assert.equal(r.status, 200);
  assert.ok(Date.now() - start < 2000, 'search took ' + (Date.now() - start) + ' ms');
});
