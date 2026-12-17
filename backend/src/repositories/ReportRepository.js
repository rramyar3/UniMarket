const toReport = (r) => ({
  reportId: r.report_id, reason: r.reason, status: r.status, createdAt: r.created_at,
  listingId: r.listing_id, listingTitle: r.listing_title, listingStatus: r.listing_status,
  reporterId: r.reporter_id, reporterName: r.reporter_name,
});
const SELECT = `
  SELECT r.*, l.title AS listing_title, l.status AS listing_status, u.name AS reporter_name
  FROM reports r
  JOIN listings l ON l.listing_id = r.listing_id
  JOIN users u ON u.user_id = r.reporter_id`;

class ReportRepository {
  constructor(db) { this.db = db; }

  /** Returns the new reportId, or null if this student already has an open report on the listing. */
  async save({ listingId, reporterId, reason }) {
    try {
      const { rows } = await this.db.query(
        'INSERT INTO reports (listing_id, reporter_id, reason) VALUES ($1, $2, $3) RETURNING report_id',
        [listingId, reporterId, reason]);
      return rows[0].report_id;
    } catch (e) {
      if (e.code === '23505') return null; // unique violation: uq_open_report
      throw e;
    }
  }

  async findOpen() {
    const { rows } = await this.db.query(`${SELECT} WHERE r.status = 'Open' ORDER BY r.created_at ASC, r.report_id ASC`);
    return rows.map(toReport);
  }

  async findById(reportId) {
    const { rows } = await this.db.query(`${SELECT} WHERE r.report_id = $1`, [reportId]);
    return rows[0] ? toReport(rows[0]) : null;
  }

  async markReviewed(reportId, reviewerId, status) {
    await this.db.query(
      'UPDATE reports SET status = $1, reviewer_id = $2, reviewed_at = now() WHERE report_id = $3',
      [status, reviewerId, reportId]);
  }
}
module.exports = ReportRepository;
