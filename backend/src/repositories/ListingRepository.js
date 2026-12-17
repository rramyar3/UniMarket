const { Listing } = require('../entities/Listing');

// A listing as the screens need it (adds seller and category names).
const toView = (r) => ({
  listingId: r.listing_id, title: r.title, description: r.description, price: Number(r.price),
  condition: r.condition, imageRef: r.image_ref, status: r.status,
  sellerId: r.seller_id, sellerName: r.seller_name, categoryId: r.category_id, categoryName: r.category_name,
  createdAt: r.created_at,
});

const VIEW_SELECT = `
  SELECT l.*, u.name AS seller_name, c.name AS category_name
  FROM listings l
  JOIN users u ON u.user_id = l.seller_id
  JOIN categories c ON c.category_id = l.category_id`;

class ListingRepository {
  constructor(db) { this.db = db; }

  /** Insert a new listing or update an existing one. Returns the listingId. */
  async save(listing) {
    if (listing.listingId == null) {
      const { rows } = await this.db.query(
        `INSERT INTO listings (title, description, price, condition, image_ref, status, seller_id, category_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING listing_id`,
        [listing.title, listing.description, listing.price, listing.condition, listing.imageRef,
         listing.status, listing.sellerId, listing.categoryId]);
      listing.listingId = rows[0].listing_id;
    } else {
      await this.db.query(
        `UPDATE listings SET title = $1, description = $2, price = $3, condition = $4, image_ref = $5,
                status = $6, category_id = $7, updated_at = now()
         WHERE listing_id = $8`,
        [listing.title, listing.description, listing.price, listing.condition, listing.imageRef,
         listing.status, listing.categoryId, listing.listingId]);
    }
    return listing.listingId;
  }

  async findById(id) {
    const { rows } = await this.db.query('SELECT * FROM listings WHERE listing_id = $1', [id]);
    return rows[0] ? Listing.fromRow(rows[0]) : null;
  }

  async findDetails(id) {
    const { rows } = await this.db.query(`${VIEW_SELECT} WHERE l.listing_id = $1`, [id]);
    return rows[0] ? toView(rows[0]) : null;
  }

  /** Active listings (Available or Reserved) matching the criteria, newest first (US-04). */
  async findActive({ q, categoryId, minPrice, maxPrice }) {
    const where = [`l.status IN ('Available', 'Reserved')`];
    const params = [];
    if (q) {
      params.push(`%${q.replace(/[\\%_]/g, (m) => '\\' + m)}%`);
      where.push(`(l.title ILIKE $${params.length} OR l.description ILIKE $${params.length})`);
    }
    if (categoryId != null) { params.push(categoryId); where.push(`l.category_id = $${params.length}`); }
    if (minPrice != null)   { params.push(minPrice);   where.push(`l.price >= $${params.length}`); }
    if (maxPrice != null)   { params.push(maxPrice);   where.push(`l.price <= $${params.length}`); }
    const { rows } = await this.db.query(
      `${VIEW_SELECT} WHERE ${where.join(' AND ')} ORDER BY l.created_at DESC, l.listing_id DESC LIMIT 100`, params);
    return rows.map(toView);
  }

  /** A seller's own listings (US-12). Removed and archived ones are not shown. */
  async findBySeller(sellerId) {
    const { rows } = await this.db.query(
      `${VIEW_SELECT} WHERE l.seller_id = $1 AND l.status IN ('Available', 'Reserved', 'Sold')
       ORDER BY l.created_at DESC, l.listing_id DESC`, [sellerId]);
    return rows.map(toView);
  }

  /** Active listings of one seller as entities (used when an account deletion is requested). */
  async findActiveEntitiesBySeller(sellerId) {
    const { rows } = await this.db.query(
      `SELECT * FROM listings WHERE seller_id = $1 AND status IN ('Available', 'Reserved')`, [sellerId]);
    return rows.map(Listing.fromRow);
  }
}
module.exports = ListingRepository;
