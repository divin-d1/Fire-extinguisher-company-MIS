import winston from 'winston';

const { combine, timestamp, json, colorize, printf } = winston.format;

/**
 * Custom log formatter for development environment.
 * Produces structured, colorized, human-readable text logs on the stdout/stderr stream.
 */
const devFormat = printf(({ level, message, timestamp: ts, service, ...meta }) => {
  const extra = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `${ts} [${service ?? 'app'}] ${level}: ${message}${extra}`;
});

/**
 * Factory function to instantiate configured Winston logger instances for microservices.
 * Dynamically switches log format between colorized plain text (for dev readability)
 * and structured JSON (for production log aggregation, e.g., ELK, Datadog).
 *
 * @param serviceName Identifies the calling microservice in logged metadata.
 */
export function createLogger(serviceName: string) {
  const isDev = process.env.NODE_ENV !== 'production';

  return winston.createLogger({
    level: process.env.LOG_LEVEL ?? 'info',
    defaultMeta: { service: serviceName },
    transports: [
      new winston.transports.Console({
        format: isDev
          ? combine(colorize(), timestamp(), devFormat)
          : combine(timestamp(), json()),
      }),
    ],
  });
}

