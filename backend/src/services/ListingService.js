const { Listing, CONDITIONS } = require('../entities/Listing');
const { HttpError, ValidationError } = require('../errors');

const MAX_PRICE = 100000;

/** Business layer for listings. Method names match the Part A sequence and class diagrams. */
class ListingService {
  constructor(listingRepo, categoryRepo) {
    this.listingRepo = listingRepo;
    this.categoryRepo = categoryRepo;
  }

  /** UC-04 / SD-1: create a Draft, validate it, publish it, save it. */
  async createListing(data, sellerId) {
    const listing = new Listing({ ...this.#clean(data), sellerId });   // status starts as Draft
    await this.validateBusinessRules(listing);
    listing.publish();                                                  // Draft -> Available
    const listingId = await this.listingRepo.save(listing);
    return { listingId, status: listing.status };
  }

  /** UC-09 / SD-2: search active listings. */
  async searchListings(criteria) {
    const clean = this.validateCriteria(criteria);
    return this.listingRepo.findActive(clean);
  }

  /** UC-07 / SD-3: change the status of a listing the user owns. */
  async updateStatus(listingId, newStatus, userId) {
    const listing = await this.#load(listingId);
    this.verifyOwnership(listing, userId);                              // UC-18
    switch (newStatus) {
      case 'Reserved':  listing.reserve(); break;
      case 'Available': listing.releaseReservation(); break;
      case 'Sold':      listing.markSold(); break;
      default:
        throw new ValidationError({ status: 'Status must be Available, Reserved or Sold.' });
    }
    await this.listingRepo.save(listing);
    return this.listingRepo.findDetails(listingId);
  }

  /** UC-05: edit your own listing. */
  async updateListing(listingId, data, userId) {
    const listing = await this.#load(listingId);
    this.verifyOwnership(listing, userId);
    const { title, description, price, condition, imageRef, categoryId } = this.#clean(data);
    const candidate = new Listing({ ...listing, title, description, price, condition, imageRef, categoryId });
    await this.validateBusinessRules(candidate);
    listing.edit({ title, description, price, condition, imageRef, categoryId });
    await this.listingRepo.save(listing);
    return this.listingRepo.findDetails(listingId);
  }

  /** UC-06: remove your own listing (Available/Reserved -> Removed). */
  async removeListing(listingId, userId) {
    const listing = await this.#load(listingId);
    this.verifyOwnership(listing, userId);
    listing.withdraw();
    await this.listingRepo.save(listing);
  }

  /** UC-11: details of one listing. Removed, archived and draft listings count as not available. */
  async getListing(listingId) {
    const view = Number.isInteger(listingId) ? await this.listingRepo.findDetails(listingId) : null;
    if (!view || ['Draft', 'Removed', 'Archived'].includes(view.status)) {
      throw new HttpError(404, 'This listing is no longer available.');
    }
    return view;
  }

  /** UC-08: my listings with their status. */
  async getMyListings(userId) {
    return this.listingRepo.findBySeller(userId);
  }

  async getCategories() {
    return this.categoryRepo.findAll();
  }

  // ---------- rules ----------

  async validateBusinessRules(listing) {
    const e = {};
    if (!listing.title || listing.title.length < 3 || listing.title.length > 100) e.title = 'Title must be 3 to 100 characters.';
    if (!listing.description || listing.description.length < 10 || listing.description.length > 2000) {
      e.description = 'Description must be 10 to 2000 characters.';
    }
    if (!Number.isFinite(listing.price) || listing.price <= 0 || listing.price > MAX_PRICE) {
      e.price = `Price must be a number above 0 and at most ${MAX_PRICE}.`;
    }
    if (!CONDITIONS.includes(listing.condition)) e.condition = `Condition must be one of: ${CONDITIONS.join(', ')}.`;
    if (!Number.isInteger(listing.categoryId) || !(await this.categoryRepo.exists(listing.categoryId))) {
      e.category = 'Pick a category from the list.';
    }
    if (listing.imageRef && !/^https?:\/\/\S+$/i.test(listing.imageRef)) e.imageRef = 'The image must be a web link starting with http:// or https://.';
    if (Object.keys(e).length) throw new ValidationError(e);
  }

  validateCriteria(criteria = {}) {
    const e = {};
    const num = (v) => (v === undefined || v === null || v === '' ? null : Number(v));
    const q = (criteria.q || '').trim();
    const categoryId = num(criteria.categoryId);
    const minPrice = num(criteria.minPrice);
    const maxPrice = num(criteria.maxPrice);
    if (q.length > 100) e.q = 'Search text can be at most 100 characters.';
    if (categoryId !== null && !Number.isInteger(categoryId)) e.categoryId = 'Pick a category from the list.';
    if (minPrice !== null && (!Number.isFinite(minPrice) || minPrice < 0)) e.minPrice = 'Minimum price must be 0 or more.';
    if (maxPrice !== null && (!Number.isFinite(maxPrice) || maxPrice < 0)) e.maxPrice = 'Maximum price must be 0 or more.';
    if (!e.minPrice && !e.maxPrice && minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
      e.minPrice = 'Minimum price is higher than the maximum.';
    }
    if (Object.keys(e).length) throw new ValidationError(e, 'Check the search filters.');
    return { q, categoryId, minPrice, maxPrice };
  }

  /** UC-18: only the seller may change or remove a listing. */
  verifyOwnership(listing, userId) {
    if (listing.sellerId !== userId) throw new HttpError(403, 'You can only change your own listings.');
  }

  // ---------- helpers ----------

  async #load(listingId) {
    const listing = Number.isInteger(listingId) ? await this.listingRepo.findById(listingId) : null;
    if (!listing) throw new HttpError(404, 'Listing not found.');
    return listing;
  }

  #clean(d = {}) {
    const text = (v) => (typeof v === 'string' ? v.trim() : '');
    const price = typeof d.price === 'string' && d.price.trim() === '' ? NaN : Number(d.price);
    return {
      title: text(d.title),
      description: text(d.description),
      price: Number.isFinite(price) ? Math.round(price * 100) / 100 : NaN,
      condition: text(d.condition),
      imageRef: text(d.imageRef) || null,
      categoryId: Number(d.categoryId),
    };
  }
}
module.exports = ListingService;
