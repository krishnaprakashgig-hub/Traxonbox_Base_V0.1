import { CacheManager } from '../../src/utils/cache';
import { TrackingResponse } from '../../src/schemas/tracking';

describe('CacheManager', () => {
  let cacheManager: CacheManager;
  const mockTrackingResponse: TrackingResponse = {
    tracking_number: 'TEST123',
    carrier: 'ups',
    current_status: 'In Transit',
    checkpoints: [],
    last_updated: new Date().toISOString(),
    is_delivered: false,
    provider: 'aftership'
  };

  beforeEach(() => {
    cacheManager = new CacheManager(300); // 5 minutes
  });

  afterEach(() => {
    cacheManager.clear();
  });

  describe('constructor', () => {
    it('should initialize with default TTL', () => {
      expect(cacheManager).toBeInstanceOf(CacheManager);
    });
  });

  describe('generateKey', () => {
    it('should generate consistent cache keys', () => {
      const key1 = cacheManager.generateKey('TEST123', 'ups');
      const key2 = cacheManager.generateKey('TEST123', 'ups');
      expect(key1).toBe(key2);
    });

    it('should include carrier in key', () => {
      const key1 = cacheManager.generateKey('TEST123', 'ups');
      const key2 = cacheManager.generateKey('TEST123', 'fedex');
      expect(key1).not.toBe(key2);
    });

    it('should handle undefined carrier', () => {
      const key1 = cacheManager.generateKey('TEST123');
      const key2 = cacheManager.generateKey('TEST123', undefined);
      expect(key1).toBe(key2);
    });
  });

  describe('set and get', () => {
    it('should store and retrieve data', () => {
      cacheManager.set('TEST123', 'ups', mockTrackingResponse);
      const retrieved = cacheManager.get('TEST123', 'ups');
      expect(retrieved).toEqual(mockTrackingResponse);
    });

    it('should return null for non-existent keys', () => {
      const retrieved = cacheManager.get('NONEXISTENT', 'ups');
      expect(retrieved).toBeNull();
    });

    it('should store data with custom TTL', () => {
      cacheManager.set('TEST123', 'ups', mockTrackingResponse, 600);
      const retrieved = cacheManager.get('TEST123', 'ups');
      expect(retrieved).toEqual(mockTrackingResponse);
    });
  });

  describe('has', () => {
    it('should return true for existing keys', () => {
      cacheManager.set('TEST123', 'ups', mockTrackingResponse);
      expect(cacheManager.has('TEST123', 'ups')).toBe(true);
    });

    it('should return false for non-existent keys', () => {
      expect(cacheManager.has('NONEXISTENT', 'ups')).toBe(false);
    });
  });

  describe('delete', () => {
    it('should delete existing keys', () => {
      cacheManager.set('TEST123', 'ups', mockTrackingResponse);
      const deleted = cacheManager.delete('TEST123', 'ups');
      expect(deleted).toBe(1);
      expect(cacheManager.has('TEST123', 'ups')).toBe(false);
    });

    it('should return 0 for non-existent keys', () => {
      const deleted = cacheManager.delete('NONEXISTENT', 'ups');
      expect(deleted).toBe(0);
    });
  });

  describe('clear', () => {
    it('should clear all cached data', () => {
      cacheManager.set('TEST123', 'ups', mockTrackingResponse);
      cacheManager.set('TEST456', 'fedex', mockTrackingResponse);
      cacheManager.clear();
      
      expect(cacheManager.has('TEST123', 'ups')).toBe(false);
      expect(cacheManager.has('TEST456', 'fedex')).toBe(false);
    });
  });

  describe('getStats', () => {
    it('should return cache statistics', () => {
      cacheManager.set('TEST123', mockTrackingResponse);
      const stats = cacheManager.getStats();
      
      expect(stats).toHaveProperty('keys');
      expect(stats).toHaveProperty('hits');
      expect(stats).toHaveProperty('misses');
      expect(stats).toHaveProperty('ksize');
      expect(stats).toHaveProperty('vsize');
    });
  });

  describe('invalidatePattern', () => {
    it('should invalidate keys matching pattern', () => {
      cacheManager.set('ups:123', mockTrackingResponse);
      cacheManager.set('ups:456', mockTrackingResponse);
      cacheManager.set('fedex:789', mockTrackingResponse);
      
      const deleted = cacheManager.invalidatePattern('ups:');
      expect(deleted).toBe(2);
      
      expect(cacheManager.has('ups:123')).toBe(false);
      expect(cacheManager.has('ups:456')).toBe(false);
      expect(cacheManager.has('fedex:789')).toBe(true);
    });

    it('should return 0 when no keys match pattern', () => {
      cacheManager.set('ups:123', mockTrackingResponse);
      const deleted = cacheManager.invalidatePattern('nonexistent:');
      expect(deleted).toBe(0);
    });
  });
});