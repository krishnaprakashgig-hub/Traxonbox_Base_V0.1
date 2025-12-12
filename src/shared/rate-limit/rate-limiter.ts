export interface IRateLimiter {
  isAllowed(key: string): boolean;
  reset(key: string): void;
}

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

export class InMemoryRateLimiter implements IRateLimiter {
  private requests: Map<string, number[]> = new Map();
  private config: RateLimitConfig;

  constructor(config: RateLimitConfig = { windowMs: 60000, maxRequests: 100 }) {
    this.config = config;
  }

  isAllowed(key: string): boolean {
    const now = Date.now();
    const windowStart = now - this.config.windowMs;

    let timestamps = this.requests.get(key) || [];

    // Remove old timestamps outside the window
    timestamps = timestamps.filter((ts) => ts > windowStart);

    if (timestamps.length >= this.config.maxRequests) {
      return false;
    }

    timestamps.push(now);
    this.requests.set(key, timestamps);
    return true;
  }

  reset(key: string): void {
    this.requests.delete(key);
  }
}
