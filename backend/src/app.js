const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const UserRepository = require('./repositories/UserRepository');
const CategoryRepository = require('./repositories/CategoryRepository');
const ListingRepository = require('./repositories/ListingRepository');
const InquiryRepository = require('./repositories/InquiryRepository');
const ReportRepository = require('./repositories/ReportRepository');
const AccountService = require('./services/AccountService');
const ListingService = require('./services/ListingService');
const InquiryService = require('./services/InquiryService');
const ModerationService = require('./services/ModerationService');
const AccountController = require('./controllers/AccountController');
const ListingController = require('./controllers/ListingController');
const InquiryController = require('./controllers/InquiryController');
const ModerationController = require('./controllers/ModerationController');
const authMiddleware = require('./middleware/auth');
const buildRoutes = require('./routes');
const { HttpError } = require('./errors');

/**
 * Composition root: this is the only place where layers are connected.
 * controllers -> services -> repositories -> database
 */
function createApp({ db, config }) {
  const userRepo = new UserRepository(db);
  const categoryRepo = new CategoryRepository(db);
  const listingRepo = new ListingRepository(db);
  const inquiryRepo = new InquiryRepository(db);
  const reportRepo = new ReportRepository(db);

  const accountService = new AccountService(userRepo, listingRepo, config);
  const listingService = new ListingService(listingRepo, categoryRepo);
  const inquiryService = new InquiryService(inquiryRepo, listingRepo);
  const moderationService = new ModerationService(reportRepo, listingRepo, userRepo);

  const app = express();
  app.use(helmet());
  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', authMiddleware(accountService));
  app.use('/api', buildRoutes({
    account: new AccountController(accountService),
    listing: new ListingController(listingService),
    inquiry: new InquiryController(inquiryService),
    moderation: new ModerationController(moderationService),
  }));
  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Not found.')));

  // Serve the built React app when it exists (production build).
  const dist = path.join(__dirname, '..', '..', 'frontend', 'dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message, ...(err.errors ? { errors: err.errors } : {}) });
    }
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'The request body is not valid JSON.' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on our side.' });
  });
  return app;
}
module.exports = { createApp };
