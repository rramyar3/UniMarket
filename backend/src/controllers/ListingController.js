const BaseController = require('./BaseController');

class ListingController extends BaseController {
  constructor(listingService) {
    super();
    this.listingService = listingService;
  }

  // SD-1
  createListing = async (req, res) => {
    const sellerId = this.identifyUser(req);
    const result = await this.listingService.createListing(req.body || {}, sellerId);
    res.status(201).json(result);
  };

  // SD-2
  searchListings = async (req, res) => {
    this.identifyUser(req); // browsing needs a login (university audience only)
    res.json({ listings: await this.listingService.searchListings(req.query) });
  };

  // SD-3
  updateStatus = async (req, res) => {
    const userId = this.identifyUser(req);
    const listing = await this.listingService.updateStatus(this.id(req), (req.body || {}).status, userId);
    res.json({ listing });
  };

  getListing = async (req, res) => {
    this.identifyUser(req);
    res.json({ listing: await this.listingService.getListing(this.id(req)) });
  };

  updateListing = async (req, res) => {
    const userId = this.identifyUser(req);
    res.json({ listing: await this.listingService.updateListing(this.id(req), req.body || {}, userId) });
  };

  removeListing = async (req, res) => {
    const userId = this.identifyUser(req);
    await this.listingService.removeListing(this.id(req), userId);
    res.status(204).end();
  };

  myListings = async (req, res) => {
    const userId = this.identifyUser(req);
    res.json({ listings: await this.listingService.getMyListings(userId) });
  };

  categories = async (req, res) => {
    this.identifyUser(req);
    res.json({ categories: await this.listingService.getCategories() });
  };
}
module.exports = ListingController;
