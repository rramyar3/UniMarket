// Usage:  npm run db:init            -> creates tables and categories
//         npm run db:init -- --demo  -> also adds an administrator, three students and some listings
// WARNING: this DROPS and recreates all tables.
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const config = require('../src/config');

(async () => {
  const demo = process.argv.includes('--demo');
  const db = new Pool({ connectionString: process.env.DATABASE_URL || config.databaseUrl });
  try {
    await db.query(fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8'));
    await db.query(fs.readFileSync(path.join(__dirname, '..', 'db', 'seed.sql'), 'utf8'));
    console.log('Database created, categories added.');
    if (demo) {
      const hash = await bcrypt.hash('Password1', 10);
      const add = async (role, name, email, extra = {}) => (await db.query(
        `INSERT INTO users (role, name, email, password_hash, university_id, programme)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING user_id`,
        [role, name, email, hash, extra.universityId || null, extra.programme || null])).rows[0].user_id;
      await add('administrator', 'Admin', 'admin@unimarket.test');
      const sara = await add('student', 'Sara Ahmed', 'sara@unimarket.test', { universityId: '1-24-0001', programme: 'Software Engineering' });
      const omar = await add('student', 'Omar Ali', 'omar@unimarket.test', { universityId: '1-24-0002', programme: 'Business' });
      await add('student', 'Lana Hassan', 'lana@unimarket.test', { universityId: '1-24-0003', programme: 'Architecture' });
      const cats = Object.fromEntries((await db.query('SELECT category_id, name FROM categories')).rows.map((r) => [r.name, r.category_id]));
      const list = [
        [sara, 'Calculus: Early Transcendentals (8th ed.)', 'Clean copy, a few highlights in chapters 1 to 3. Pick up on campus.', 18, 'Good', 'Textbooks', 'Available'],
        [sara, 'Casio fx-991EX calculator', 'Works perfectly, comes with the cover. Used for two semesters.', 12, 'Like new', 'Calculators', 'Available'],
        [omar, 'Desk lamp with USB port', 'Adjustable LED lamp, three brightness levels.', 8, 'Good', 'Electronics', 'Reserved'],
        [omar, 'Operating Systems Concepts (10th ed.)', 'Some pencil notes. Great for the OS course.', 20, 'Fair', 'Textbooks', 'Available'],
        [sara, 'Small bookshelf', 'Three shelves, easy to carry. Collect from the dorm.', 15, 'Good', 'Furniture', 'Sold'],
      ];
      for (const [seller, title, description, price, condition, cat, status] of list) {
        await db.query(
          `INSERT INTO listings (title, description, price, condition, status, seller_id, category_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`, [title, description, price, condition, status, seller, cats[cat]]);
      }
      console.log('Demo data added. Log in with admin@unimarket.test, sara@unimarket.test, omar@unimarket.test or lana@unimarket.test (password: Password1).');
    }
  } finally {
    await db.end();
  }
})().catch((e) => { console.error(e); process.exit(1); });
