const mongoose = require('mongoose');
const { COLLECTIONS } = require('../config/constants');

const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true },
    firstNameKey: { type: String, required: true },
    dob: { type: Date },
    address: { type: String, trim: true },
    phone: { type: String, trim: true },
    state: { type: String, trim: true },
    zipCode: { type: String, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    gender: { type: String, trim: true },
    userType: { type: String, trim: true },
  },
  { collection: COLLECTIONS.USER, timestamps: true }
);

userSchema.index({ firstNameKey: 1 });

module.exports = mongoose.model('User', userSchema);
