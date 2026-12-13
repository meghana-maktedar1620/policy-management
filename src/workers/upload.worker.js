const path = require('path');
const { parentPort, workerData } = require('worker_threads');
require('dotenv').config({ path: path.resolve(process.cwd(), '.env') });

const xlsx = require('xlsx');
const { HTTP } = require('../config/constants');
const { connectDatabase, disconnectDatabase } = require('../config/db');
const logger = require('../utils/logger');
const { Agent, User, Account, Lob, Carrier, Policy } = require('../models');

const BATCH_SIZE = 500;
const REJECTION_SAMPLE_LIMIT = 20;

const REQUIRED_FIELDS = [
  'agent',
  'firstName',
  'email',
  'accountName',
  'categoryName',
  'companyName',
  'policyNumber',
  'policyStartDate',
  'policyEndDate',
];

const HEADER_MAP = {
  agent: 'agent',
  agentname: 'agent',
  firstname: 'firstName',
  fname: 'firstName',
  dob: 'dob',
  dateofbirth: 'dob',
  birthdate: 'dob',
  address: 'address',
  phone: 'phone',
  phonenumber: 'phone',
  state: 'state',
  zip: 'zipCode',
  zipcode: 'zipCode',
  email: 'email',
  gender: 'gender',
  sex: 'gender',
  usertype: 'userType',
  accountname: 'accountName',
  categoryname: 'categoryName',
  category: 'categoryName',
  lob: 'categoryName',
  companyname: 'companyName',
  carrier: 'companyName',
  company: 'companyName',
  policynumber: 'policyNumber',
  policyno: 'policyNumber',
  policystartdate: 'policyStartDate',
  startdate: 'policyStartDate',
  policyenddate: 'policyEndDate',
  enddate: 'policyEndDate',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Reads the first worksheet into header names and data rows.
 * @param {string} filePath
 */
function readSheet(filePath) {
  const workbook = xlsx.readFile(filePath, { raw: true });
  const sheetName = workbook.SheetNames[0];

  if (!sheetName) {
    throw uploadError('The file has no sheets');
  }

  const matrix = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName], {
    header: 1,
    defval: '',
    raw: true,
  });

  const headerRow = matrix[0] || [];
  const fields = headerRow.map((header) => HEADER_MAP[normalizeHeader(header)] || null);
  const present = new Set(fields.filter(Boolean));
  const missing = REQUIRED_FIELDS.filter((field) => !present.has(field));

  if (missing.length > 0) {
    throw uploadError(`Missing required columns: ${missing.join(', ')}`);
  }

  const rows = matrix.slice(1).filter((row) => row.some((cell) => asText(cell) !== ''));

  return { fields, rows };
}

/**
 * Splits raw rows into unique entities and a rejection list.
 * The last row wins when the same email or policy number appears twice in the file.
 * @param {{ fields: Array<string | null>, rows: unknown[][] }} sheet
 */
function partitionRows(sheet) {
  const agents = new Map();
  const users = new Map();
  const accounts = new Map();
  const lobs = new Map();
  const carriers = new Map();
  const policies = new Map();
  const rejections = [];
  let replacedPolicyRows = 0;

  sheet.rows.forEach((cells, index) => {
    const rowNumber = index + 2;
    const row = mapRow(sheet.fields, cells);
    const reason = validateRow(row);

    if (reason) {
      rejections.push({ row: rowNumber, reason });
      return;
    }

    const agentKey = normalizeKey(row.agent);
    const email = row.email.toLowerCase();
    const accountNameKey = normalizeKey(row.accountName);
    const categoryNameKey = normalizeKey(row.categoryName);
    const companyNameKey = normalizeKey(row.companyName);

    agents.set(agentKey, { name: row.agent, nameKey: agentKey });
    users.set(email, toUser(row, email));
    accounts.set(`${email}:${accountNameKey}`, {
      email,
      accountName: row.accountName,
      accountNameKey,
    });
    lobs.set(categoryNameKey, { categoryName: row.categoryName, categoryNameKey });
    carriers.set(companyNameKey, { companyName: row.companyName, companyNameKey });

    if (policies.has(row.policyNumber)) replacedPolicyRows += 1;

    policies.set(row.policyNumber, {
      policyNumber: row.policyNumber,
      policyStartDate: row.policyStartDate,
      policyEndDate: row.policyEndDate,
      email,
      agentKey,
      accountNameKey,
      categoryNameKey,
      companyNameKey,
      rowNumber,
    });
  });

  return { agents, users, accounts, lobs, carriers, policies, rejections, replacedPolicyRows };
}

/**
 * Upserts lookup data, then policies, using the ids from those upserts.
 * @param {string} filePath
 */
async function importFile(filePath) {
  const startedAt = Date.now();
  const sheet = readSheet(filePath);

  if (sheet.rows.length === 0) {
    throw uploadError('The file has no data rows');
  }

  const partitioned = partitionRows(sheet);

  const agentsCreated = await upsertByKey(Agent, 'nameKey', partitioned.agents);
  const usersCreated = await upsertByKey(User, 'email', partitioned.users);
  const categoriesCreated = await upsertByKey(Lob, 'categoryNameKey', partitioned.lobs);
  const carriersCreated = await upsertByKey(Carrier, 'companyNameKey', partitioned.carriers);

  const [agentIds, userIds, lobIds, carrierIds] = await Promise.all([
    loadIdMap(Agent, 'nameKey', [...partitioned.agents.keys()]),
    loadIdMap(User, 'email', [...partitioned.users.keys()]),
    loadIdMap(Lob, 'categoryNameKey', [...partitioned.lobs.keys()]),
    loadIdMap(Carrier, 'companyNameKey', [...partitioned.carriers.keys()]),
  ]);

  const accountWrites = buildAccounts(partitioned.accounts, userIds);
  const accountsCreated = await runBulk(Account, accountWrites.operations);
  const accountIds = await loadAccountIds(accountWrites.records);
  const policyWrites = buildPolicies(partitioned.policies, {
    agentIds,
    userIds,
    lobIds,
    carrierIds,
    accountIds,
  });

  const policiesCreated = await runBulk(Policy, policyWrites.operations);
  const failedRows = partitioned.rejections.length + policyWrites.rejections.length;

  return {
    totalRows: sheet.rows.length,
    imported: policyWrites.operations.length,
    failedRows,
    duplicatesSkipped: partitioned.replacedPolicyRows,
    durationMs: Date.now() - startedAt,
    created: {
      agents: agentsCreated,
      users: usersCreated,
      accounts: accountsCreated,
      categories: categoriesCreated,
      carriers: carriersCreated,
      policies: policiesCreated,
    },
    rejections: [...partitioned.rejections, ...policyWrites.rejections].slice(0, REJECTION_SAMPLE_LIMIT),
  };
}

/**
 * @param {import('mongoose').Model} model
 * @param {string} keyField
 * @param {Map<string, Record<string, unknown>>} items
 */
async function upsertByKey(model, keyField, items) {
  const operations = [...items.values()].map((item) => ({
    updateOne: {
      filter: { [keyField]: item[keyField] },
      update: { $set: item },
      upsert: true,
    },
  }));

  return runBulk(model, operations);
}

/**
 * @param {Map<string, { email: string, accountName: string, accountNameKey: string }>} accounts
 * @param {Map<string, import('mongoose').Types.ObjectId>} userIds
 */
function buildAccounts(accounts, userIds) {
  const operations = [];
  const records = [];

  for (const account of accounts.values()) {
    const userId = userIds.get(account.email);
    if (!userId) continue;

    operations.push({
      updateOne: {
        filter: { accountNameKey: account.accountNameKey, user: userId },
        update: {
          $set: {
            accountName: account.accountName,
            accountNameKey: account.accountNameKey,
            user: userId,
          },
        },
        upsert: true,
      },
    });
    records.push({ userId, accountNameKey: account.accountNameKey });
  }

  return { operations, records };
}

/**
 * @param {Map<string, object>} policies
 * @param {object} ids
 */
function buildPolicies(policies, ids) {
  const operations = [];
  const rejections = [];

  for (const policy of policies.values()) {
    const userId = ids.userIds.get(policy.email);
    const agentId = ids.agentIds.get(policy.agentKey);
    const categoryId = ids.lobIds.get(policy.categoryNameKey);
    const companyId = ids.carrierIds.get(policy.companyNameKey);
    const accountId = ids.accountIds.get(`${userId}:${policy.accountNameKey}`);

    if (!userId || !agentId || !categoryId || !companyId || !accountId) {
      rejections.push({ row: policy.rowNumber, reason: 'Related records could not be resolved' });
      continue;
    }

    operations.push({
      updateOne: {
        filter: { policyNumber: policy.policyNumber },
        update: {
          $set: {
            policyNumber: policy.policyNumber,
            policyStartDate: policy.policyStartDate,
            policyEndDate: policy.policyEndDate,
            category: categoryId,
            company: companyId,
            user: userId,
            agent: agentId,
            account: accountId,
          },
        },
        upsert: true,
      },
    });
  }

  return { operations, rejections };
}

/**
 * @param {import('mongoose').Model} model
 * @param {object[]} operations
 */
async function runBulk(model, operations) {
  let created = 0;

  for (let index = 0; index < operations.length; index += BATCH_SIZE) {
    const batch = operations.slice(index, index + BATCH_SIZE);
    if (batch.length === 0) continue;

    const result = await model.bulkWrite(batch, { ordered: false });
    created += result.upsertedCount || 0;
  }

  return created;
}

/**
 * @param {import('mongoose').Model} model
 * @param {string} field
 * @param {string[]} keys
 */
async function loadIdMap(model, field, keys) {
  if (keys.length === 0) return new Map();

  const docs = await model
    .find({ [field]: { $in: keys } })
    .select({ _id: 1, [field]: 1 })
    .lean();

  return new Map(docs.map((doc) => [doc[field], doc._id]));
}

/**
 * @param {{ userId: import('mongoose').Types.ObjectId, accountNameKey: string }[]} records
 */
async function loadAccountIds(records) {
  const userIds = [...new Set(records.map((record) => String(record.userId)))];
  if (userIds.length === 0) return new Map();

  const docs = await Account.find({ user: { $in: userIds } })
    .select('_id user accountNameKey')
    .lean();

  return new Map(docs.map((doc) => [`${doc.user}:${doc.accountNameKey}`, doc._id]));
}

/**
 * @param {Array<string | null>} fields
 * @param {unknown[]} cells
 */
function mapRow(fields, cells) {
  const row = {};

  fields.forEach((field, index) => {
    if (!field || row[field]) return;
    row[field] = cells[index];
  });

  return {
    agent: asText(row.agent),
    firstName: asText(row.firstName),
    dob: parseDate(row.dob),
    address: asText(row.address),
    phone: asText(row.phone),
    state: asText(row.state),
    zipCode: asText(row.zipCode),
    email: asText(row.email).toLowerCase(),
    gender: asText(row.gender),
    userType: asText(row.userType),
    accountName: asText(row.accountName),
    categoryName: asText(row.categoryName),
    companyName: asText(row.companyName),
    policyNumber: asText(row.policyNumber),
    policyStartDate: parseDate(row.policyStartDate),
    policyEndDate: parseDate(row.policyEndDate),
  };
}

/**
 * @param {ReturnType<typeof mapRow>} row
 * @returns {string | null}
 */
function validateRow(row) {
  const missing = ['agent', 'firstName', 'email', 'accountName', 'categoryName', 'companyName', 'policyNumber']
    .filter((field) => !row[field]);

  if (missing.length > 0) return `Missing ${missing.join(', ')}`;
  if (!EMAIL_PATTERN.test(row.email)) return 'Invalid email';
  if (!row.policyStartDate) return 'Invalid policy start date';
  if (!row.policyEndDate) return 'Invalid policy end date';
  if (row.policyEndDate < row.policyStartDate) return 'Policy end date is before the start date';

  return null;
}

/**
 * @param {ReturnType<typeof mapRow>} row
 * @param {string} email
 */
function toUser(row, email) {
  return {
    firstName: row.firstName,
    firstNameKey: normalizeKey(row.firstName),
    dob: row.dob,
    address: row.address,
    phone: row.phone,
    state: row.state,
    zipCode: row.zipCode,
    email,
    gender: row.gender,
    userType: row.userType,
  };
}

/**
 * Calendar dates are stored as UTC midnight so the day does not shift with the server timezone.
 * @param {unknown} value
 * @returns {Date | null}
 */
function parseDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return new Date(Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()));
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    const utc = new Date(Date.UTC(1899, 11, 30) + Math.floor(value) * 86400000);
    return Number.isNaN(utc.getTime()) ? null : utc;
  }

  if (typeof value !== 'string') return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (iso) return new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));

  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (us) return new Date(Date.UTC(Number(us[3]), Number(us[1]) - 1, Number(us[2])));

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;

  return new Date(Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()));
}

/**
 * @param {unknown} value
 */
function asText(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' && Number.isFinite(value)) return String(Math.trunc(value));
  return String(value).trim();
}

/**
 * @param {unknown} value
 */
function normalizeHeader(value) {
  return asText(value).replace(/^\ufeff/, '').toLowerCase().replace(/[\s_\-./]+/g, '');
}

/**
 * @param {string} value
 */
function normalizeKey(value) {
  return value.trim().toLowerCase();
}

/**
 * @param {string} message
 */
function uploadError(message) {
  const error = new Error(message);
  error.statusCode = HTTP.UNPROCESSABLE;
  return error;
}

async function main() {
  let payload;

  try {
    if (!workerData || !workerData.filePath) {
      throw uploadError('Upload file path is missing');
    }

    await connectDatabase();
    payload = { ok: true, result: await importFile(workerData.filePath) };
  } catch (error) {
    const operational = error.statusCode && error.statusCode < HTTP.INTERNAL;
    if (!operational) {
      logger.error('unexpected error', { source: 'upload-worker' });
    }

    payload = {
      ok: false,
      statusCode: operational ? error.statusCode : HTTP.INTERNAL,
      message: operational ? error.message : 'Upload failed',
    };
  }

  try {
    await disconnectDatabase();
  } catch (error) {
    logger.error('unexpected error', { source: 'upload-worker-disconnect' });
  }

  if (!parentPort) {
    logger.error('unexpected error', { source: 'upload-worker' });
    return;
  }

  parentPort.postMessage(payload);
}

main();
