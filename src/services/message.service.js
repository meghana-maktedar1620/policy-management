const { HTTP, LIMITS, SCHEDULE } = require('../config/constants');
const { apiError } = require('../utils/apiError');
const { Message } = require('../models');

const WEEKDAYS = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

/**
 * Saves one pending message and arms it.
 * The same document is marked completed when `executeAt` is reached, including after a restart.
 * Day is `YYYY-MM-DD`, `DD-MM-YYYY`, or a weekday name. Time is 24-hour `HH:mm` in server local time.
 * @param {{ message: unknown, day: unknown, time: unknown }} input
 */
async function scheduleMessage(input) {
  const message = validateMessage(input.message);
  const day = requireText(input.day, 'Day');
  const time = requireText(input.time, 'Time');
  const executeAt = parseExecuteAt(day, time);
  const scheduled = await Message.create({
    message,
    day,
    time: formatTime(time),
    executeAt,
  });

  require('../scheduler/messageScheduler').arm(scheduled);

  return {
    id: scheduled._id,
    message: scheduled.message,
    day: scheduled.day,
    time: scheduled.time,
    executeAt: scheduled.executeAt,
    status: scheduled.status,
  };
}

/**
 * Marks a pending message completed. A second run matches nothing, so it is safe to retry.
 * @param {import('mongoose').Types.ObjectId | string} messageId
 */
async function deliverMessage(messageId) {
  await Message.updateOne(
    { _id: messageId, status: SCHEDULE.STATUS.PENDING },
    { $set: { status: SCHEDULE.STATUS.COMPLETED, executedAt: new Date() } }
  );
}

/**
 * @param {unknown} value
 */
function validateMessage(value) {
  const message = requireText(value, 'Message');

  if (message.length > LIMITS.MESSAGE_MAX_LENGTH) {
    throw apiError(`Message must be ${LIMITS.MESSAGE_MAX_LENGTH} characters or fewer`, HTTP.BAD_REQUEST);
  }

  return message;
}

/**
 * @param {unknown} value
 * @param {string} label
 */
function requireText(value, label) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw apiError(`${label} is required`, HTTP.BAD_REQUEST);
  }

  return value.trim();
}

/**
 * @param {string} day
 * @param {string} time
 * @returns {Date}
 */
function parseExecuteAt(day, time) {
  const clock = parseClock(time);
  const weekday = WEEKDAYS[day.toLowerCase()];

  if (weekday !== undefined) {
    return nextWeekday(weekday, clock);
  }

  const calendar = parseCalendarDay(day);
  if (!calendar) {
    throw apiError('Day must be YYYY-MM-DD, DD-MM-YYYY, or a weekday name', HTTP.BAD_REQUEST);
  }

  const executeAt = new Date(calendar.year, calendar.month, calendar.day, clock.hours, clock.minutes, clock.seconds, 0);

  if (executeAt.getTime() <= Date.now()) {
    throw apiError('Scheduled time must be in the future', HTTP.BAD_REQUEST);
  }

  return executeAt;
}

/**
 * @param {string} time
 */
function parseClock(time) {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(time);

  if (!match) {
    throw apiError('Time must be HH:mm', HTTP.BAD_REQUEST);
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3] || 0);

  if (hours > 23 || minutes > 59 || seconds > 59) {
    throw apiError('Time must be HH:mm', HTTP.BAD_REQUEST);
  }

  return { hours, minutes, seconds };
}

/**
 * @param {string} time
 */
function formatTime(time) {
  const clock = parseClock(time);
  return [clock.hours, clock.minutes, clock.seconds].map((part) => String(part).padStart(2, '0')).join(':');
}

/**
 * Today when that weekday's time is still ahead, otherwise the same weekday next week.
 * @param {number} weekday
 * @param {{ hours: number, minutes: number, seconds: number }} clock
 */
function nextWeekday(weekday, clock) {
  const now = new Date();
  const executeAt = new Date(now);
  executeAt.setHours(clock.hours, clock.minutes, clock.seconds, 0);

  const daysAhead = (weekday - executeAt.getDay() + 7) % 7;
  executeAt.setDate(executeAt.getDate() + daysAhead);

  if (executeAt.getTime() <= now.getTime()) {
    executeAt.setDate(executeAt.getDate() + 7);
  }

  return executeAt;
}

/**
 * @param {string} day
 * @returns {{ year: number, month: number, day: number } | null}
 */
function parseCalendarDay(day) {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (iso) return validDate(iso[1], iso[2], iso[3]);

  const local = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(day);
  if (local) return validDate(local[3], local[2], local[1]);

  return null;
}

/**
 * @param {string} year
 * @param {string} month
 * @param {string} day
 */
function validDate(year, month, day) {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  const check = new Date(Date.UTC(y, m - 1, d));

  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
    return null;
  }

  return { year: y, month: m - 1, day: d };
}

/**
 * @returns {Promise<{ pending: object[], executed: object[] }>}
 */
async function listMessages() {
  const rows = await Message.find()
    .select('message day time executeAt status executedAt')
    .sort({ executeAt: 1 })
    .lean();

  return {
    pending: rows.filter((row) => row.status === SCHEDULE.STATUS.PENDING),
    executed: rows.filter((row) => row.status === SCHEDULE.STATUS.COMPLETED),
  };
}

module.exports = {
  scheduleMessage,
  deliverMessage,
  listMessages,
};
