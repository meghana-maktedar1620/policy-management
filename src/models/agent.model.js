const mongoose = require('mongoose');
const { COLLECTIONS } = require('../config/constants');

const agentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    nameKey: { type: String, required: true, unique: true },
  },
  { collection: COLLECTIONS.AGENT, timestamps: true }
);

module.exports = mongoose.model('Agent', agentSchema);
