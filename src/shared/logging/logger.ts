export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const logLevels: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

export class Logger {
  private logLevel: LogLevel;
  private context: string;

  constructor(context = 'App', logLevel: LogLevel = 'info') {
    this.context = context;
    this.logLevel = logLevel;
  }

  setLogLevel(level: LogLevel): void {
    this.logLevel = level;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  debug(message: string, meta?: Record<string, any>): void {
    if (logLevels[this.logLevel] <= logLevels.debug) {
      this.log('DEBUG', message, meta);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  info(message: string, meta?: Record<string, any>): void {
    if (logLevels[this.logLevel] <= logLevels.info) {
      this.log('INFO', message, meta);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  warn(message: string, meta?: Record<string, any>): void {
    if (logLevels[this.logLevel] <= logLevels.warn) {
      this.log('WARN', message, meta);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  error(message: string, error?: Error | Record<string, any>): void {
    if (logLevels[this.logLevel] <= logLevels.error) {
      if (error instanceof Error) {
        this.log('ERROR', message, {
          error: error.message,
          stack: error.stack,
        });
      } else {
        this.log('ERROR', message, error);
      }
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private log(level: string, message: string, meta?: Record<string, any>): void {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level,
      context: this.context,
      message,
      ...(meta && { meta }),
    };

    if (level === 'ERROR') {
      console.error(JSON.stringify(logEntry));
    } else {
      console.log(JSON.stringify(logEntry));
    }
  }
}

export function createLogger(context: string, logLevel: LogLevel = 'info'): Logger {
  return new Logger(context, logLevel);
}
