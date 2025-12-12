import { ProviderType } from '../schemas/tracking';

interface RateLimitWindow {
  requests: number;
  window: number; // in seconds
}

interface RateLimitState {
  requests: number;
  windowStart: number;
  lastRequest: number;
}

export class RateLimiter {
  private limits: Map<ProviderType, RateLimitWindow> = new Map();
  private state: Map<ProviderType, RateLimitState> = new Map();
  
  constructor(limits: Partial<Record<ProviderType, RateLimitWindow>> = {}) {
    // Set default rate limits for each provider
    this.setLimit('aftership', limits.aftership || { requests: 100, window: 3600 }); // 100 req/hour
    this.setLimit('shipengine', limits.shipengine || { requests: 1000, window: 3600 }); // 1000 req/hour
    this.setLimit('easypost', limits.easypost || { requests: 500, window: 3600 }); // 500 req/hour
    this.setLimit('scraper', limits.scraper || { requests: 60, window: 60 }); // 60 req/minute
  }

  /**
   * Set rate limit for a specific provider
   */
  setLimit(provider: ProviderType, limit: RateLimitWindow): void {
    this.limits.set(provider, limit);
    if (!this.state.has(provider)) {
      this.state.set(provider, { requests: 0, windowStart: Date.now(), lastRequest: 0 });
    }
  }

  /**
   * Check if a request is allowed for the provider
   */
  isAllowed(provider: ProviderType): { allowed: boolean; resetTime?: number; remainingRequests?: number } {
    const limit = this.limits.get(provider);
    const state = this.state.get(provider);
    
    if (!limit || !state) {
      return { allowed: true }; // No limits set, allow request
    }

    const now = Date.now();
    const windowDuration = limit.window * 1000;

    // Reset window if enough time has passed
    if (now - state.windowStart >= windowDuration) {
      state.requests = 0;
      state.windowStart = now;
    }

    const remainingRequests = limit.requests - state.requests;
    const allowed = remainingRequests > 0;

    if (allowed) {
      state.requests++;
      state.lastRequest = now;
    }

    const resetTime = state.windowStart + windowDuration;
    
    return { 
      allowed, 
      resetTime, 
      remainingRequests: Math.max(0, remainingRequests) 
    };
  }

  /**
   * Get rate limit status for a provider
   */
  getStatus(provider: ProviderType): { limit: number; remaining: number; resetTime: number; window: number } | null {
    const limit = this.limits.get(provider);
    const state = this.state.get(provider);
    
    if (!limit || !state) {
      return null;
    }

    const now = Date.now();
    const windowDuration = limit.window * 1000;
    
    // Reset window if needed
    if (now - state.windowStart >= windowDuration) {
      state.requests = 0;
      state.windowStart = now;
    }

    const remaining = Math.max(0, limit.requests - state.requests);
    const resetTime = state.windowStart + windowDuration;

    return {
      limit: limit.requests,
      remaining,
      resetTime,
      window: limit.window
    };
  }

  /**
   * Wait if necessary for rate limit to reset
   */
  async waitForLimit(provider: ProviderType, maxWaitTime: number = 60000): Promise<boolean> {
    const status = this.getStatus(provider);
    
    if (!status) {
      return true; // No limits set
    }

    if (status.remaining > 0) {
      return true; // Can make request now
    }

    const waitTime = Math.min(status.resetTime - Date.now(), maxWaitTime);
    
    if (waitTime > 0) {
      await new Promise(resolve => setTimeout(resolve, waitTime));
      return true;
    }

    return false;
  }

  /**
   * Reset rate limit state for a provider (useful for testing)
   */
  reset(provider: ProviderType): void {
    this.state.set(provider, { requests: 0, windowStart: Date.now(), lastRequest: 0 });
  }

  /**
   * Reset rate limit state for all providers
   */
  resetAll(): void {
    this.state.forEach((_, provider) => {
      this.reset(provider);
    });
  }

  /**
   * Get all rate limit states
   */
  getAllStatus(): Record<ProviderType, any> {
    const status: Record<ProviderType, any> = {} as any;
    
    this.limits.forEach((_, provider) => {
      const providerStatus = this.getStatus(provider);
      if (providerStatus) {
        status[provider] = providerStatus;
      }
    });

    return status;
  }
}