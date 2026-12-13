const { HTTP } = require('../config/constants');
const logger = require('../utils/logger');
const { sendFailure } = require('../utils/apiResponse');

const uploadMaxFileSizeMb = Number(process.env.UPLOAD_MAX_FILE_SIZE_MB) || 20;

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
function notFound(req, res) {
  sendFailure(res, HTTP.NOT_FOUND, 'Route not found');
}

/**
 * Last middleware. Client messages come only from operational errors.
 * @param {Error & { statusCode?: number, expose?: boolean, code?: string, type?: string }} error
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error.type === 'entity.parse.failed') {
    sendFailure(res, HTTP.BAD_REQUEST, 'Validation failed', ['Request body must be valid JSON']);
    return;
  }

  if (error.code === 'LIMIT_FILE_SIZE') {
    sendFailure(res, HTTP.BAD_REQUEST, 'Validation failed', [`File must be ${uploadMaxFileSizeMb}MB or smaller`]);
    return;
  }

  const statusCode = error.statusCode || HTTP.INTERNAL;
  const safeToExpose = error.expose === true && statusCode < HTTP.INTERNAL;

  if (!safeToExpose) {
    logger.error('unexpected error', { source: 'http', statusCode });
    sendFailure(res, statusCode, 'Something went wrong');
    return;
  }

  if (error.validation) {
    sendFailure(res, statusCode, 'Validation failed', [error.message]);
    return;
  }

  sendFailure(res, statusCode, error.message);
}

module.exports = {
  notFound,
  errorHandler,
};
