import { Logger } from '../logger';

describe('Logger', () => {
  let logger: Logger;

  beforeEach(() => {
    logger = new Logger('TestContext', 'info');
    jest.spyOn(console, 'log').mockImplementation(() => {
      // Empty mock
    });
    jest.spyOn(console, 'error').mockImplementation(() => {
      // Empty mock
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should create logger with context', () => {
    expect(logger).toBeDefined();
  });

  it('should log info level messages', () => {
    logger.info('Test message');
    expect(console.log).toHaveBeenCalled();
  });

  it('should log error level messages', () => {
    const error = new Error('Test error');
    logger.error('Error occurred', error);
    expect(console.error).toHaveBeenCalled();
  });

  it('should respect log level configuration', () => {
    const debugLogger = new Logger('TestContext', 'error');
    debugLogger.debug('Debug message');
    expect(console.log).not.toHaveBeenCalled();
  });
});
