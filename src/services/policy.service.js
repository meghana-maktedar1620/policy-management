const { COLLECTIONS, HTTP, LIMITS } = require('../config/constants');
const { apiError } = require('../utils/apiError');
const { User, Policy } = require('../models');

/**
 * Returns every policy for users whose username matches.
 * Matching is case-insensitive and uses the `firstNameKey` index.
 * @param {string} username
 */
async function findPoliciesByUsername(username) {
  const firstNameKey = normalizeUsername(username);
  const users = await User.find({ firstNameKey })
    .select('firstName email dob address phone state zipCode gender userType')
    .lean();

  if (users.length === 0) {
    throw apiError('User not found', HTTP.NOT_FOUND);
  }

  const policies = await Policy.aggregate([
    { $match: { user: { $in: users.map((user) => user._id) } } },
    ...relatedLookups(),
    { $project: policyProjection() },
  ]);

  const policiesByUser = indexByUser(policies);

  return {
    matchCount: users.length,
    results: users.map((user) => {
      const userPolicies = policiesByUser.get(String(user._id)) || [];

      return {
        user: toUserInfo(user),
        policyCount: userPolicies.length,
        policies: userPolicies,
      };
    }),
  };
}

/**
 * One row per user who has at least one policy, with the policy count and the policy list.
 * Category and carrier names are resolved inside the same aggregation, not with per-policy queries.
 */
async function aggregatePoliciesByUser() {
  return Policy.aggregate([
    ...relatedLookups(),
    {
      $group: {
        _id: '$user',
        policyCount: { $sum: 1 },
        policies: { $push: policyFields() },
      },
    },
    {
      $lookup: {
        from: COLLECTIONS.USER,
        localField: '_id',
        foreignField: '_id',
        as: 'user',
      },
    },
    { $unwind: '$user' },
    {
      $project: {
        _id: 0,
        user: {
          id: '$user._id',
          firstName: '$user.firstName',
          email: '$user.email',
          dob: '$user.dob',
          address: '$user.address',
          phone: '$user.phone',
          state: '$user.state',
          zipCode: '$user.zipCode',
          gender: '$user.gender',
          userType: '$user.userType',
        },
        policyCount: 1,
        policies: 1,
      },
    },
    { $sort: { 'user.firstName': 1, 'user.email': 1 } },
  ]);
}

/**
 * @returns {object[]}
 */
function relatedLookups() {
  return [
    lookup(COLLECTIONS.LOB, 'category', 'categoryName'),
    lookup(COLLECTIONS.CARRIER, 'company', 'companyName'),
    lookup(COLLECTIONS.AGENT, 'agent', 'name'),
    lookup(COLLECTIONS.ACCOUNT, 'account', 'accountName'),
    { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
    { $unwind: { path: '$company', preserveNullAndEmptyArrays: true } },
    { $unwind: { path: '$agent', preserveNullAndEmptyArrays: true } },
    { $unwind: { path: '$account', preserveNullAndEmptyArrays: true } },
  ];
}

/**
 * @param {string} from
 * @param {string} localField
 * @param {string} nameField
 */
function lookup(from, localField, nameField) {
  return {
    $lookup: {
      from,
      localField,
      foreignField: '_id',
      pipeline: [{ $project: { _id: 0, [nameField]: 1 } }],
      as: localField,
    },
  };
}

/**
 * @returns {object}
 */
function policyProjection() {
  return {
    _id: 0,
    user: 1,
    ...policyFields(),
  };
}

/**
 * Fields shared by the search result and the per-user aggregate.
 * @returns {object}
 */
function policyFields() {
  return {
    policyNumber: '$policyNumber',
    policyStartDate: '$policyStartDate',
    policyEndDate: '$policyEndDate',
    categoryName: '$category.categoryName',
    companyName: '$company.companyName',
    agentName: '$agent.name',
    accountName: '$account.accountName',
  };
}

/**
 * @param {object[]} policies
 */
function indexByUser(policies) {
  const byUser = new Map();

  for (const policy of policies) {
    const key = String(policy.user);
    const info = {
      policyNumber: policy.policyNumber,
      policyStartDate: policy.policyStartDate,
      policyEndDate: policy.policyEndDate,
      categoryName: policy.categoryName,
      companyName: policy.companyName,
      agentName: policy.agentName,
      accountName: policy.accountName,
    };
    const existing = byUser.get(key);

    if (existing) existing.push(info);
    else byUser.set(key, [info]);
  }

  return byUser;
}

/**
 * @param {object} user
 */
function toUserInfo(user) {
  return {
    id: user._id,
    firstName: user.firstName,
    email: user.email,
    dob: user.dob,
    address: user.address,
    phone: user.phone,
    state: user.state,
    zipCode: user.zipCode,
    gender: user.gender,
    userType: user.userType,
  };
}

/**
 * @param {string} username
 */
function normalizeUsername(username) {
  if (typeof username !== 'string' || username.trim() === '') {
    throw apiError('Username is required', HTTP.BAD_REQUEST);
  }

  const trimmed = username.trim();
  if (trimmed.length > LIMITS.USERNAME_MAX_LENGTH) {
    throw apiError(`Username must be ${LIMITS.USERNAME_MAX_LENGTH} characters or fewer`, HTTP.BAD_REQUEST);
  }

  return trimmed.toLowerCase();
}

module.exports = {
  findPoliciesByUsername,
  aggregatePoliciesByUser,
};
