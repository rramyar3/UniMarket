const test = require('node:test');
const assert = require('node:assert/strict');
const { setup, student, admin, createListing } = require('./helpers');

let t, seller, reporter, adm;
const report = (id, who, reason) => t.api.post(`/api/listings/${id}/reports`).set('Authorization', who.auth).send({ reason });
test.before(async () => { t = await setup(); seller = await student(t.api, 'Seller'); reporter = await student(t.api, 'Reporter'); adm = await admin(t.api, t.db); });
test.after(async () => { await t.db.end(); });

test('US-09 AC1: a logged-in student can report a listing and the report is Open', async () => {
  const id = await createListing(t.api, seller);
  const r = await report(id, reporter, 'Looks like a scam');
  assert.equal(r.status, 201);
  const { rows } = await t.db.query('SELECT status, reporter_id, reviewer_id FROM reports WHERE report_id = $1', [r.body.reportId]);
  assert.deepEqual(rows[0], { status: 'Open', reporter_id: reporter.user.userId, reviewer_id: null });
});

test('US-09 AC2: an empty reason is refused', async () => {
  const id = await createListing(t.api, seller);
  assert.equal((await report(id, reporter, '')).status, 400);
  assert.equal((await report(id, reporter, '  ')).status, 400);
});

test('US-09 AC3: the same student cannot keep two open reports on one listing', async () => {
  const id = await createListing(t.api, seller);
  assert.equal((await report(id, reporter, 'First')).status, 201);
  assert.equal((await report(id, reporter, 'Again')).status, 409);
  const other = await student(t.api, 'Other reporter');
  assert.equal((await report(id, other, 'Also suspicious')).status, 201);
});

test('reporting a removed listing is 404, reporting needs a login', async () => {
  const id = await createListing(t.api, seller);
  await t.api.delete('/api/listings/' + id).set('Authorization', seller.auth);
  assert.equal((await report(id, reporter, 'Too late')).status, 404);
  assert.equal((await t.api.post(`/api/listings/${id}/reports`).send({ reason: 'x y z' })).status, 401);
});

test('US-08 AC1: the administrator sees open reports with reason and listing', async () => {
  const id = await createListing(t.api, seller, { title: 'Dodgy phone' });
  await report(id, reporter, 'Stolen?');
  const r = await t.api.get('/api/admin/reports').set('Authorization', adm.auth);
  assert.equal(r.status, 200);
  const mine = r.body.reports.find((x) => x.listingTitle === 'Dodgy phone');
  assert.equal(mine.reason, 'Stolen?');
  assert.equal(mine.reporterName, 'Reporter');
});

test('US-08 AC3: a regular student gets 403 on the report queue and on hide/dismiss', async () => {
  assert.equal((await t.api.get('/api/admin/reports').set('Authorization', reporter.auth)).status, 403);
  assert.equal((await t.api.post('/api/admin/reports/1/hide').set('Authorization', reporter.auth)).status, 403);
  assert.equal((await t.api.post('/api/admin/reports/1/dismiss').set('Authorization', reporter.auth)).status, 403);
  assert.equal((await t.api.get('/api/admin/reports')).status, 401);
});

test('US-08 AC2 / OBJ-03: hiding a reported listing removes it from search and closes the report', async () => {
  const id = await createListing(t.api, seller, { title: 'Hide me please unique' });
  const rep = (await report(id, reporter, 'Inappropriate')).body.reportId;
  const before = await t.api.get('/api/listings?q=Hide%20me').set('Authorization', reporter.auth);
  assert.equal(before.body.listings.length, 1);
  assert.equal((await t.api.post(`/api/admin/reports/${rep}/hide`).set('Authorization', adm.auth)).status, 204);
  const after = await t.api.get('/api/listings?q=Hide%20me').set('Authorization', reporter.auth);
  assert.equal(after.body.listings.length, 0);
  const { rows } = await t.db.query('SELECT status, reviewer_id FROM reports WHERE report_id = $1', [rep]);
  assert.equal(rows[0].status, 'Resolved');
  assert.equal(rows[0].reviewer_id, adm.user.userId);
  assert.equal((await t.api.post(`/api/admin/reports/${rep}/hide`).set('Authorization', adm.auth)).status, 409); // already handled
});

test('dismissing a report keeps the listing visible', async () => {
  const id = await createListing(t.api, seller, { title: 'Fine item unique' });
  const rep = (await report(id, reporter, 'Maybe wrong')).body.reportId;
  assert.equal((await t.api.post(`/api/admin/reports/${rep}/dismiss`).set('Authorization', adm.auth)).status, 204);
  const s = await t.api.get('/api/listings?q=Fine%20item').set('Authorization', reporter.auth);
  assert.equal(s.body.listings.length, 1);
  assert.equal((await t.api.post('/api/admin/reports/999999/hide').set('Authorization', adm.auth)).status, 404);
});
