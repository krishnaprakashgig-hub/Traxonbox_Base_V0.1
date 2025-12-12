import { InMemoryRateLimiter } from '../rate-limiter';

describe('InMemoryRateLimiter', () => {
  let limiter: InMemoryRateLimiter;

  beforeEach(() => {
    limiter = new InMemoryRateLimiter({
      windowMs: 1000,
      maxRequests: 3,
    });
  });

  it('should allow requests within limit', () => {
    expect(limiter.isAllowed('key')).toBe(true);
    expect(limiter.isAllowed('key')).toBe(true);
    expect(limiter.isAllowed('key')).toBe(true);
  });

  it('should deny requests exceeding limit', () => {
    limiter.isAllowed('key');
    limiter.isAllowed('key');
    limiter.isAllowed('key');
    expect(limiter.isAllowed('key')).toBe(false);
  });

  it('should reset limiter for a key', () => {
    limiter.isAllowed('key');
    limiter.isAllowed('key');
    limiter.isAllowed('key');
    limiter.reset('key');
    expect(limiter.isAllowed('key')).toBe(true);
  });

  it('should handle different keys independently', () => {
    limiter.isAllowed('key1');
    limiter.isAllowed('key1');
    limiter.isAllowed('key2');

    expect(limiter.isAllowed('key1')).toBe(true);
    expect(limiter.isAllowed('key2')).toBe(true);
  });

  it('should reset limits after time window', (done) => {
    const limiter2 = new InMemoryRateLimiter({
      windowMs: 100,
      maxRequests: 2,
    });

    limiter2.isAllowed('key');
    limiter2.isAllowed('key');
    expect(limiter2.isAllowed('key')).toBe(false);

    setTimeout(() => {
      expect(limiter2.isAllowed('key')).toBe(true);
      done();
    }, 150);
  });
});
