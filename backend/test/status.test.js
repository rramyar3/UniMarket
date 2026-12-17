const test = require('node:test');
const assert = require('node:assert/strict');
const { setup, student, createListing } = require('./helpers');

let t, seller, other;
const change = (id, who, status) => t.api.patch(`/api/listings/${id}/status`).set('Authorization', who.auth).send({ status });
test.before(async () => { t = await setup(); seller = await student(t.api, 'Seller'); other = await student(t.api, 'Other'); });
test.after(async () => { await t.db.end(); });

test('US-07 AC1: the owner reserves an Available listing (SD-3 happy path)', async () => {
  const id = await createListing(t.api, seller);
  const r = await change(id, seller, 'Reserved');
  assert.equal(r.status, 200);
  assert.equal(r.body.listing.status, 'Reserved');
});

test('US-07 AC2: a Reserved listing can be released or sold', async () => {
  const a = await createListing(t.api, seller);
  await change(a, seller, 'Reserved');
  assert.equal((await change(a, seller, 'Available')).body.listing.status, 'Available');
  const b = await createListing(t.api, seller);
  await change(b, seller, 'Reserved');
  assert.equal((await change(b, seller, 'Sold')).body.listing.status, 'Sold');
  const c = await createListing(t.api, seller);
  assert.equal((await change(c, seller, 'Sold')).body.listing.status, 'Sold');
});

test('US-07 AC3: someone else gets 403 and the status does not change', async () => {
  const id = await createListing(t.api, seller);
  assert.equal((await change(id, other, 'Sold')).status, 403);
  const { rows } = await t.db.query('SELECT status FROM listings WHERE listing_id = $1', [id]);
  assert.equal(rows[0].status, 'Available');
});

test('US-07 AC4: a Sold listing cannot change status (409, invalid transition)', async () => {
  const id = await createListing(t.api, seller);
  await change(id, seller, 'Sold');
  for (const s of ['Reserved', 'Available', 'Sold']) assert.equal((await change(id, seller, s)).status, 409, s);
});

test('other invalid requests: releasing an Available listing is 409, unknown status is 400, unknown listing is 404, no login is 401', async () => {
  const id = await createListing(t.api, seller);
  assert.equal((await change(id, seller, 'Available')).status, 409);
  assert.equal((await change(id, seller, 'Removed')).status, 400);
  assert.equal((await change(id, seller, undefined)).status, 400);
  assert.equal((await change(999999, seller, 'Sold')).status, 404);
  assert.equal((await t.api.patch(`/api/listings/${id}/status`).send({ status: 'Sold' })).status, 401);
});

test('a removed listing cannot be reserved', async () => {
  const id = await createListing(t.api, seller);
  await t.api.delete('/api/listings/' + id).set('Authorization', seller.auth);
  assert.equal((await change(id, seller, 'Reserved')).status, 409);
});
