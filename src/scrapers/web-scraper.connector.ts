import axios, { AxiosInstance } from 'axios';
import * as cheerio from 'cheerio';
import { TrackingConnector } from '../connectors/connector.interface';
import { TrackingRequest, TrackingResponse, ConnectorResult, ProviderConfig } from '../schemas/tracking';

export interface ScraperSelectors {
  status: string;
  location: string;
  checkpoints: string;
  eta?: string;
  delivered?: string;
}

export interface CarrierScraper {
  name: string;
  carrier_code: string;
  url_template: string;
  selectors: ScraperSelectors;
  rate_limit?: {
    requests: number;
    window: number; // in seconds
  };
}

export class WebScraperConnector implements TrackingConnector {
  public readonly name = 'WebScraper';
  public readonly type = 'scraper' as const;
  public readonly config: ProviderConfig;
  private client: AxiosInstance;
  private scrapers: CarrierScraper[];

  constructor(config: { scrapers: CarrierScraper[]; timeout?: number }) {
    this.config = { ...config };
    this.scrapers = config.scrapers;
    this.client = axios.create({
      timeout: config.timeout || 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });
  }

  async track(request: TrackingRequest): Promise<ConnectorResult> {
    const startTime = Date.now();
    
    try {
      if (!this.canHandle(request)) {
        return {
          success: false,
          error: 'WebScraper connector cannot handle this request',
          provider: this.type
        };
      }

      const scraper = this.getScraper(request.carrier);
      if (!scraper) {
        return {
          success: false,
          error: `No scraper available for carrier: ${request.carrier}`,
          provider: this.type
        };
      }

      const url = this.buildTrackingUrl(scraper.url_template, request.tracking_number);
      const response = await this.client.get(url);
      const html = response.data;
      
      const result = this.parseTrackingPage(html, scraper, request.tracking_number);
      
      return {
        success: true,
        data: result,
        provider: this.type,
        response_time: Date.now() - startTime
      };

    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Scraping failed',
        provider: this.type,
        response_time: Date.now() - startTime
      };
    }
  }

  canHandle(request: TrackingRequest): boolean {
    // Web scraper can handle any carrier if we have a scraper for it
    return this.getScraper(request.carrier) !== null;
  }

  async testConnection(): Promise<{ success: boolean; error?: string }> {
    try {
      // Test with a simple request to verify basic connectivity
      const response = await this.client.get('https://httpbin.org/get');
      return { success: response.status === 200 };
    } catch (error: any) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  private getScraper(carrier?: string): CarrierScraper | null {
    if (!carrier) return null;
    
    return this.scrapers.find(s => 
      s.carrier_code.toLowerCase() === carrier.toLowerCase()
    ) || null;
  }

  private buildTrackingUrl(template: string, trackingNumber: string): string {
    return template.replace('{tracking_number}', trackingNumber);
  }

  private parseTrackingPage(html: string, scraper: CarrierScraper, trackingNumber: string): TrackingResponse {
    const $ = cheerio.load(html);
    
    // Extract basic information
    const currentStatus = this.extractText($, scraper.selectors.status) || 'Unknown';
    const currentLocation = this.extractText($, scraper.selectors.location) || undefined;
    const eta = this.extractText($, scraper.selectors.eta!) || undefined;
    
    // Extract checkpoints
    const checkpoints = this.extractCheckpoints($, scraper.selectors.checkpoints);
    
    // Determine if delivered
    const isDelivered = currentStatus.toLowerCase().includes('delivered') || 
                       (scraper.selectors.delivered && this.extractText($, scraper.selectors.delivered)?.toLowerCase() === 'yes');
    const delivered = Boolean(isDelivered);

    return {
      tracking_number: trackingNumber,
      carrier: scraper.carrier_code,
      current_status: currentStatus,
      current_location: currentLocation,
      eta,
      checkpoints,
      last_updated: new Date().toISOString(),
      is_delivered: delivered,
      provider: this.type,
      raw_response: { html: html.substring(0, 1000) } // Store partial HTML for debugging
    };
  }

  private extractText($: cheerio.CheerioAPI, selector: string): string | null {
    try {
      const element = $(selector);
      if (element.length === 0) return null;
      
      // Handle different element types
      if (element.is('input[type="text"], input[type="hidden"]')) {
        const value = element.val();
        return (typeof value === 'string' ? value : null) || null;
      }
      
      return element.text().trim() || null;
    } catch {
      return null;
    }
  }

  private extractCheckpoints($: cheerio.CheerioAPI, selector: string): any[] {
    try {
      const checkpoints: any[] = [];
      const container = $(selector);
      
      if (container.length === 0) return checkpoints;
      
      // Common checkpoint patterns
      container.find('tr, .checkpoint, .tracking-event, .status-row').each((index, element) => {
        const row = $(element);
        const cells = row.find('td, .checkpoint-field, .status-field, .location-field, .time-field');
        
        if (cells.length >= 2) {
          const status = cells.first().text().trim();
          const location = cells.eq(1).text().trim();
          const timestamp = cells.length > 2 ? cells.eq(2).text().trim() : new Date().toISOString();
          const description = cells.length > 3 ? cells.eq(3).text().trim() : undefined;
          
          if (status) {
            checkpoints.push({
              status,
              location,
              timestamp,
              description,
              carrier: 'web_scraped'
            });
          }
        }
      });
      
      return checkpoints;
    } catch {
      return [];
    }
  }
}