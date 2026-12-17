const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { HttpError, ValidationError } = require('../errors');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Business layer for accounts: registration, login, authentication and deletion requests. */
class AccountService {
  constructor(userRepo, listingRepo, config) {
    this.userRepo = userRepo;
    this.listingRepo = listingRepo;
    this.config = config;
  }

  async register({ name, email, password, universityId, programme }) {
    const errors = {};
    name = (name || '').trim();
    email = (email || '').trim().toLowerCase();
    if (name.length < 2 || name.length > 100) errors.name = 'Enter your name (2 to 100 characters).';
    if (!EMAIL_RE.test(email)) errors.email = 'Enter a valid email address.';
    else if (this.config.emailDomain && !email.endsWith('@' + this.config.emailDomain)) {
      errors.email = `Use your university email (@${this.config.emailDomain}).`;
    }
    if (typeof password !== 'string' || password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      errors.password = 'Use at least 8 characters with a letter and a number.';
    }
    if (Object.keys(errors).length) throw new ValidationError(errors);

    if (await this.userRepo.findByEmail(email)) {
      throw new HttpError(409, 'That email is already registered.', { email: 'That email is already registered.' });
    }
    const passwordHash = await bcrypt.hash(password, this.config.bcryptRounds); // NFR-02: hashed, never stored as text
    const user = await this.userRepo.createStudent({
      name, email, passwordHash,
      universityId: (universityId || '').trim() || null,
      programme: (programme || '').trim() || null,
    });
    return this.#publicUser(user);
  }

  async login({ email, password }) {
    const user = await this.userRepo.findByEmail((email || '').trim().toLowerCase());
    // Same message whether the email or the password is wrong, so it does not reveal which one was.
    const bad = new HttpError(401, 'Email or password is incorrect.');
    if (!user || typeof password !== 'string') throw bad;
    if (!(await bcrypt.compare(password, user.passwordHash))) throw bad;
    if (user.deletionRequestedAt) throw new HttpError(403, 'This account has a pending deletion request.');
    if (user.role === 'administrator' && !user.active) throw new HttpError(403, 'This administrator account is switched off.');
    const token = jwt.sign({ sub: user.userId, role: user.role }, this.config.jwtSecret,
      { expiresIn: this.config.jwtExpiresIn });
    return { token, user: this.#publicUser(user) };
  }

  /** Turns a token into the logged-in user, or null if it is missing, invalid or the account is gone. */
  async authenticate(token) {
    if (!token) return null;
    try {
      const payload = jwt.verify(token, this.config.jwtSecret);
      const user = await this.userRepo.findById(payload.sub);
      if (!user || user.deletionRequestedAt) return null;
      return this.#publicUser(user);
    } catch {
      return null;
    }
  }

  /** NFR-06 / US-13: record the request, hide the student's live listings. */
  async requestDeletion(userId, password) {
    const user = await this.userRepo.findById(userId);
    if (!user || user.role !== 'student') throw new HttpError(403, 'Only students can request account deletion.');
    if (typeof password !== 'string' || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new ValidationError({ password: 'That password is not correct.' }, 'Password confirmation failed.');
    }
    for (const listing of await this.listingRepo.findActiveEntitiesBySeller(userId)) {
      listing.withdraw();
      await this.listingRepo.save(listing);
    }
    await this.userRepo.markDeletionRequested(userId);
  }

  #publicUser(u) {
    return { userId: u.userId, role: u.role, name: u.name, email: u.email };
  }
}
module.exports = AccountService;
