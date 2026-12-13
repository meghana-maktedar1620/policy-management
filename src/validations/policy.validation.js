const { HTTP, LIMITS } = require('../config/constants');
const { apiError } = require('../utils/apiError');

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function validateSearch(req, res, next) {
  const username = req.query.username;

  if (typeof username !== 'string' || username.trim() === '') {
    next(apiError('Username is required', HTTP.BAD_REQUEST));
    return;
  }

  if (username.trim().length > LIMITS.USERNAME_MAX_LENGTH) {
    next(apiError(`Username must be ${LIMITS.USERNAME_MAX_LENGTH} characters or fewer`, HTTP.BAD_REQUEST));
    return;
  }

  next();
}

module.exports = { validateSearch };
