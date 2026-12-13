/**
 * @param {import('express').Response} res
 * @param {number} statusCode
 * @param {string} message
 * @param {unknown} data
 */
function sendSuccess(res, statusCode, message, data) {
  res.status(statusCode).json({ success: true, message, data });
}

/**
 * @param {import('express').Response} res
 * @param {number} statusCode
 * @param {string} message
 * @param {string[]} [errors]
 */
function sendFailure(res, statusCode, message, errors) {
  const body = { success: false, message };
  if (errors && errors.length > 0) body.errors = errors;
  res.status(statusCode).json(body);
}

module.exports = {
  sendSuccess,
  sendFailure,
};
