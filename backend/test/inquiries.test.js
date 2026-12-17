const test = require('node:test');
const assert = require('node:assert/strict');
const { setup, student, createListing } = require('./helpers');

let t, seller, buyer;
const send = (id, who, message) => t.api.post(`/api/listings/${id}/inquiries`).set('Authorization', who.auth).send({ message });
test.before(async () => { t = await setup(); seller = await student(t.api, 'Seller'); buyer = await student(t.api, 'Buyer'); });
test.after(async () => { await t.db.end(); });

test('US-06 AC1: a logged-in buyer can send a message about an Available listing', async () => {
  const id = await createListing(t.api, seller);
  const r = await send(id, buyer, 'Is it still available?');
  assert.equal(r.status, 201);
  const { rows } = await t.db.query('SELECT * FROM inquiries WHERE inquiry_id = $1', [r.body.inquiryId]);
  assert.equal(rows[0].listing_id, id);
  assert.equal(rows[0].sender_id, buyer.user.userId);
});

test('US-06 AC2: empty message, or a Sold / Removed listing, is refused with a reason', async () => {
  const id = await createListing(t.api, seller);
  assert.equal((await send(id, buyer, '   ')).status, 400);
  assert.equal((await send(id, buyer, 'x'.repeat(1001))).status, 400);
  const sold = await createListing(t.api, seller);
  await t.api.patch(`/api/listings/${sold}/status`).set('Authorization', seller.auth).send({ status: 'Sold' });
  assert.equal((await send(sold, buyer, 'Hello')).status, 409);
  const removed = await createListing(t.api, seller);
  await t.api.delete('/api/listings/' + removed).set('Authorization', seller.auth);
  assert.equal((await send(removed, buyer, 'Hello')).status, 404);
  assert.equal((await send(999999, buyer, 'Hello')).status, 404);
});

test('US-06 AC3: you cannot send an inquiry about your own listing', async () => {
  const id = await createListing(t.api, seller);
  assert.equal((await send(id, seller, 'Talking to myself')).status, 403);
});

test('sending an inquiry needs a login', async () => {
  const id = await createListing(t.api, seller);
  assert.equal((await t.api.post(`/api/listings/${id}/inquiries`).send({ message: 'Hi' })).status, 401);
});

test('US-11 AC1: the seller sees received inquiries newest first with listing title and sender', async () => {
  const s2 = await student(t.api, 'Seller Two');
  const a = await createListing(t.api, s2, { title: 'Lamp' });
  const b = await createListing(t.api, s2, { title: 'Chair' });
  await send(a, buyer, 'First question');
  await new Promise((r) => setTimeout(r, 20));
  await send(b, buyer, 'Second question');
  const r = await t.api.get('/api/inquiries/received').set('Authorization', s2.auth);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.inquiries.map((i) => [i.message, i.listingTitle, i.senderName]),
    [['Second question', 'Chair', 'Buyer'], ['First question', 'Lamp', 'Buyer']]);
});

test('US-11 AC2: no inquiries gives an empty list; other people\'s inquiries are not shown', async () => {
  const lonely = await student(t.api, 'Lonely');
  assert.deepEqual((await t.api.get('/api/inquiries/received').set('Authorization', lonely.auth)).body.inquiries, []);
  assert.deepEqual((await t.api.get('/api/inquiries/received').set('Authorization', buyer.auth)).body.inquiries, []);
});
