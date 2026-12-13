const { HTTP } = require('../config/constants');
const { apiError } = require('../utils/apiError');

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function validateUpload(req, res, next) {
  if (!req.file) {
    next(apiError('File is required', HTTP.BAD_REQUEST));
    return;
  }

  if (req.file.size === 0) {
    next(apiError('The file is empty', HTTP.BAD_REQUEST));
    return;
  }

  next();
}

module.exports = { validateUpload };
