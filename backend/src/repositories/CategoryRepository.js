class CategoryRepository {
  constructor(db) { this.db = db; }
  async findAll() {
    const { rows } = await this.db.query('SELECT category_id, name FROM categories ORDER BY name');
    return rows.map((r) => ({ categoryId: r.category_id, name: r.name }));
  }
  async exists(categoryId) {
    const { rows } = await this.db.query('SELECT 1 FROM categories WHERE category_id = $1', [categoryId]);
    return rows.length > 0;
  }
}
module.exports = CategoryRepository;
