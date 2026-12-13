const { HTTP } = require('../config/constants');
const { sendSuccess } = require('../utils/apiResponse');
const { importPolicies } = require('../services/upload.service');

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
async function uploadPolicies(req, res) {
  const result = await importPolicies(req.file.path);
  sendSuccess(res, HTTP.OK, 'Policies imported', result);
}

module.exports = { uploadPolicies };
