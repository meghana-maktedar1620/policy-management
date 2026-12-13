const mongoose = require('mongoose');
const { COLLECTIONS } = require('../config/constants');

const policySchema = new mongoose.Schema(
  {
    policyNumber: { type: String, required: true, unique: true, trim: true },
    policyStartDate: { type: Date, required: true },
    policyEndDate: { type: Date, required: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Lob', required: true },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Carrier', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    agent: { type: mongoose.Schema.Types.ObjectId, ref: 'Agent', required: true },
    account: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true },
  },
  { collection: COLLECTIONS.POLICY, timestamps: true }
);

policySchema.index({ user: 1 });

module.exports = mongoose.model('Policy', policySchema);
