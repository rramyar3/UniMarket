class InquiryRepository {
  constructor(db) { this.db = db; }

  async save({ listingId, senderId, message }) {
    const { rows } = await this.db.query(
      'INSERT INTO inquiries (listing_id, sender_id, message) VALUES ($1, $2, $3) RETURNING inquiry_id',
      [listingId, senderId, message]);
    return rows[0].inquiry_id;
  }

  /** Inquiries about the seller's listings, newest first (US-11). */
  async findReceivedBy(sellerId) {
    const { rows } = await this.db.query(
      `SELECT i.inquiry_id, i.message, i.created_at, l.listing_id, l.title AS listing_title,
              u.user_id AS sender_id, u.name AS sender_name, u.email AS sender_email
       FROM inquiries i
       JOIN listings l ON l.listing_id = i.listing_id
       JOIN users u ON u.user_id = i.sender_id
       WHERE l.seller_id = $1
       ORDER BY i.created_at DESC, i.inquiry_id DESC`, [sellerId]);
    return rows.map((r) => ({
      inquiryId: r.inquiry_id, message: r.message, createdAt: r.created_at,
      listingId: r.listing_id, listingTitle: r.listing_title,
      senderId: r.sender_id, senderName: r.sender_name, senderEmail: r.sender_email,
    }));
  }
}
module.exports = InquiryRepository;
