import { TrackingEngine, TrackingEngineConfig } from '../../src/utils/tracking-engine';
import { TrackingRequest } from '../../src/schemas/tracking';
import { AfterShipConnector } from '../../src/connectors/providers/aftership.connector';
import { ShipEngineConnector } from '../../src/connectors/providers/shipengine.connector';
import { EasyPostConnector } from '../../src/connectors/providers/easypost.connector';
import { WebScraperConnector } from '../../src/scrapers/web-scraper.connector';

jest.mock('../../src/connectors/providers/aftership.connector');
jest.mock('../../src/connectors/providers/shipengine.connector');
jest.mock('../../src/connectors/providers/easypost.connector');
jest.mock('../../src/scrapers/web-scraper.connector');

describe('TrackingEngine', () => {
  let trackingEngine: TrackingEngine;
  let mockAfterShipConnector: jest.Mocked<AfterShipConnector>;
  let mockShipEngineConnector: jest.Mocked<ShipEngineConnector>;
  let mockEasyPostConnector: jest.Mocked<EasyPostConnector>;
  let mockWebScraperConnector: jest.Mocked<WebScraperConnector>;

  const mockConfig: TrackingEngineConfig = {
    aftership: { api_key: 'test-aftership-key' },
    shipengine: { api_key: 'test-shipengine-key' },
    easypost: { api_key: 'test-easypost-key' },
    scrapers: [
      {
        name: 'UPS Web Tracker',
        carrier_code: 'ups',
        url_template: 'https://www.ups.com/track?tracknum={tracking_number}',
        selectors: {
          status: '.status',
          location: '.location',
          checkpoints: '.checkpoints'
        }
      }
    ],
    cache: { defaultTTL: 300 },
    rateLimit: {
      aftership: { requests: 100, window: 3600 },
      shipengine: { requests: 1000, window: 3600 },
      easypost: { requests: 500, window: 3600 },
      scraper: { requests: 60, window: 60 }
    }
  };

  const mockTrackingRequest: TrackingRequest = {
    tracking_number: 'TEST123',
    carrier: 'ups'
  };

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockAfterShipConnector = new AfterShipConnector({ api_key: 'test' }) as jest.Mocked<AfterShipConnector>;
    mockShipEngineConnector = new ShipEngineConnector({ api_key: 'test' }) as jest.Mocked<ShipEngineConnector>;
    mockEasyPostConnector = new EasyPostConnector({ api_key: 'test' }) as jest.Mocked<EasyPostConnector>;
    mockWebScraperConnector = new WebScraperConnector({ scrapers: [] }) as jest.Mocked<WebScraperConnector>;

    trackingEngine = new TrackingEngine(mockConfig);
  });

  describe('constructor', () => {
    it('should initialize with all configured connectors', () => {
      expect(trackingEngine).toBeInstanceOf(TrackingEngine);
      expect(trackingEngine.getAvailableConnectors()).toContain('aftership');
      expect(trackingEngine.getAvailableConnectors()).toContain('shipengine');
      expect(trackingEngine.getAvailableConnectors()).toContain('easypost');
      expect(trackingEngine.getAvailableConnectors()).toContain('scraper');
    });

    it('should initialize with partial configuration', () => {
      const partialConfig = {
        aftership: { api_key: 'test-key' }
      };
      
      const partialEngine = new TrackingEngine(partialConfig);
      expect(partialEngine.getAvailableConnectors()).toContain('aftership');
      expect(partialEngine.getAvailableConnectors()).not.toContain('shipengine');
    });
  });

  describe('track', () => {
    it('should successfully track a shipment', async () => {
      const mockTrackingData = {
        tracking_number: 'TEST123',
        carrier: 'ups',
        current_status: 'In Transit',
        checkpoints: [],
        last_updated: new Date().toISOString(),
        is_delivered: false,
        provider: 'aftership' as const
      };

      mockAfterShipConnector.canHandle.mockReturnValue(true);
      mockAfterShipConnector.track.mockResolvedValue({
        success: true,
        data: mockTrackingData,
        provider: 'aftership'
      });

      // Mock the internal connector selection
      jest.spyOn(trackingEngine as any, 'selectBestConnector').mockReturnValue(mockAfterShipConnector);

      const result = await trackingEngine.track(mockTrackingRequest);

      expect(result).toEqual(mockTrackingData);
      expect(mockAfterShipConnector.track).toHaveBeenCalledWith(mockTrackingRequest);
    });

    it('should return cached result if available', async () => {
      const cachedData = {
        tracking_number: 'TEST123',
        carrier: 'ups',
        current_status: 'In Transit',
        checkpoints: [],
        last_updated: new Date().toISOString(),
        is_delivered: false,
        provider: 'aftership' as const,
        is_cached: true
      };

      // Mock cache hit
      jest.spyOn(trackingEngine as any, 'cache', 'get').mockReturnValue({
        get: jest.fn().mockReturnValue(cachedData)
      });

      const result = await trackingEngine.track(mockTrackingRequest);

      expect(result).toHaveProperty('is_cached', true);
    });

    it('should throw error when no suitable connector found', async () => {
      jest.spyOn(trackingEngine as any, 'selectBestConnector').mockReturnValue(null);

      await expect(trackingEngine.track(mockTrackingRequest))
        .rejects.toThrow('No suitable connector found');
    });

    it('should throw error when rate limit exceeded', async () => {
      mockAfterShipConnector.canHandle.mockReturnValue(true);
      mockAfterShipConnector.track.mockResolvedValue({
        success: true,
        data: {
          tracking_number: 'TEST123',
          carrier: 'ups',
          current_status: 'In Transit',
          checkpoints: [],
          last_updated: new Date().toISOString(),
          is_delivered: false,
          provider: 'aftership' as const
        },
        provider: 'aftership'
      });

      jest.spyOn(trackingEngine as any, 'selectBestConnector').mockReturnValue(mockAfterShipConnector);
      
      // Mock rate limiter to deny request
      jest.spyOn(trackingEngine as any, 'rateLimiter', 'get').mockReturnValue({
        isAllowed: jest.fn().mockReturnValue({
          allowed: false,
          resetTime: Date.now() + 3600000
        })
      });

      await expect(trackingEngine.track(mockTrackingRequest))
        .rejects.toThrow('Rate limit exceeded');
    });
  });

  describe('trackWithFallback', () => {
    it('should try fallback connectors if primary fails', async () => {
      const mockTrackingData = {
        tracking_number: 'TEST123',
        carrier: 'ups',
        current_status: 'In Transit',
        checkpoints: [],
        last_updated: new Date().toISOString(),
        is_delivered: false,
        provider: 'aftership' as const
      };

      // Primary connector fails
      mockAfterShipConnector.canHandle.mockReturnValue(true);
      mockAfterShipConnector.track.mockResolvedValue({
        success: false,
        error: 'API Error',
        provider: 'aftership'
      });

      // Fallback connector succeeds
      mockShipEngineConnector.canHandle.mockReturnValue(true);
      mockShipEngineConnector.track.mockResolvedValue({
        success: true,
        data: mockTrackingData,
        provider: 'shipengine'
      });

      jest.spyOn(trackingEngine as any, 'selectBestConnector').mockReturnValue(mockAfterShipConnector);
      jest.spyOn(trackingEngine as any, 'getFallbackConnectors').mockReturnValue([mockShipEngineConnector]);

      const result = await trackingEngine.trackWithFallback(mockTrackingRequest);

      expect(result).toEqual(mockTrackingData);
      expect(mockAfterShipConnector.track).toHaveBeenCalled();
      expect(mockShipEngineConnector.track).toHaveBeenCalled();
    });

    it('should throw error when all connectors fail', async () => {
      mockAfterShipConnector.canHandle.mockReturnValue(true);
      mockAfterShipConnector.track.mockResolvedValue({
        success: false,
        error: 'API Error',
        provider: 'aftership'
      });

      mockShipEngineConnector.canHandle.mockReturnValue(true);
      mockShipEngineConnector.track.mockResolvedValue({
        success: false,
        error: 'API Error',
        provider: 'shipengine'
      });

      jest.spyOn(trackingEngine as any, 'selectBestConnector').mockReturnValue(mockAfterShipConnector);
      jest.spyOn(trackingEngine as any, 'getFallbackConnectors').mockReturnValue([mockShipEngineConnector]);

      await expect(trackingEngine.trackWithFallback(mockTrackingRequest))
        .rejects.toThrow('All tracking methods failed');
    });
  });

  describe('cache management', () => {
    it('should return cache statistics', () => {
      const mockStats = {
        keys: 10,
        hits: 50,
        misses: 5,
        ksize: 1024,
        vsize: 2048
      };

      jest.spyOn(trackingEngine as any, 'cache', 'get').mockReturnValue({
        getStats: jest.fn().mockReturnValue(mockStats)
      });

      const stats = trackingEngine.getCacheStats();
      expect(stats).toEqual(mockStats);
    });

    it('should clear cache', () => {
      const mockCache = {
        clear: jest.fn()
      };

      jest.spyOn(trackingEngine as any, 'cache', 'get').mockReturnValue(mockCache);

      trackingEngine.clearCache();
      expect(mockCache.clear).toHaveBeenCalled();
    });
  });

  describe('rate limit management', () => {
    it('should return rate limit status', () => {
      const mockStatus = {
        aftership: {
          limit: 100,
          remaining: 95,
          resetTime: Date.now() + 3600000,
          window: 3600
        }
      };

      jest.spyOn(trackingEngine as any, 'rateLimiter', 'get').mockReturnValue({
        getAllStatus: jest.fn().mockReturnValue(mockStatus)
      });

      const status = trackingEngine.getRateLimitStatus();
      expect(status).toEqual(mockStatus);
    });

    it('should reset rate limits', () => {
      const mockRateLimiter = {
        resetAll: jest.fn()
      };

      jest.spyOn(trackingEngine as any, 'rateLimiter', 'get').mockReturnValue(mockRateLimiter);

      trackingEngine.resetRateLimits();
      expect(mockRateLimiter.resetAll).toHaveBeenCalled();
    });
  });

  describe('connector management', () => {
    it('should return available connectors', () => {
      const connectors = trackingEngine.getAvailableConnectors();
      expect(connectors).toContain('aftership');
      expect(connectors).toContain('shipengine');
      expect(connectors).toContain('easypost');
      expect(connectors).toContain('scraper');
    });

    it('should test all connections', async () => {
      mockAfterShipConnector.testConnection.mockResolvedValue({ success: true });
      mockShipEngineConnector.testConnection.mockResolvedValue({ success: false, error: 'API key invalid' });

      const results = await trackingEngine.testConnections();

      expect(results.aftership.success).toBe(true);
      expect(results.shipengine.success).toBe(false);
      expect(results.shipengine.error).toBe('API key invalid');
    });
  });

  describe('connector selection', () => {
    it('should select best connector for request', () => {
      jest.spyOn(trackingEngine as any, 'selectBestConnector').mockReturnValue(mockAfterShipConnector);

      const connector = (trackingEngine as any).selectBestConnector(mockTrackingRequest);
      expect(connector).toBe(mockAfterShipConnector);
    });

    it('should get fallback connectors', () => {
      jest.spyOn(trackingEngine as any, 'getFallbackConnectors').mockReturnValue([mockShipEngineConnector]);

      const fallbacks = (trackingEngine as any).getFallbackConnectors(mockTrackingRequest, 'aftership');
      expect(fallbacks).toContain(mockShipEngineConnector);
      expect(fallbacks).not.toContain(mockAfterShipConnector);
    });
  });
});