const { HttpError, ValidationError } = require('../errors');

class InquiryService {
  constructor(inquiryRepo, listingRepo) {
    this.inquiryRepo = inquiryRepo;
    this.listingRepo = listingRepo;
  }

  /** UC-13 / US-06 */
  async sendInquiry(listingId, senderId, message) {
    message = typeof message === 'string' ? message.trim() : '';
    if (message.length < 1 || message.length > 1000) {
      throw new ValidationError({ message: 'Write a message of 1 to 1000 characters.' });
    }
    const listing = Number.isInteger(listingId) ? await this.listingRepo.findById(listingId) : null;
    if (!listing || ['Draft', 'Removed', 'Archived'].includes(listing.status)) {
      throw new HttpError(404, 'This listing is no longer available.');
    }
    if (listing.sellerId === senderId) throw new HttpError(403, "You can't send an inquiry about your own listing.");
    if (listing.status !== 'Available') throw new HttpError(409, 'This listing is no longer available for inquiries.');
    const inquiryId = await this.inquiryRepo.save({ listingId, senderId, message });
    return { inquiryId };
  }

  /** UC-14 / US-11 */
  async getReceived(sellerId) {
    return this.inquiryRepo.findReceivedBy(sellerId);
  }
}
module.exports = InquiryService;
