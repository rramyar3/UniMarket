const express = require('express');

// Express 4 does not catch errors from async handlers by itself, so every handler is wrapped.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = ({ account, listing, inquiry, moderation }) => {
  const r = express.Router();

  r.post('/auth/register', wrap(account.register));
  r.post('/auth/login', wrap(account.login));
  r.post('/auth/logout', wrap(account.logout));
  r.get('/auth/me', wrap(account.me));
  r.post('/account/deletion-request', wrap(account.requestDeletion));

  r.get('/categories', wrap(listing.categories));
  r.get('/listings', wrap(listing.searchListings));
  r.post('/listings', wrap(listing.createListing));
  r.get('/listings/mine', wrap(listing.myListings));          // must come before /listings/:id
  r.get('/listings/:id', wrap(listing.getListing));
  r.put('/listings/:id', wrap(listing.updateListing));
  r.delete('/listings/:id', wrap(listing.removeListing));
  r.patch('/listings/:id/status', wrap(listing.updateStatus));

  r.post('/listings/:id/inquiries', wrap(inquiry.sendInquiry));
  r.get('/inquiries/received', wrap(inquiry.received));

  r.post('/listings/:id/reports', wrap(moderation.reportListing));
  r.get('/admin/reports', wrap(moderation.reviewReports));
  r.post('/admin/reports/:id/hide', wrap(moderation.hideListing));
  r.post('/admin/reports/:id/dismiss', wrap(moderation.dismissReport));

  return r;
};
