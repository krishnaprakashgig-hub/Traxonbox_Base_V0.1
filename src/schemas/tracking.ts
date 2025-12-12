export interface TrackingCheckpoint {
  status: string;
  location: string;
  timestamp: string;
  description?: string;
  carrier?: string;
}

export interface TrackingResponse {
  tracking_number: string;
  carrier: string;
  current_status: string;
  current_location?: string;
  eta?: string;
  checkpoints: TrackingCheckpoint[];
  last_updated: string;
  service_type?: string;
  origin?: string;
  destination?: string;
  is_delivered: boolean;
  provider: 'aftership' | 'shipengine' | 'easypost' | 'scraper';
  raw_response?: any;
}

export interface TrackingRequest {
  tracking_number: string;
  carrier?: string;
  service_type?: string;
  origin?: string;
  destination?: string;
  metadata?: Record<string, any>;
}

export interface ProviderConfig {
  api_key?: string;
  rate_limit?: {
    requests: number;
    window: number; // in seconds
  };
  timeout?: number;
  retry_attempts?: number;
}

export type ProviderType = 'aftership' | 'shipengine' | 'easypost' | 'scraper';

export interface ConnectorResult {
  success: boolean;
  data?: TrackingResponse;
  error?: string;
  provider: ProviderType;
  response_time?: number;
}

export interface ScraperConfig {
  url_template: string;
  selectors: {
    status: string;
    location: string;
    checkpoints: string;
    eta?: string;
  };
  rate_limit?: {
    requests: number;
    window: number;
  };
}