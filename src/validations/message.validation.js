const { HTTP } = require('../config/constants');
const { apiError } = require('../utils/apiError');

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function validateSchedule(req, res, next) {
  const body = req.body || {};
  const missing = ['message', 'day', 'time'].filter((field) => {
    return typeof body[field] !== 'string' || body[field].trim() === '';
  });

  if (missing.length > 0) {
    next(apiError(`${label(missing[0])} is required`, HTTP.BAD_REQUEST));
    return;
  }

  next();
}

/**
 * @param {string} field
 */
function label(field) {
  if (field === 'message') return 'Message';
  if (field === 'day') return 'Day';
  return 'Time';
}

module.exports = { validateSchedule };
