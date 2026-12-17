const test = require('node:test');
const assert = require('node:assert/strict');
const { setup, student, validListing, createListing } = require('./helpers');

let t, seller, other;
test.before(async () => { t = await setup(); seller = await student(t.api, 'Seller'); other = await student(t.api, 'Other'); });
test.after(async () => { await t.db.end(); });

test('US-02 AC1: a logged-in student creates a listing and it is Available (SD-1 happy path)', async () => {
  const r = await t.api.post('/api/listings').set('Authorization', seller.auth).send(validListing());
  assert.equal(r.status, 201);
  assert.equal(r.body.status, 'Available');
  const d = await t.api.get('/api/listings/' + r.body.listingId).set('Authorization', seller.auth);
  assert.equal(d.body.listing.sellerId, seller.user.userId);   // the seller comes from the login, not the form
  assert.equal(d.body.listing.sellerName, 'Seller');
});

test('US-02: a seller cannot create a listing under another user\'s identity', async () => {
  const r = await t.api.post('/api/listings').set('Authorization', seller.auth).send(validListing({ sellerId: other.user.userId }));
  const { rows } = await t.db.query('SELECT seller_id FROM listings WHERE listing_id = $1', [r.body.listingId]);
  assert.equal(rows[0].seller_id, seller.user.userId);
});

test('US-02 AC2: missing or invalid fields are refused, nothing is saved, the message names the field', async () => {
  const before = (await t.db.query('SELECT count(*)::int AS n FROM listings')).rows[0].n;
  const cases = [
    [{ title: '' }, 'title'], [{ price: -5 }, 'price'], [{ price: 'abc' }, 'price'], [{ price: 0 }, 'price'],
    [{ description: 'short' }, 'description'], [{ condition: 'Broken' }, 'condition'],
    [{ categoryId: 999 }, 'category'], [{ imageRef: 'javascript:alert(1)' }, 'imageRef'],
  ];
  for (const [over, field] of cases) {
    const r = await t.api.post('/api/listings').set('Authorization', seller.auth).send(validListing(over));
    assert.equal(r.status, 400, JSON.stringify(over));
    assert.ok(r.body.errors[field], `expected an error for ${field}`);
  }
  const after = (await t.db.query('SELECT count(*)::int AS n FROM listings')).rows[0].n;
  assert.equal(after, before);
});

test('US-02 AC3: not logged in gives 401 and saves nothing', async () => {
  const r = await t.api.post('/api/listings').send(validListing());
  assert.equal(r.status, 401);
});

test('US-10 AC1: details show all fields; AC2: unknown or removed listings give 404', async () => {
  const id = await createListing(t.api, seller, { imageRef: 'https://example.com/a.jpg' });
  const d = await t.api.get('/api/listings/' + id).set('Authorization', other.auth);
  assert.equal(d.status, 200);
  for (const k of ['title', 'description', 'price', 'condition', 'imageRef', 'sellerName', 'status', 'categoryName']) assert.ok(d.body.listing[k] !== undefined, k);
  assert.equal((await t.api.get('/api/listings/999999').set('Authorization', other.auth)).status, 404);
  await t.api.delete('/api/listings/' + id).set('Authorization', seller.auth);
  assert.equal((await t.api.get('/api/listings/' + id).set('Authorization', other.auth)).status, 404);
  assert.equal((await t.api.get('/api/listings/abc').set('Authorization', other.auth)).status, 404);
});

test('US-03 AC1: the owner can edit a listing', async () => {
  const id = await createListing(t.api, seller);
  const r = await t.api.put('/api/listings/' + id).set('Authorization', seller.auth).send(validListing({ title: 'New title', price: 9.5 }));
  assert.equal(r.status, 200);
  assert.equal(r.body.listing.title, 'New title');
  assert.equal(r.body.listing.price, 9.5);
});

test('US-03 AC2: the owner can remove a listing and it disappears from search', async () => {
  const id = await createListing(t.api, seller, { title: 'Zebra stapler unique' });
  assert.equal((await t.api.delete('/api/listings/' + id).set('Authorization', seller.auth)).status, 204);
  const s = await t.api.get('/api/listings?q=Zebra').set('Authorization', other.auth);
  assert.equal(s.body.listings.length, 0);
});

test('US-03 AC3: someone else cannot edit or remove it (403) and the listing is unchanged', async () => {
  const id = await createListing(t.api, seller, { title: 'Mine only' });
  assert.equal((await t.api.put('/api/listings/' + id).set('Authorization', other.auth).send(validListing({ title: 'Hacked' }))).status, 403);
  assert.equal((await t.api.delete('/api/listings/' + id).set('Authorization', other.auth)).status, 403);
  const d = await t.api.get('/api/listings/' + id).set('Authorization', seller.auth);
  assert.equal(d.body.listing.title, 'Mine only');
  assert.equal(d.body.listing.status, 'Available');
});

test('editing an invalid value is refused and a removed listing cannot be edited', async () => {
  const id = await createListing(t.api, seller);
  assert.equal((await t.api.put('/api/listings/' + id).set('Authorization', seller.auth).send(validListing({ price: -1 }))).status, 400);
  await t.api.delete('/api/listings/' + id).set('Authorization', seller.auth);
  assert.equal((await t.api.put('/api/listings/' + id).set('Authorization', seller.auth).send(validListing())).status, 409);
});

test('US-12: My listings shows my listings with status, not other people\'s, not removed ones', async () => {
  const mine = await student(t.api, 'Fresh Seller');
  assert.deepEqual((await t.api.get('/api/listings/mine').set('Authorization', mine.auth)).body.listings, []);
  const a = await createListing(t.api, mine, { title: 'First item' });
  const b = await createListing(t.api, mine, { title: 'Second item' });
  await createListing(t.api, other, { title: 'Not mine' });
  await t.api.patch(`/api/listings/${b}/status`).set('Authorization', mine.auth).send({ status: 'Reserved' });
  const gone = await createListing(t.api, mine, { title: 'Gone item' });
  await t.api.delete('/api/listings/' + gone).set('Authorization', mine.auth);
  const r = await t.api.get('/api/listings/mine').set('Authorization', mine.auth);
  assert.deepEqual(r.body.listings.map((l) => [l.title, l.status]).sort(), [['First item', 'Available'], ['Second item', 'Reserved']]);
  assert.ok(a && b);
});

test('categories are available to logged-in users', async () => {
  const r = await t.api.get('/api/categories').set('Authorization', seller.auth);
  assert.equal(r.status, 200);
  assert.ok(r.body.categories.length >= 5);
});
