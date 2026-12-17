const BaseController = require('./BaseController');

class ModerationController extends BaseController {
  constructor(moderationService) {
    super();
    this.moderationService = moderationService;
  }
  reportListing = async (req, res) => {
    const reporterId = this.identifyUser(req);
    res.status(201).json(await this.moderationService.reportListing(this.id(req), reporterId, (req.body || {}).reason));
  };
  reviewReports = async (req, res) => {
    const adminId = this.identifyUser(req);
    res.json({ reports: await this.moderationService.reviewReports(adminId) });
  };
  hideListing = async (req, res) => {
    const adminId = this.identifyUser(req);
    await this.moderationService.hideListing(this.id(req), adminId);
    res.status(204).end();
  };
  dismissReport = async (req, res) => {
    const adminId = this.identifyUser(req);
    await this.moderationService.dismissReport(this.id(req), adminId);
    res.status(204).end();
  };
}
module.exports = ModerationController;
