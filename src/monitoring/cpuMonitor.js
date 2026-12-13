const os = require('os');
const { CPU } = require('../config/constants');
const logger = require('../utils/logger');

const cpuThresholdPercent = Number(process.env.CPU_THRESHOLD || process.env.CPU_THRESHOLD_PERCENT) || 70;
const cpuSampleIntervalMs = Number(process.env.CPU_INTERVAL || process.env.CPU_SAMPLE_INTERVAL_MS) || 2000;

let started = false;

/**
 * Samples this process. After repeated readings at or above the threshold, closes the server and exits.
 * PM2 or Nodemon is expected to start it again. This process does not spawn a replacement.
 * The percentage is this process's share of the machine, so worker threads cannot push it past 100.
 * @param {import('http').Server} server
 */
function startCpuMonitor(server) {
  if (started) return;
  started = true;
  beginSampling(server);
}

/**
 * @param {import('http').Server} server
 */
function beginSampling(server) {
  let lastUsage = process.cpuUsage();
  let lastAt = process.hrtime.bigint();
  let breaches = 0;
  let stopped = false;

  const timer = setInterval(() => {
    if (stopped) return;

    const percent = readPercent();
    if (percent === null) return;

    breaches = percent >= cpuThresholdPercent ? breaches + 1 : 0;
    if (breaches < CPU.CONSECUTIVE_BREACHES) return;

    stopped = true;
    clearInterval(timer);
    stopProcess(server, percent);
  }, cpuSampleIntervalMs);

  /**
   * @returns {number | null}
   */
  function readPercent() {
    const usage = process.cpuUsage(lastUsage);
    const now = process.hrtime.bigint();
    const elapsedMicros = Number(now - lastAt) / 1000;

    lastUsage = process.cpuUsage();
    lastAt = now;

    if (elapsedMicros <= 0 || process.uptime() * 1000 < CPU.MIN_UPTIME_MS) return null;

    const cores = Math.max(os.cpus().length, 1);
    return ((usage.user + usage.system) / (elapsedMicros * cores)) * 100;
  }
}

/**
 * @param {import('http').Server} server
 * @param {number} percent
 */
function stopProcess(server, percent) {
  logger.info('CPU threshold exceeded', { percent: Number(percent.toFixed(1)) });

  let exiting = false;
  const exit = () => {
    if (exiting) return;
    exiting = true;
    process.exit(1);
  };

  server.close(exit);
  setTimeout(exit, 1000).unref();
}

module.exports = { startCpuMonitor };
