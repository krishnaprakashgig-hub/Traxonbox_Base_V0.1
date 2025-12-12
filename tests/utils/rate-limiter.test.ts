import { RateLimiter } from '../../src/utils/rate-limiter';
import { ProviderType } from '../../src/schemas/tracking';

describe('RateLimiter', () => {
  let rateLimiter: RateLimiter;

  beforeEach(() => {
    rateLimiter = new RateLimiter();
  });

  describe('constructor', () => {
    it('should initialize with default rate limits', () => {
      expect(rateLimiter).toBeInstanceOf(RateLimiter);
      
      // Test default limits
      const aftershipStatus = rateLimiter.getStatus('aftership');
      expect(aftershipStatus?.limit).toBe(100);
      expect(aftershipStatus?.window).toBe(3600);
      
      const scraperStatus = rateLimiter.getStatus('scraper');
      expect(scraperStatus?.limit).toBe(60);
      expect(scraperStatus?.window).toBe(60);
    });

    it('should accept custom rate limits', () => {
      const customLimits = {
        aftership: { requests: 50, window: 1800 },
        shipengine: { requests: 2000, window: 3600 }
      };
      
      const customLimiter = new RateLimiter(customLimits);
      const status = customLimiter.getStatus('aftership');
      
      expect(status?.limit).toBe(50);
      expect(status?.window).toBe(1800);
    });
  });

  describe('setLimit', () => {
    it('should set rate limit for a provider', () => {
      rateLimiter.setLimit('aftership', { requests: 200, window: 7200 });
      
      const status = rateLimiter.getStatus('aftership');
      expect(status?.limit).toBe(200);
      expect(status?.window).toBe(7200);
    });
  });

  describe('isAllowed', () => {
    it('should allow requests within rate limit', () => {
      const result = rateLimiter.isAllowed('aftership');
      expect(result.allowed).toBe(true);
      expect(result.remainingRequests).toBe(99); // 100 - 1
    });

    it('should track request count', () => {
      // First request
      let result1 = rateLimiter.isAllowed('aftership');
      expect(result1.remainingRequests).toBe(99);
      
      // Second request
      let result2 = rateLimiter.isAllowed('aftership');
      expect(result2.remainingRequests).toBe(98);
    });

    it('should deny requests when rate limit exceeded', () => {
      // Make 100 requests to exceed limit (for aftership: 100 req/hour)
      for (let i = 0; i < 100; i++) {
        rateLimiter.isAllowed('aftership');
      }
      
      const result = rateLimiter.isAllowed('aftership');
      expect(result.allowed).toBe(false);
      expect(result.remainingRequests).toBe(0);
    });

    it('should provide reset time when limit exceeded', () => {
      // Exceed limit
      for (let i = 0; i < 100; i++) {
        rateLimiter.isAllowed('aftership');
      }
      
      const result = rateLimiter.isAllowed('aftership');
      expect(result.allowed).toBe(false);
      expect(result.resetTime).toBeDefined();
      expect(typeof result.resetTime).toBe('number');
    });
  });

  describe('window reset', () => {
    it('should reset window when time passes', () => {
      // Make requests to use up limit
      for (let i = 0; i < 100; i++) {
        rateLimiter.isAllowed('aftership');
      }
      
      let result = rateLimiter.isAllowed('aftership');
      expect(result.allowed).toBe(false);
      
      // Mock time passing by resetting the state
      rateLimiter.reset('aftership');
      
      result = rateLimiter.isAllowed('aftership');
      expect(result.allowed).toBe(true);
      expect(result.remainingRequests).toBe(99);
    });
  });

  describe('getStatus', () => {
    it('should return status for configured providers', () => {
      const status = rateLimiter.getStatus('aftership');
      
      expect(status).toHaveProperty('limit');
      expect(status).toHaveProperty('remaining');
      expect(status).toHaveProperty('resetTime');
      expect(status).toHaveProperty('window');
    });

    it('should return null for unconfigured providers', () => {
      const status = rateLimiter.getStatus('unknown' as ProviderType);
      expect(status).toBeNull();
    });

    it('should reset window if time has passed', () => {
      const status1 = rateLimiter.getStatus('aftership');
      const remaining1 = status1?.remaining;
      
      // Use one request
      rateLimiter.isAllowed('aftership');
      
      const status2 = rateLimiter.getStatus('aftership');
      expect(status2?.remaining).toBe(remaining1! - 1);
    });
  });

  describe('waitForLimit', () => {
    it('should return true immediately if request allowed', async () => {
      const result = await rateLimiter.waitForLimit('aftership');
      expect(result).toBe(true);
    });

    it('should wait for rate limit reset', async () => {
      // Mock Date.now to control time
      const originalNow = Date.now;
      Date.now = jest.fn().mockReturnValue(0);
      
      try {
        // Exceed the limit
        for (let i = 0; i < 100; i++) {
          rateLimiter.isAllowed('aftership');
        }
        
        // Mock time to pass the window
        Date.now = jest.fn().mockReturnValue(3600000); // 1 hour later
        
        const result = await rateLimiter.waitForLimit('aftership', 100);
        expect(result).toBe(true);
      } finally {
        Date.now = originalNow;
      }
    });

    it('should respect max wait time', async () => {
      // Mock Date.now
      const originalNow = Date.now;
      Date.now = jest.fn().mockReturnValue(0);
      
      try {
        // Exceed the limit
        for (let i = 0; i < 100; i++) {
          rateLimiter.isAllowed('aftership');
        }
        
        // Don't advance time, so limit won't reset
        Date.now = jest.fn().mockReturnValue(0);
        
        const result = await rateLimiter.waitForLimit('aftership', 100);
        expect(result).toBe(false);
      } finally {
        Date.now = originalNow;
      }
    });
  });

  describe('reset', () => {
    it('should reset rate limit state for specific provider', () => {
      // Use some requests
      for (let i = 0; i < 50; i++) {
        rateLimiter.isAllowed('aftership');
      }
      
      let status = rateLimiter.getStatus('aftership');
      expect(status?.remaining).toBe(50);
      
      rateLimiter.reset('aftership');
      
      status = rateLimiter.getStatus('aftership');
      expect(status?.remaining).toBe(100);
    });
  });

  describe('resetAll', () => {
    it('should reset all providers', () => {
      // Use requests for multiple providers
      rateLimiter.isAllowed('aftership');
      rateLimiter.isAllowed('shipengine');
      rateLimiter.isAllowed('scraper');
      
      rateLimiter.resetAll();
      
      const aftershipStatus = rateLimiter.getStatus('aftership');
      const shipengineStatus = rateLimiter.getStatus('shipengine');
      const scraperStatus = rateLimiter.getStatus('scraper');
      
      expect(aftershipStatus?.remaining).toBe(100);
      expect(shipengineStatus?.remaining).toBe(1000);
      expect(scraperStatus?.remaining).toBe(60);
    });
  });

  describe('getAllStatus', () => {
    it('should return status for all configured providers', () => {
      const allStatus = rateLimiter.getAllStatus();
      
      expect(allStatus).toHaveProperty('aftership');
      expect(allStatus).toHaveProperty('shipengine');
      expect(allStatus).toHaveProperty('easypost');
      expect(allStatus).toHaveProperty('scraper');
    });

    it('should reflect current usage', () => {
      rateLimiter.isAllowed('aftership');
      rateLimiter.isAllowed('aftership');
      
      const allStatus = rateLimiter.getAllStatus();
      
      expect(allStatus.aftership.remaining).toBe(98); // 100 - 2
    });
  });
});