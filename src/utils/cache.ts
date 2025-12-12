import NodeCache from 'node-cache';
import { TrackingResponse } from '../schemas/tracking';

export class CacheManager {
  private cache: NodeCache;
  private readonly defaultTTL: number;

  constructor(defaultTTL: number = 300) { // 5 minutes default
    this.defaultTTL = defaultTTL;
    this.cache = new NodeCache({
      stdTTL: defaultTTL,
      checkperiod: 120, // Check for expired keys every 2 minutes
      useClones: false
    });
  }

  /**
   * Generate cache key for tracking request
   */
  generateKey(trackingNumber: string, carrier?: string): string {
    return `tracking:${trackingNumber}:${carrier || 'unknown'}`;
  }

  /**
   * Get cached tracking data
   */
  get(trackingNumber: string, carrier?: string): TrackingResponse | null {
    const key = this.generateKey(trackingNumber, carrier);
    return this.cache.get<TrackingResponse>(key) || null;
  }

  /**
   * Store tracking data in cache
   */
  set(trackingNumber: string, carrier: string | undefined, data: TrackingResponse, ttl?: number): void {
    const key = this.generateKey(trackingNumber, carrier);
    this.cache.set(key, data, ttl || this.defaultTTL);
  }

  /**
   * Check if key exists in cache
   */
  has(trackingNumber: string, carrier?: string): boolean {
    const key = this.generateKey(trackingNumber, carrier);
    return this.cache.has(key);
  }

  /**
   * Delete cache entry
   */
  delete(trackingNumber: string, carrier?: string): number {
    const key = this.generateKey(trackingNumber, carrier);
    return this.cache.del(key);
  }

  /**
   * Clear all cache entries
   */
  clear(): void {
    this.cache.flushAll();
  }

  /**
   * Get cache statistics
   */
  getStats(): any {
    const stats = this.cache.getStats();
    return {
      keys: stats.keys,
      hits: stats.hits,
      misses: stats.misses,
      ksize: stats.ksize,
      vsize: stats.vsize
    };
  }

  /**
   * Invalidate cache entries by pattern
   */
  invalidatePattern(pattern: string): number {
    const keys = this.cache.keys();
    const matchingKeys = keys.filter(key => key.includes(pattern));
    
    let deleted = 0;
    matchingKeys.forEach(key => {
      if (this.cache.del(key) > 0) {
        deleted++;
      }
    });
    
    return deleted;
  }
}