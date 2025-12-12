import { TrackingRequest, TrackingResponse, ProviderConfig, ConnectorResult } from '../schemas/tracking';

export interface TrackingConnector {
  name: string;
  type: 'aftership' | 'shipengine' | 'easypost' | 'scraper';
  config: ProviderConfig;
  
  /**
   * Track a shipment using this connector
   * @param request Tracking request data
   * @returns Promise with connector result
   */
  track(request: TrackingRequest): Promise<ConnectorResult>;
  
  /**
   * Validate if this connector can handle the given tracking request
   * @param request Tracking request data
   * @returns boolean indicating if connector can handle the request
   */
  canHandle(request: TrackingRequest): boolean;
  
  /**
   * Test the connector's API connection
   * @returns Promise with test result
   */
  testConnection(): Promise<{ success: boolean; error?: string }>;
}