import axios, { AxiosInstance } from 'axios';
import { TrackingConnector } from '../connector.interface';
import { TrackingRequest, TrackingResponse, ConnectorResult, ProviderConfig } from '../../schemas/tracking';

export class EasyPostConnector implements TrackingConnector {
  public readonly name = 'EasyPost';
  public readonly type = 'easypost' as const;
  public readonly config: ProviderConfig;
  private client: AxiosInstance;
  private apiKey: string;

  constructor(config: { api_key: string; timeout?: number }) {
    this.config = { ...config };
    this.apiKey = config.api_key;
    this.client = axios.create({
      baseURL: 'https://api.easypost.com/v2',
      timeout: config.timeout || 10000,
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      }
    });
  }

  async track(request: TrackingRequest): Promise<ConnectorResult> {
    const startTime = Date.now();
    
    try {
      if (!this.canHandle(request)) {
        return {
          success: false,
          error: 'EasyPost connector cannot handle this request',
          provider: this.type
        };
      }

      // EasyPost tracking is done via Tracker objects
      // First, create or get a tracker for the tracking number
      let tracker;
      try {
        // Try to create a new tracker
        const createResponse = await this.client.post('/trackers', {
          tracker: {
            tracking_code: request.tracking_number,
            carrier: request.carrier
          }
        });
        tracker = createResponse.data.tracker;
      } catch (createError: any) {
        if (createError.response?.status === 409) {
          // Tracker already exists, fetch it
          const fetchResponse = await this.client.get(`/trackers`, {
            params: { tracking_code: request.tracking_number }
          });
          tracker = fetchResponse.data.trackers?.[0];
        } else {
          throw createError;
        }
      }

      if (!tracker) {
        return {
          success: false,
          error: 'Unable to create or find tracker',
          provider: this.type
        };
      }

      const result: TrackingResponse = {
        tracking_number: tracker.tracking_code,
        carrier: tracker.carrier || request.carrier || 'unknown',
        current_status: this.mapEasyPostStatus(tracker.status),
        current_location: tracker.tracking_details?.[tracker.tracking_details.length - 1]?.tracking_location?.city,
        eta: tracker.est_delivery_date,
        checkpoints: tracker.tracking_details?.map((detail: any) => ({
          status: detail.status,
          location: `${detail.tracking_location?.city || ''}, ${detail.tracking_location?.state || ''} ${detail.tracking_location?.country || ''}`.trim(),
          timestamp: detail.datetime,
          description: detail.message,
          carrier: tracker.carrier
        })) || [],
        last_updated: tracker.updated_at,
        service_type: tracker.servicelevel?.name,
        origin: tracker.shipment?.from_address?.city,
        destination: tracker.shipment?.to_address?.city,
        is_delivered: tracker.status === 'delivered',
        provider: this.type,
        raw_response: tracker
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
        error: error.response?.data?.error?.message || error.message,
        provider: this.type,
        response_time: Date.now() - startTime
      };
    }
  }

  canHandle(request: TrackingRequest): boolean {
    // EasyPost supports major carriers and works well with UPS, FedEx, USPS, DHL
    const supportedCarriers = ['ups', 'fedex', 'usps', 'dhl_express', 'canada_post', 'royal_mail'];
    return !request.carrier || supportedCarriers.includes(request.carrier.toLowerCase());
  }

  async testConnection(): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await this.client.get('/trackers', { params: { page_size: 1 } });
      return { success: true };
    } catch (error: any) {
      return {
        success: false,
        error: error.response?.data?.error?.message || error.message
      };
    }
  }

  private mapEasyPostStatus(status: string): string {
    const statusMap: Record<string, string> = {
      'pre_transit': 'Pending',
      'in_transit': 'In Transit',
      'out_for_delivery': 'Out for Delivery',
      'delivered': 'Delivered',
      'available_for_pickup': 'Available for Pickup',
      'in_exception': 'Exception',
      'in_transit_to_destination': 'In Transit',
      'in_transit_to_uk': 'In Transit'
    };
    
    return statusMap[status] || 'Unknown';
  }
}