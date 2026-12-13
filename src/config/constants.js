const COLLECTIONS = Object.freeze({
  AGENT: 'agents',
  USER: 'users',
  ACCOUNT: 'accounts',
  LOB: 'lobs',
  CARRIER: 'carriers',
  POLICY: 'policies',
  MESSAGE: 'messages',
});

const LIMITS = Object.freeze({
  MESSAGE_MAX_LENGTH: 1000,
  USERNAME_MAX_LENGTH: 80,
});

const UPLOAD = Object.freeze({
  FIELD_NAME: 'file',
  ALLOWED_EXTENSIONS: ['.xlsx', '.xls', '.csv'],
});

const CPU = Object.freeze({
  /**
   * One hot sample is noise. Restart only after this many consecutive breaches.
   * Stops a single GC spike from killing the process.
   */
  CONSECUTIVE_BREACHES: 2,
  /** Ignore samples until the process has been up long enough to measure a real delta. */
  MIN_UPTIME_MS: 5000,
});

const SCHEDULE = Object.freeze({
  STATUS: {
    PENDING: 'pending',
    COMPLETED: 'completed',
  },
});

const HTTP = Object.freeze({
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE: 422,
  INTERNAL: 500,
});

module.exports = {
  COLLECTIONS,
  LIMITS,
  UPLOAD,
  CPU,
  SCHEDULE,
  HTTP,
};
