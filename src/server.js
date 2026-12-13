const path = require('path');
require('dotenv').config({ path: path.resolve(process.cwd(), '.env') });

const { connectDatabase } = require('./config/db');
const logger = require('./utils/logger');
const { start } = require('./scheduler/messageScheduler');
const { startCpuMonitor } = require('./monitoring/cpuMonitor');
const createApp = require('./app');

/**
 * Rejects a bad port or CPU threshold before the process listens.
 */
function assertEnv() {
  const port = Number(process.env.PORT) || 3000;
  const cpuThreshold = Number(process.env.CPU_THRESHOLD || process.env.CPU_THRESHOLD_PERCENT) || 70;

  if (!Number.isInteger(port) || port <= 0) {
    throw new Error('PORT must be a positive integer');
  }

  if (!Number.isFinite(cpuThreshold) || cpuThreshold <= 0 || cpuThreshold > 100) {
    throw new Error('CPU_THRESHOLD_PERCENT must be between 1 and 100');
  }
}

/**
 * Connects Mongo, restores pending message jobs, then listens.
 */
async function startServer() {
  assertEnv();
  await connectDatabase();
  await start();

  const port = Number(process.env.PORT) || 3000;
  const server = createApp().listen(port, () => {
    logger.info('Server started', { port });
    startCpuMonitor(server);
  });

  server.on('error', () => {
    logger.error('unexpected error', { source: 'server' });
    process.exit(1);
  });
}

startServer().catch((error) => {
  logger.error('unexpected error', { source: 'server', detail: error.message });
  process.exit(1);
});
