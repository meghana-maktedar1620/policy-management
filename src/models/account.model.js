const mongoose = require('mongoose');
const { COLLECTIONS } = require('../config/constants');

const accountSchema = new mongoose.Schema(
  {
    accountName: { type: String, required: true, trim: true },
    accountNameKey: { type: String, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { collection: COLLECTIONS.ACCOUNT, timestamps: true }
);

accountSchema.index({ accountNameKey: 1, user: 1 }, { unique: true });

module.exports = mongoose.model('Account', accountSchema);
