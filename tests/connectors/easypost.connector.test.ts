import axios from 'axios';
import { EasyPostConnector } from '../../src/connectors/providers/easypost.connector';
import { mockTrackingRequest, mockEasyPostResponse } from '../../utils/mock-data';

jest.mock('axios');

describe('EasyPostConnector', () => {
  let connector: EasyPostConnector;
  let mockAxios: jest.Mocked<typeof axios>;

  beforeEach(() => {
    mockAxios = axios as jest.Mocked<typeof axios>;
    connector = new EasyPostConnector({
      api_key: 'test-api-key'
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should initialize with correct configuration', () => {
      expect(connector.name).toBe('EasyPost');
      expect(connector.type).toBe('easypost');
    });
  });

  describe('canHandle', () => {
    it('should return true for supported carriers', () => {
      const supportedRequest = { ...mockTrackingRequest, carrier: 'ups' };
      expect(connector.canHandle(supportedRequest)).toBe(true);
    });

    it('should return true when no carrier is specified', () => {
      const noCarrierRequest = { ...mockTrackingRequest, carrier: undefined };
      expect(connector.canHandle(noCarrierRequest)).toBe(true);
    });

    it('should return false for unsupported carriers', () => {
      const unsupportedRequest = { ...mockTrackingRequest, carrier: 'unknown-carrier' };
      expect(connector.canHandle(unsupportedRequest)).toBe(false);
    });
  });

  describe('track', () => {
    it('should successfully track a shipment', async () => {
      const createResponse = { data: { tracker: mockEasyPostResponse.tracker } };
      mockAxios.post.mockResolvedValue(createResponse);

      const result = await connector.track(mockTrackingRequest);

      expect(result.success).toBe(true);
      expect(result.data?.tracking_number).toBe('1Z999AA1234567890');
      expect(result.data?.carrier).toBe('ups');
      expect(result.data?.current_status).toBe('In Transit');
      expect(result.data?.checkpoints).toHaveLength(2);
      expect(result.provider).toBe('easypost');
      
      expect(mockAxios.post).toHaveBeenCalledWith('/trackers', {
        tracker: {
          tracking_code: '1Z999AA1234567890',
          carrier: 'ups'
        }
      });
    });

    it('should handle existing tracker conflicts', async () => {
      const conflictError = new Error('Tracker already exists');
      (conflictError as any).response = { status: 409 };
      mockAxios.post.mockRejectedValue(conflictError);

      const fetchResponse = { 
        data: { 
          trackers: [mockEasyPostResponse.tracker] 
        } 
      };
      mockAxios.get.mockResolvedValue(fetchResponse);

      const result = await connector.track(mockTrackingRequest);

      expect(result.success).toBe(true);
      expect(mockAxios.post).toHaveBeenCalledTimes(1);
      expect(mockAxios.get).toHaveBeenCalledWith('/trackers', {
        params: { tracking_code: '1Z999AA1234567890' }
      });
    });

    it('should handle tracker creation failure', async () => {
      const error = new Error('Failed to create tracker');
      (error as any).response = {
        data: { error: { message: 'Invalid tracking code' } }
      };
      mockAxios.post.mockRejectedValue(error);

      const result = await connector.track(mockTrackingRequest);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid tracking code');
    });
  });

  describe('testConnection', () => {
    it('should successfully test connection', async () => {
      const mockResponse = { data: { trackers: [] } };
      mockAxios.get.mockResolvedValue(mockResponse);

      const result = await connector.testConnection();

      expect(result.success).toBe(true);
      expect(mockAxios.get).toHaveBeenCalledWith('/trackers', { params: { page_size: 1 } });
    });

    it('should handle connection test failures', async () => {
      const error = new Error('API key invalid');
      (error as any).response = {
        data: { error: { message: 'Unauthorized' } }
      };
      mockAxios.get.mockRejectedValue(error);

      const result = await connector.testConnection();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Unauthorized');
    });
  });

  describe('status mapping', () => {
    it('should map EasyPost status codes correctly', () => {
      const mapStatus = (connector as any).mapEasyPostStatus.bind(connector);

      expect(mapStatus('pre_transit')).toBe('Pending');
      expect(mapStatus('in_transit')).toBe('In Transit');
      expect(mapStatus('out_for_delivery')).toBe('Out for Delivery');
      expect(mapStatus('delivered')).toBe('Delivered');
      expect(mapStatus('available_for_pickup')).toBe('Available for Pickup');
      expect(mapStatus('in_exception')).toBe('Exception');
      expect(mapStatus('unknown_status')).toBe('Unknown');
    });
  });
});