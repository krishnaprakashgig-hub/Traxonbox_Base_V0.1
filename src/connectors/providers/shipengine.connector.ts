import axios, { AxiosInstance } from 'axios';
import { TrackingConnector } from '../connector.interface';
import { TrackingRequest, TrackingResponse, ConnectorResult, ProviderConfig } from '../../schemas/tracking';

export class ShipEngineConnector implements TrackingConnector {
  public readonly name = 'ShipEngine';
  public readonly type = 'shipengine' as const;
  public readonly config: ProviderConfig;
  private client: AxiosInstance;
  private apiKey: string;

  constructor(config: { api_key: string; timeout?: number }) {
    this.config = { ...config };
    this.apiKey = config.api_key;
    this.client = axios.create({
      baseURL: 'https://api.shipengine.com/v1',
      timeout: config.timeout || 10000,
      headers: {
        'API-Key': this.apiKey,
        'content-type': 'application/json'
      }
    });
  }

  async track(request: TrackingRequest): Promise<ConnectorResult> {
    const startTime = Date.now();
    
    try {
      if (!this.canHandle(request)) {
        return {
          success: false,
          error: 'ShipEngine connector cannot handle this request',
          provider: this.type
        };
      }

      // ShipEngine requires carrier_id for tracking
      const carrierId = this.getCarrierId(request.carrier);
      if (!carrierId) {
        return {
          success: false,
          error: `Unsupported carrier for ShipEngine: ${request.carrier}`,
          provider: this.type
        };
      }

      const response = await this.client.get(`/tracking`, {
        params: {
          carrier_id: carrierId,
          tracking_number: request.tracking_number
        }
      });

      const trackingData = response.data;
      
      const result: TrackingResponse = {
        tracking_number: trackingData.tracking_number,
        carrier: trackingData.carrier_code || request.carrier || 'unknown',
        current_status: this.mapShipEngineStatus(trackingData.status_code),
        current_location: trackingData.carrier_detail?.location,
        eta: trackingData.estimated_delivery_date,
        checkpoints: trackingData.events?.map((event: any) => ({
          status: event.status_description,
          location: event.place,
          timestamp: event.occurred_at,
          description: event.description,
          carrier: trackingData.carrier_code
        })) || [],
        last_updated: trackingData.modified_at || new Date().toISOString(),
        service_type: trackingData.service_type,
        origin: trackingData.ship_from,
        destination: trackingData.ship_to,
        is_delivered: trackingData.status_code === 'D',
        provider: this.type,
        raw_response: trackingData
      };

      return {
        success: true,
        data: result,
        provider: this.type,
        response_time: Date.now() - startTime
      };

    } catch (error: any) {
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        provider: this.type,
        response_time: Date.now() - startTime
      };
    }
  }

  canHandle(request: TrackingRequest): boolean {
    // ShipEngine supports major carriers but requires specific carrier IDs
    const supportedCarriers = ['usps', 'fedex', 'ups', 'dhl_express', 'canada_post'];
    return !request.carrier || supportedCarriers.includes(request.carrier.toLowerCase());
  }

  async testConnection(): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await this.client.get('/carriers');
      return { success: true };
    } catch (error: any) {
      return {
        success: false,
        error: error.response?.data?.message || error.message
      };
    }
  }

  private getCarrierId(carrier?: string): string | null {
    const carrierMap: Record<string, string> = {
      'usps': 'se-123456',
      'fedex': 'se-123457', 
      'ups': 'se-123458',
      'dhl_express': 'se-123459',
      'canada_post': 'se-123460'
    };
    
    return carrier ? carrierMap[carrier.toLowerCase()] || null : null;
  }

  private mapShipEngineStatus(statusCode: string): string {
    const statusMap: Record<string, string> = {
      'I': 'In Transit',
      'D': 'Delivered', 
      'X': 'Exception',
      'P': 'In Transit',
      'M': 'Out for Delivery'
    };
    
    return statusMap[statusCode] || 'Unknown';
  }
}