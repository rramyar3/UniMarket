// Keeps the code in line with the Part A design class diagram and Appendix C (sequence messages -> operations).
const test = require('node:test');
const assert = require('node:assert/strict');
const { Listing } = require('../src/entities/Listing');
const ListingController = require('../src/controllers/ListingController');
const BaseController = require('../src/controllers/BaseController');
const ListingService = require('../src/services/ListingService');
const ListingRepository = require('../src/repositories/ListingRepository');

const has = (obj, names) => names.forEach((n) => assert.equal(typeof obj[n], 'function', `missing operation ${n}()`));

test('Listing has every operation of the state machine', () => {
  has(Listing.prototype, ['publish', 'removeDraft', 'reserve', 'releaseReservation', 'markSold', 'withdraw', 'archive']);
});
test('ListingController has createListing, searchListings, updateStatus and identifyUser', () => {
  const c = new ListingController({});
  has(c, ['createListing', 'searchListings', 'updateStatus']);
  has(BaseController.prototype, ['identifyUser']);
});
test('ListingService has createListing, searchListings, updateStatus, validateBusinessRules, validateCriteria, verifyOwnership', () => {
  has(ListingService.prototype, ['createListing', 'searchListings', 'updateStatus', 'validateBusinessRules', 'validateCriteria', 'verifyOwnership']);
});
test('ListingRepository has save, findById and findActive', () => {
  has(ListingRepository.prototype, ['save', 'findById', 'findActive']);
});
