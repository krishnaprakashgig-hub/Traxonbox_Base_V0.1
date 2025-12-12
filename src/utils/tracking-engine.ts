import { TrackingRequest, TrackingResponse, ConnectorResult } from '../schemas/tracking';
import { TrackingConnector } from '../connectors/connector.interface';
import { AfterShipConnector } from '../connectors/providers/aftership.connector';
import { ShipEngineConnector } from '../connectors/providers/shipengine.connector';
import { EasyPostConnector } from '../connectors/providers/easypost.connector';
import { WebScraperConnector } from '../scrapers/web-scraper.connector';
import { CacheManager } from '../utils/cache';
import { RateLimiter } from '../utils/rate-limiter';
import { CarrierScraper } from '../scrapers/web-scraper.connector';

export interface TrackingEngineConfig {
  aftership?: { api_key: string };
  shipengine?: { api_key: string };
  easypost?: { api_key: string };
  scrapers?: CarrierScraper[];
  cache?: { defaultTTL: number };
  rateLimit?: {
    aftership?: { requests: number; window: number };
    shipengine?: { requests: number; window: number };
    easypost?: { requests: number; window: number };
    scraper?: { requests: number; window: number };
  };
}

export class TrackingEngine {
  private connectors: Map<string, TrackingConnector> = new Map();
  public cache: CacheManager;
  private rateLimiter: RateLimiter;

  constructor(config: TrackingEngineConfig) {
    // Initialize cache
    this.cache = new CacheManager(config.cache?.defaultTTL || 300);
    
    // Initialize rate limiter
    this.rateLimiter = new RateLimiter(config.rateLimit);

    // Initialize connectors
    this.initializeConnectors(config);
  }

  private initializeConnectors(config: TrackingEngineConfig): void {
    // Initialize AfterShip connector
    if (config.aftership) {
      const aftershipConnector = new AfterShipConnector(config.aftership);
      this.connectors.set('aftership', aftershipConnector);
    }

    // Initialize ShipEngine connector
    if (config.shipengine) {
      const shipengineConnector = new ShipEngineConnector(config.shipengine);
      this.connectors.set('shipengine', shipengineConnector);
    }

    // Initialize EasyPost connector
    if (config.easypost) {
      const easypostConnector = new EasyPostConnector(config.easypost);
      this.connectors.set('easypost', easypostConnector);
    }

    // Initialize WebScraper connector
    if (config.scrapers && config.scrapers.length > 0) {
      const scraperConnector = new WebScraperConnector({ 
        scrapers: config.scrapers,
        timeout: 15000
      });
      this.connectors.set('scraper', scraperConnector);
    }
  }

  /**
   * Track a shipment using the best available connector
   */
  async track(request: TrackingRequest): Promise<TrackingResponse> {
    // Check cache first
    const cached = this.cache.get(request.tracking_number, request.carrier);
    if (cached) {
      return { ...cached, is_cached: true } as any;
    }

    // Find the best connector for this request
    const connector = this.selectBestConnector(request);
    
    if (!connector) {
      throw new Error(`No suitable connector found for tracking ${request.tracking_number}`);
    }

    // Check rate limits
    const rateLimitStatus = this.rateLimiter.isAllowed(connector.type);
    if (!rateLimitStatus.allowed) {
      throw new Error(`Rate limit exceeded for provider ${connector.type}. Reset at: ${new Date(rateLimitStatus.resetTime!)}`);
    }

    // Execute tracking
    const result = await connector.track(request);
    
    if (result.success && result.data) {
      // Cache the successful result
      this.cache.set(result.data.tracking_number, result.data);
      return result.data;
    } else {
      throw new Error(`Tracking failed: ${result.error}`);
    }
  }

  /**
   * Get tracking from multiple connectors and aggregate results
   */
  async trackWithFallback(request: TrackingRequest): Promise<TrackingResponse> {
    const connector = this.selectBestConnector(request);
    if (!connector) {
      throw new Error(`No suitable connector found for tracking ${request.tracking_number}`);
    }

    // Check rate limits
    const rateLimitStatus = this.rateLimiter.isAllowed(connector.type);
    if (!rateLimitStatus.allowed) {
      throw new Error(`Rate limit exceeded for provider ${connector.type}. Reset at: ${new Date(rateLimitStatus.resetTime!)}`);
    }

    const result = await connector.track(request);
    
    if (result.success && result.data) {
      // Cache the successful result
      this.cache.set(result.data.tracking_number, result.data);
      return result.data;
    }

    // Try fallback connectors
    const fallbackConnectors = this.getFallbackConnectors(request, connector.type);
    
    for (const fallbackConnector of fallbackConnectors) {
      const fallbackStatus = this.rateLimiter.isAllowed(fallbackConnector.type);
      if (!fallbackStatus.allowed) continue;

      const fallbackResult = await fallbackConnector.track(request);
      
      if (fallbackResult.success && fallbackResult.data) {
        // Cache the successful result
        this.cache.set(fallbackResult.data.tracking_number, fallbackResult.data);
        return fallbackResult.data;
      }
    }

    throw new Error(`All tracking methods failed. Last error: ${result.error}`);
  }

  /**
   * Select the best connector for a given request
   */
  private selectBestConnector(request: TrackingRequest): TrackingConnector | null {
    // Try to find a connector that can handle the specific carrier
    for (const connector of this.connectors.values()) {
      if (connector.canHandle(request)) {
        return connector;
      }
    }

    // If no specific connector found, try any connector
    return this.connectors.values().next().value || null;
  }

  /**
   * Get fallback connectors excluding the primary one
   */
  private getFallbackConnectors(request: TrackingRequest, excludeType: string): TrackingConnector[] {
    return Array.from(this.connectors.values())
      .filter(connector => 
        connector.type !== excludeType && 
        connector.canHandle(request)
      );
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): any {
    return this.cache.getStats();
  }

  /**
   * Get rate limit status for all providers
   */
  getRateLimitStatus(): Record<string, any> {
    return this.rateLimiter.getAllStatus();
  }

  /**
   * Clear all caches
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Reset all rate limits
   */
  resetRateLimits(): void {
    this.rateLimiter.resetAll();
  }

  /**
   * Get available connectors
   */
  getAvailableConnectors(): string[] {
    return Array.from(this.connectors.keys());
  }

  /**
   * Test connection to all configured connectors
   */
  async testConnections(): Promise<Record<string, { success: boolean; error?: string }>> {
    const results: Record<string, { success: boolean; error?: string }> = {};

    for (const [name, connector] of this.connectors) {
      try {
        const result = await connector.testConnection();
        results[name] = result;
      } catch (error: any) {
        results[name] = {
          success: false,
          error: error.message
        };
      }
    }

    return results;
  }
}