const test = require('node:test');
const assert = require('node:assert/strict');
const { Listing, STATUS } = require('../src/entities/Listing');
const { InvalidTransitionError } = require('../src/errors');

const make = (status = STATUS.DRAFT) => new Listing({ title: 'x', description: 'y', price: 1, condition: 'Good', sellerId: 1, categoryId: 1, status });

test('a new listing starts as Draft and publish() makes it Available', () => {
  const l = make();
  assert.equal(l.status, 'Draft');
  l.publish();
  assert.equal(l.status, 'Available');
});

test('removeDraft() moves Draft to Removed', () => {
  const l = make(); l.removeDraft();
  assert.equal(l.status, 'Removed');
});

test('Available <-> Reserved with reserve() and releaseReservation()', () => {
  const l = make('Available');
  l.reserve(); assert.equal(l.status, 'Reserved');
  l.releaseReservation(); assert.equal(l.status, 'Available');
});

test('markSold() works from Available and from Reserved', () => {
  const a = make('Available'); a.markSold(); assert.equal(a.status, 'Sold');
  const r = make('Reserved'); r.markSold(); assert.equal(r.status, 'Sold');
});

test('withdraw() works from Available and from Reserved', () => {
  const a = make('Available'); a.withdraw(); assert.equal(a.status, 'Removed');
  const r = make('Reserved'); r.withdraw(); assert.equal(r.status, 'Removed');
});

test('archive() works from Sold and Removed and ends in the final state', () => {
  const s = make('Sold'); s.archive(); assert.equal(s.status, 'Archived');
  const r = make('Removed'); r.archive(); assert.equal(r.status, 'Archived');
});

test('invalid transitions throw InvalidTransitionError (409)', () => {
  const bad = [
    ['Draft', 'reserve'], ['Draft', 'markSold'], ['Draft', 'withdraw'],
    ['Available', 'publish'], ['Available', 'releaseReservation'], ['Available', 'archive'],
    ['Reserved', 'reserve'], ['Reserved', 'publish'],
    ['Sold', 'reserve'], ['Sold', 'markSold'], ['Sold', 'withdraw'],
    ['Removed', 'reserve'], ['Removed', 'markSold'], ['Removed', 'publish'],
    ['Archived', 'archive'], ['Archived', 'reserve'],
  ];
  for (const [from, op] of bad) {
    const l = make(from);
    assert.throws(() => l[op](), (e) => e instanceof InvalidTransitionError && e.status === 409, `${from}.${op}()`);
    assert.equal(l.status, from, 'status must not change after a refused transition');
  }
});

test('edit() is refused for Sold, Removed and Archived listings', () => {
  for (const s of ['Sold', 'Removed', 'Archived']) {
    assert.throws(() => make(s).edit({ title: 'a', description: 'b', price: 1, condition: 'Good', categoryId: 1 }), InvalidTransitionError);
  }
});
