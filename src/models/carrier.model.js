const mongoose = require('mongoose');
const { COLLECTIONS } = require('../config/constants');

const carrierSchema = new mongoose.Schema(
  {
    companyName: { type: String, required: true, trim: true },
    companyNameKey: { type: String, required: true, unique: true },
  },
  { collection: COLLECTIONS.CARRIER, timestamps: true }
);

module.exports = mongoose.model('Carrier', carrierSchema);
