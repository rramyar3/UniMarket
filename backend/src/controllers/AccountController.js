const BaseController = require('./BaseController');

class AccountController extends BaseController {
  constructor(accountService) {
    super();
    this.accountService = accountService;
  }
  register = async (req, res) => res.status(201).json({ user: await this.accountService.register(req.body || {}) });
  login = async (req, res) => res.json(await this.accountService.login(req.body || {}));
  /** Tokens are stateless, so logging out is the client throwing its token away. */
  logout = async (_req, res) => res.status(204).end();
  me = async (req, res) => { this.identifyUser(req); res.json({ user: req.auth }); };
  requestDeletion = async (req, res) => {
    const userId = this.identifyUser(req);
    await this.accountService.requestDeletion(userId, (req.body || {}).password);
    res.status(204).end();
  };
}
module.exports = AccountController;
