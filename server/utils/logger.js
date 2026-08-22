const pino = require('pino');

/**
 * Central logger. In development this pretty-prints to stdout; in
 * production it emits structured single-line JSON, which is what every
 * hosted log aggregator (Render, Railway, CloudWatch, Datadog, etc.)
 * expects — no code changes needed to plug one in later, just point the
 * platform at stdout.
 *
 * LOG_LEVEL can be set in the environment to turn verbosity up/down
 * without a redeploy (e.g. "debug" while diagnosing an issue, "warn" to
 * quiet things down). Defaults to "info".
 */
const isProduction = process.env.NODE_ENV === 'production';

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: isProduction
    ? undefined
    : {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
      },
});

module.exports = logger;
