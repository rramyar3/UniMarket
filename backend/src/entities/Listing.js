const { InvalidTransitionError } = require('../errors');

const STATUS = Object.freeze({
  DRAFT: 'Draft',
  AVAILABLE: 'Available',
  RESERVED: 'Reserved',
  SOLD: 'Sold',
  REMOVED: 'Removed',
  ARCHIVED: 'Archived', // the final state of the state machine
});
const CONDITIONS = ['New', 'Like new', 'Good', 'Fair', 'Poor'];

/**
 * Listing entity. Its methods are exactly the events of the Listing state machine (Part A, 7.4):
 *   Draft --publish()--> Available          Draft --removeDraft()--> Removed
 *   Available <--reserve() / releaseReservation()--> Reserved
 *   Available | Reserved --markSold()--> Sold      Available | Reserved --withdraw()--> Removed
 *   Sold | Removed --archive()--> Archived (final)
 */
class Listing {
  constructor({ listingId = null, title, description, price, condition, imageRef = null,
                status = STATUS.DRAFT, sellerId, categoryId, createdAt = null }) {
    this.listingId = listingId;
    this.title = title;
    this.description = description;
    this.price = price;
    this.condition = condition;
    this.imageRef = imageRef;
    this.status = status;
    this.sellerId = sellerId;
    this.categoryId = categoryId;
    this.createdAt = createdAt;
  }

  static fromRow(r) {
    return new Listing({
      listingId: r.listing_id, title: r.title, description: r.description, price: Number(r.price),
      condition: r.condition, imageRef: r.image_ref, status: r.status, sellerId: r.seller_id,
      categoryId: r.category_id, createdAt: r.created_at,
    });
  }

  isActive() {
    return this.status === STATUS.AVAILABLE || this.status === STATUS.RESERVED;
  }

  // ---- state machine ----
  publish()            { this.#move([STATUS.DRAFT], STATUS.AVAILABLE, 'publish'); }
  removeDraft()        { this.#move([STATUS.DRAFT], STATUS.REMOVED, 'remove a draft'); }
  reserve()            { this.#move([STATUS.AVAILABLE], STATUS.RESERVED, 'reserve'); }
  releaseReservation() { this.#move([STATUS.RESERVED], STATUS.AVAILABLE, 'release the reservation of'); }
  markSold()           { this.#move([STATUS.AVAILABLE, STATUS.RESERVED], STATUS.SOLD, 'mark as sold'); }
  withdraw()           { this.#move([STATUS.AVAILABLE, STATUS.RESERVED], STATUS.REMOVED, 'remove'); }
  archive()            { this.#move([STATUS.SOLD, STATUS.REMOVED], STATUS.ARCHIVED, 'archive'); }

  /** Change the details of a listing (US-03). Only live listings can be edited. */
  edit({ title, description, price, condition, imageRef, categoryId }) {
    if (![STATUS.DRAFT, STATUS.AVAILABLE, STATUS.RESERVED].includes(this.status)) {
      throw new InvalidTransitionError(`A listing that is ${this.status} can no longer be edited.`);
    }
    Object.assign(this, { title, description, price, condition, imageRef, categoryId });
  }

  #move(allowedFrom, to, action) {
    if (!allowedFrom.includes(this.status)) {
      throw new InvalidTransitionError(`You can't ${action} a listing that is ${this.status}.`);
    }
    this.status = to;
  }
}

module.exports = { Listing, STATUS, CONDITIONS };
