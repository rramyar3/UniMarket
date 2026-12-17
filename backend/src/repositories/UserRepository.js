// Data access layer: SQL lives here and nowhere else. No business rules.
const toUser = (r) => r && ({
  userId: r.user_id, role: r.role, name: r.name, email: r.email, passwordHash: r.password_hash,
  universityId: r.university_id, programme: r.programme,
  deletionRequestedAt: r.deletion_requested_at, active: r.active,
});

class UserRepository {
  constructor(db) { this.db = db; }

  async createStudent({ name, email, passwordHash, universityId = null, programme = null }) {
    const { rows } = await this.db.query(
      `INSERT INTO users (role, name, email, password_hash, university_id, programme)
       VALUES ('student', $1, $2, $3, $4, $5) RETURNING *`,
      [name, email, passwordHash, universityId, programme]);
    return toUser(rows[0]);
  }

  async createAdministrator({ name, email, passwordHash }) {
    const { rows } = await this.db.query(
      `INSERT INTO users (role, name, email, password_hash) VALUES ('administrator', $1, $2, $3) RETURNING *`,
      [name, email, passwordHash]);
    return toUser(rows[0]);
  }

  async findByEmail(email) {
    const { rows } = await this.db.query('SELECT * FROM users WHERE email = $1', [email]);
    return toUser(rows[0]);
  }

  async findById(userId) {
    const { rows } = await this.db.query('SELECT * FROM users WHERE user_id = $1', [userId]);
    return toUser(rows[0]);
  }

  async markDeletionRequested(userId) {
    await this.db.query('UPDATE users SET deletion_requested_at = now() WHERE user_id = $1', [userId]);
  }
}
module.exports = UserRepository;
