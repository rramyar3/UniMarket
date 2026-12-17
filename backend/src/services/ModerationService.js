const { HttpError, ValidationError } = require('../errors');

class ModerationService {
  constructor(reportRepo, listingRepo, userRepo) {
    this.reportRepo = reportRepo;
    this.listingRepo = listingRepo;
    this.userRepo = userRepo;
  }

  /** UC-15 / US-09: any logged-in student can report a live listing. */
  async reportListing(listingId, reporterId, reason) {
    reason = typeof reason === 'string' ? reason.trim() : '';
    if (reason.length < 3 || reason.length > 500) {
      throw new ValidationError({ reason: 'Tell us why in 3 to 500 characters.' });
    }
    const listing = Number.isInteger(listingId) ? await this.listingRepo.findById(listingId) : null;
    if (!listing || !listing.isActive()) throw new HttpError(404, 'This listing is no longer available.');
    const reportId = await this.reportRepo.save({ listingId, reporterId, reason });
    if (reportId === null) throw new HttpError(409, 'You have already reported this listing.');
    return { reportId };
  }

  /** UC-16 / US-08 */
  async reviewReports(adminId) {
    await this.#assertAdministrator(adminId);
    return this.reportRepo.findOpen();
  }

  /** UC-17: hide the reported listing (Listing.withdraw) and close the report. */
  async hideListing(reportId, adminId) {
    await this.#assertAdministrator(adminId);
    const report = await this.#openReport(reportId);
    const listing = await this.listingRepo.findById(report.listingId);
    if (listing && listing.isActive()) {
      listing.withdraw();
      await this.listingRepo.save(listing);
    }
    await this.reportRepo.markReviewed(reportId, adminId, 'Resolved');
  }

  /** Close a report without hiding the listing. */
  async dismissReport(reportId, adminId) {
    await this.#assertAdministrator(adminId);
    await this.#openReport(reportId);
    await this.reportRepo.markReviewed(reportId, adminId, 'Dismissed');
  }

  async #assertAdministrator(userId) {
    const user = await this.userRepo.findById(userId);
    if (!user || user.role !== 'administrator' || !user.active) throw new HttpError(403, 'Administrators only.');
  }

  async #openReport(reportId) {
    const report = Number.isInteger(reportId) ? await this.reportRepo.findById(reportId) : null;
    if (!report) throw new HttpError(404, 'Report not found.');
    if (report.status !== 'Open') throw new HttpError(409, 'This report has already been handled.');
    return report;
  }
}
module.exports = ModerationService;
