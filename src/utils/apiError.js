const { HTTP } = require('../config/constants');

/**
 * Builds an Error the HTTP layer can turn into a JSON response.
 * `expose` is false for 500s so internal messages never leave the server.
 * @param {string} message
 * @param {number} [statusCode]
 */
function apiError(message, statusCode = HTTP.INTERNAL) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.expose = statusCode < HTTP.INTERNAL;
  error.validation = statusCode === HTTP.BAD_REQUEST || statusCode === HTTP.UNPROCESSABLE;
  return error;
}

module.exports = { apiError };
