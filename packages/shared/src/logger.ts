import winston from 'winston';

const { combine, timestamp, json, colorize, printf } = winston.format;

const devFormat = printf(({ level, message, timestamp: ts, service, ...meta }) => {
  const extra = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `${ts} [${service ?? 'app'}] ${level}: ${message}${extra}`;
});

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
