const BaseController = require('./BaseController');

class InquiryController extends BaseController {
  constructor(inquiryService) {
    super();
    this.inquiryService = inquiryService;
  }
  sendInquiry = async (req, res) => {
    const senderId = this.identifyUser(req);
    res.status(201).json(await this.inquiryService.sendInquiry(this.id(req), senderId, (req.body || {}).message));
  };
  received = async (req, res) => {
    const sellerId = this.identifyUser(req);
    res.json({ inquiries: await this.inquiryService.getReceived(sellerId) });
  };
}
module.exports = InquiryController;
