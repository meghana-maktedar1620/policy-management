const express = require('express');
const upload = require('../middleware/upload');
const { validateUpload } = require('../validations/upload.validation');
const { validateSearch } = require('../validations/policy.validation');
const { validateSchedule } = require('../validations/message.validation');
const { asyncHandler } = require('../utils/asyncHandler');
const { uploadPolicies } = require('../controllers/upload.controller');
const { searchPolicies, aggregatePolicies } = require('../controllers/policy.controller');
const { createScheduledMessage, getMessages } = require('../controllers/message.controller');

const router = express.Router();

router.post('/policies/upload', upload, validateUpload, asyncHandler(uploadPolicies));
router.get('/policies/search', validateSearch, asyncHandler(searchPolicies));
router.get('/policies/aggregate', asyncHandler(aggregatePolicies));
router.get('/messages', asyncHandler(getMessages));
router.post('/messages', validateSchedule, asyncHandler(createScheduledMessage));

module.exports = router;
