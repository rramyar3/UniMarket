// Errors that the API turns into HTTP responses. The numbers match the sequence diagrams:
// 400 validation, 401 not logged in, 403 not allowed, 404 not found, 409 conflict / invalid transition.
class HttpError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    if (errors) this.errors = errors;
  }
}
class ValidationError extends HttpError {
  constructor(errors, message = 'Some fields need fixing.') {
    super(400, message, errors);
  }
}
class InvalidTransitionError extends HttpError {
  constructor(message) {
    super(409, message);
  }
}
module.exports = { HttpError, ValidationError, InvalidTransitionError };
