const { HTTP } = require('../config/constants');
const { sendSuccess } = require('../utils/apiResponse');
const { findPoliciesByUsername, aggregatePoliciesByUser } = require('../services/policy.service');

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
async function searchPolicies(req, res) {
  const result = await findPoliciesByUsername(req.query.username);
  sendSuccess(res, HTTP.OK, 'Policies fetched', result);
}

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
async function aggregatePolicies(req, res) {
  const result = await aggregatePoliciesByUser();
  sendSuccess(res, HTTP.OK, 'Policies aggregated', result);
}

module.exports = {
  searchPolicies,
  aggregatePolicies,
};
