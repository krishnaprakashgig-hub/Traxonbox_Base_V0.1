import axios, { AxiosInstance } from 'axios';
import { TrackingConnector } from '../connector.interface';
import { TrackingRequest, TrackingResponse, ConnectorResult, ProviderConfig } from '../../schemas/tracking';

export class AfterShipConnector implements TrackingConnector {
  public readonly name = 'AfterShip';
  public readonly type = 'aftership' as const;
  public readonly config: ProviderConfig;
  private client: AxiosInstance;
  private apiKey: string;

  constructor(config: { api_key: string; timeout?: number }) {
    this.config = { ...config };
    this.apiKey = config.api_key;
    this.client = axios.create({
      baseURL: 'https://api.aftership.com/v4',
      timeout: config.timeout || 10000,
      headers: {
        'aftership-api-key': this.apiKey,
        'content-type': 'application/json',
        'accept': 'application/json'
      }
    });
  }

  async track(request: TrackingRequest): Promise<ConnectorResult> {
    const startTime = Date.now();
    
    try {
      // Check if this connector can handle the request
      if (!this.canHandle(request)) {
        return {
          success: false,
          error: 'AfterShip connector cannot handle this request',
          provider: this.type
        };
      }

      // Get tracking info from AfterShip
      const response = await this.client.post('/trackings', {
        tracking: {
          tracking_number: request.tracking_number,
          slug: request.carrier
        }
      });

      const trackingData = response.data.data.tracking;
      
      const result: TrackingResponse = {
        tracking_number: trackingData.tracking_number,
        carrier: trackingData.slug || trackingData.carrier_name,
        current_status: this.mapAfterShipStatus(trackingData.tag),
        current_location: trackingData.checkpoints?.[trackingData.checkpoints.length - 1]?.location,
        eta: trackingData.expected_delivery,
        checkpoints: trackingData.checkpoints?.map((checkpoint: any) => ({
          status: checkpoint.tag,
          location: checkpoint.location,
          timestamp: checkpoint.checkpoint_time,
          description: checkpoint.message,
          carrier: trackingData.carrier_name
        })) || [],
        last_updated: trackingData.updated_at,
        service_type: trackingData.service_type,
        origin: trackingData.origin,
        destination: trackingData.destination,
        is_delivered: trackingData.tag === 'Delivered',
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
    // AfterShip can handle most carriers but works best with known carriers
    // For demo purposes, we'll assume it can handle most requests
    return true;
  }

  async testConnection(): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await this.client.get('/couriers');
      return { success: true };
    } catch (error: any) {
      return {
        success: false,
        error: error.response?.data?.message || error.message
      };
    }
  }

  private mapAfterShipStatus(tag: string): string {
    const statusMap: Record<string, string> = {
      'Pending': 'Pending',
      'InfoReceived': 'In Transit',
      'InTransit': 'In Transit',
      'OutForDelivery': 'Out for Delivery',
      'AttemptFail': 'Exception',
      'Delivered': 'Delivered',
      'Expired': 'Expired',
      'Exception': 'Exception',
      'Unknown': 'Unknown'
    };
    
    return statusMap[tag] || 'Unknown';
  }
}