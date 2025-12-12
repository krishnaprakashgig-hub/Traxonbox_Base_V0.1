import axios from 'axios';
import { AfterShipConnector } from '../../../src/connectors/providers/aftership.connector';
import { mockTrackingRequest, mockAfterShipResponse } from '../../utils/mock-data';

jest.mock('axios');

describe('AfterShipConnector', () => {
  let connector: AfterShipConnector;
  let mockAxios: jest.Mocked<typeof axios>;

  beforeEach(() => {
    mockAxios = axios as jest.Mocked<typeof axios>;
    connector = new AfterShipConnector({
      api_key: 'test-api-key'
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should initialize with correct configuration', () => {
      expect(connector.name).toBe('AfterShip');
      expect(connector.type).toBe('aftership');
    });
  });

  describe('canHandle', () => {
    it('should return true for any tracking request', () => {
      expect(connector.canHandle(mockTrackingRequest)).toBe(true);
    });
  });

  describe('track', () => {
    it('should successfully track a shipment', async () => {
      const mockResponse = {
        data: mockAfterShipResponse
      };
      mockAxios.post.mockResolvedValue(mockResponse);

      const result = await connector.track(mockTrackingRequest);

      expect(result.success).toBe(true);
      expect(result.data?.tracking_number).toBe('1Z999AA1234567890');
      expect(result.data?.carrier).toBe('ups');
      expect(result.data?.current_status).toBe('In Transit');
      expect(result.data?.checkpoints).toHaveLength(2);
      expect(result.provider).toBe('aftership');
      expect(mockAxios.post).toHaveBeenCalledWith('/trackings', {
        tracking: {
          tracking_number: '1Z999AA1234567890',
          slug: 'ups'
        }
      });
    });

    it('should handle API errors gracefully', async () => {
      const error = new Error('API Error');
      (error as any).response = {
        data: { message: 'Invalid tracking number' }
      };
      mockAxios.post.mockRejectedValue(error);

      const result = await connector.track(mockTrackingRequest);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid tracking number');
      expect(result.provider).toBe('aftership');
    });

    it('should handle requests that cannot be handled', async () => {
      const invalidRequest = { ...mockTrackingRequest, tracking_number: '' };
      
      const result = await connector.track(invalidRequest);

      expect(result.success).toBe(false);
      expect(result.error).toContain('cannot handle this request');
    });
  });

  describe('testConnection', () => {
    it('should successfully test connection', async () => {
      const mockResponse = { data: { couriers: [] } };
      mockAxios.get.mockResolvedValue(mockResponse);

      const result = await connector.testConnection();

      expect(result.success).toBe(true);
      expect(result.error).toBeUndefined();
      expect(mockAxios.get).toHaveBeenCalledWith('/couriers');
    });

    it('should handle connection test failures', async () => {
      const error = new Error('Connection failed');
      (error as any).response = {
        data: { message: 'Invalid API key' }
      };
      mockAxios.get.mockRejectedValue(error);

      const result = await connector.testConnection();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid API key');
    });
  });

  describe('status mapping', () => {
    it('should map AfterShip status tags correctly', () => {
      const testCases = [
        { tag: 'Pending', expected: 'Pending' },
        { tag: 'InfoReceived', expected: 'In Transit' },
        { tag: 'InTransit', expected: 'In Transit' },
        { tag: 'OutForDelivery', expected: 'Out for Delivery' },
        { tag: 'Delivered', expected: 'Delivered' },
        { tag: 'Exception', expected: 'Exception' },
        { tag: 'UnknownTag', expected: 'Unknown' }
      ];

      // Access private method for testing
      const mapStatus = (connector as any).mapAfterShipStatus.bind(connector);

      testCases.forEach(({ tag, expected }) => {
        expect(mapStatus(tag)).toBe(expected);
      });
    });
  });
});