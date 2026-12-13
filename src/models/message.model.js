const mongoose = require('mongoose');
const { COLLECTIONS, SCHEDULE } = require('../config/constants');

const messageSchema = new mongoose.Schema(
  {
    message: { type: String, required: true, trim: true },
    day: { type: String, required: true, trim: true },
    time: { type: String, required: true, trim: true },
    executeAt: { type: Date, required: true },
    status: {
      type: String,
      required: true,
      enum: Object.values(SCHEDULE.STATUS),
      default: SCHEDULE.STATUS.PENDING,
    },
    executedAt: { type: Date },
  },
  { collection: COLLECTIONS.MESSAGE, timestamps: true }
);

messageSchema.index({ status: 1, executeAt: 1 });

module.exports = mongoose.model('Message', messageSchema);
