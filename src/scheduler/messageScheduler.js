const { SCHEDULE } = require('../config/constants');
const logger = require('../utils/logger');
const { Message } = require('../models');
const { deliverMessage } = require('../services/message.service');

/** Node timers cannot exceed 2^31 - 1 ms. Longer waits are re-armed when this delay ends. */
const MAX_TIMER_MS = 2147483647;

const timers = new Map();
let started = false;

/**
 * Reloads pending messages after startup and arms each one.
 * A message that became due while the process was down is completed immediately.
 */
async function start() {
  if (started) return;
  started = true;

  const pending = await Message.find({ status: SCHEDULE.STATUS.PENDING })
    .select('_id executeAt')
    .lean();

  pending.forEach(arm);
  logger.info('scheduler started', { pending: pending.length });
}

/**
 * @param {{ _id: import('mongoose').Types.ObjectId | string, executeAt: Date | string }} scheduled
 */
function arm(scheduled) {
  const id = String(scheduled._id);
  clearTimer(id);

  const delay = new Date(scheduled.executeAt).getTime() - Date.now();
  if (delay <= 0) {
    run(scheduled._id);
    return;
  }

  const wait = Math.min(delay, MAX_TIMER_MS);
  const timer = setTimeout(() => {
    timers.delete(id);

    if (delay > MAX_TIMER_MS) {
      arm(scheduled);
      return;
    }

    run(scheduled._id);
  }, wait);

  if (typeof timer.unref === 'function') timer.unref();
  timers.set(id, timer);
}

/**
 * @param {import('mongoose').Types.ObjectId | string} messageId
 */
function run(messageId) {
  deliverMessage(messageId).catch(() => {
    logger.error('unexpected error', { source: 'message-scheduler' });
  });
}

/**
 * @param {string} id
 */
function clearTimer(id) {
  const existing = timers.get(id);
  if (!existing) return;

  clearTimeout(existing);
  timers.delete(id);
}

module.exports = {
  start,
  arm,
};
