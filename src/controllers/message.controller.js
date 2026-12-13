const { HTTP } = require('../config/constants');
const { sendSuccess } = require('../utils/apiResponse');
const { scheduleMessage, listMessages } = require('../services/message.service');

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
async function createScheduledMessage(req, res) {
  const job = await scheduleMessage(req.body);
  sendSuccess(res, HTTP.CREATED, 'Message scheduled', job);
}

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
async function getMessages(req, res) {
  const messages = await listMessages();
  sendSuccess(res, HTTP.OK, 'Messages fetched', messages);
}

module.exports = {
  createScheduledMessage,
  getMessages,
};
