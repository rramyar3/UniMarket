/** If a valid "Authorization: Bearer <token>" header is present, req.auth becomes the logged-in user. */
module.exports = (accountService) => async (req, _res, next) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    req.auth = await accountService.authenticate(token);
    next();
  } catch (e) {
    next(e);
  }
};
