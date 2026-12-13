/**
 * Structured logs for the few events this service is allowed to record.
 * Meta is merged only when the caller passes it, so log lines stay small.
 * @param {'info' | 'error'} level
 * @param {string} message
 * @param {Record<string, unknown>} [meta]
 */
function write(level, message, meta) {
  const entry = {
    level,
    message,
    time: new Date().toISOString(),
    ...(meta || {}),
  };

  const line = JSON.stringify(entry);

  if (level === 'error') {
    console.error(line);
    return;
  }

  console.log(line);
}

const logger = {
  info(message, meta) {
    write('info', message, meta);
  },
  error(message, meta) {
    write('error', message, meta);
  },
};

module.exports = logger;
