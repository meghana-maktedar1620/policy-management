const mongoose = require('mongoose');
const logger = require('../utils/logger');

let connectionPromise = null;

/**
 * Opens one Mongo connection for this thread.
 * Workers call this too: a worker thread does not share the parent's mongoose state.
 * @returns {Promise<import('mongoose').Connection>}
 */
async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/policy_assessment', {
        serverSelectionTimeoutMS: 5000,
      })
      .then((instance) => {
        logger.info('MongoDB connected');
        return instance.connection;
      })
      .catch((error) => {
        connectionPromise = null;
        throw error;
      });
  }

  return connectionPromise;
}

/**
 * Closes the connection. Used by the upload worker before it exits.
 */
async function disconnectDatabase() {
  connectionPromise = null;

  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.disconnect();
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
};
