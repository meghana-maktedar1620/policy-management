const path = require('path');
const fs = require('fs/promises');
const { Worker } = require('worker_threads');
const { HTTP } = require('../config/constants');
const logger = require('../utils/logger');
const { apiError } = require('../utils/apiError');

const workerFile = path.join(__dirname, '../workers/upload.worker.js');

/**
 * Imports a spreadsheet on a worker thread.
 * Parsing and database writes happen in the worker. This method only starts it and returns the result.
 * The temp file is removed after the worker finishes, including when the import fails.
 * @param {string} filePath
 * @returns {Promise<{ totalRows: number, acceptedRows: number, rejectedRows: number, counts: object, rejections: object[] }>}
 */
function importPolicies(filePath) {
  const run = new Promise((resolve, reject) => {
    let settled = false;

    const finish = (handler, value) => {
      if (settled) return;
      settled = true;
      handler(value);
    };

    logger.info('upload started');

    const worker = new Worker(workerFile, { workerData: { filePath } });

    worker.once('message', (message) => {
      if (!message || message.ok !== true) {
        finish(reject, apiError(message?.message || 'Upload failed', message?.statusCode || HTTP.INTERNAL));
        return;
      }

      logger.info('upload completed', {
        imported: message.result.imported,
        failedRows: message.result.failedRows,
      });
      finish(resolve, message.result);
    });

    worker.once('error', () => {
      logger.error('unexpected error', { source: 'upload-worker' });
      finish(reject, apiError('Upload failed', HTTP.INTERNAL));
    });

    worker.once('exit', (code) => {
      if (!settled && code !== 0) {
        logger.error('unexpected error', { source: 'upload-worker', exitCode: code });
        finish(reject, apiError('Upload failed', HTTP.INTERNAL));
      }
    });
  });

  return run.finally(() => fs.unlink(filePath).catch(() => {}));
}

module.exports = { importPolicies };
