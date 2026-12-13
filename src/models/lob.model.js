const mongoose = require('mongoose');
const { COLLECTIONS } = require('../config/constants');

const lobSchema = new mongoose.Schema(
  {
    categoryName: { type: String, required: true, trim: true },
    categoryNameKey: { type: String, required: true, unique: true },
  },
  { collection: COLLECTIONS.LOB, timestamps: true }
);

module.exports = mongoose.model('Lob', lobSchema);
