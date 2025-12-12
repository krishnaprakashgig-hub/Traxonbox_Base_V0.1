import axios from 'axios';
import { ShipEngineConnector } from '../../src/connectors/providers/shipengine.connector';
import { mockTrackingRequest, mockShipEngineResponse } from '../../utils/mock-data';

jest.mock('axios');

describe('ShipEngineConnector', () => {
  let connector: ShipEngineConnector;
  let mockAxios: jest.Mocked<typeof axios>;

  beforeEach(() => {
    mockAxios = axios as jest.Mocked<typeof axios>;
    connector = new ShipEngineConnector({
      api_key: 'test-api-key'
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should initialize with correct configuration', () => {
      expect(connector.name).toBe('ShipEngine');
      expect(connector.type).toBe('shipengine');
    });
  });

  describe('canHandle', () => {
    it('should return true for supported carriers', () => {
      const supportedRequest = { ...mockTrackingRequest, carrier: 'usps' };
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
    it('should successfully track a shipment with supported carrier', async () => {
      const mockResponse = { data: mockShipEngineResponse };
      mockAxios.get.mockResolvedValue(mockResponse);

      const result = await connector.track(mockTrackingRequest);

      expect(result.success).toBe(true);
      expect(result.data?.tracking_number).toBe('1Z999AA1234567890');
      expect(result.data?.carrier).toBe('ups');
      expect(result.data?.current_status).toBe('In Transit');
      expect(result.data?.checkpoints).toHaveLength(2);
      expect(result.provider).toBe('shipengine');
      
      expect(mockAxios.get).toHaveBeenCalledWith('/tracking', {
        params: {
          carrier_id: 'se-123458',
          tracking_number: '1Z999AA1234567890'
        }
      });
    });

    it('should handle unsupported carriers', async () => {
      const unsupportedRequest = { ...mockTrackingRequest, carrier: 'unknown-carrier' };

      const result = await connector.track(unsupportedRequest);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Unsupported carrier');
      expect(mockAxios.get).not.toHaveBeenCalled();
    });

    it('should handle API errors gracefully', async () => {
      const error = new Error('API Error');
      (error as any).response = {
        data: { message: 'Invalid tracking number' }
      };
      mockAxios.get.mockRejectedValue(error);

      const result = await connector.track(mockTrackingRequest);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid tracking number');
      expect(result.provider).toBe('shipengine');
    });
  });

  describe('testConnection', () => {
    it('should successfully test connection', async () => {
      const mockResponse = { data: { carriers: [] } };
      mockAxios.get.mockResolvedValue(mockResponse);

      const result = await connector.testConnection();

      expect(result.success).toBe(true);
      expect(mockAxios.get).toHaveBeenCalledWith('/carriers');
    });
  });

  describe('carrier ID mapping', () => {
    it('should return correct carrier IDs for supported carriers', () => {
      const getCarrierId = (connector as any).getCarrierId.bind(connector);

      expect(getCarrierId('usps')).toBe('se-123456');
      expect(getCarrierId('fedex')).toBe('se-123457');
      expect(getCarrierId('ups')).toBe('se-123458');
      expect(getCarrierId('dhl_express')).toBe('se-123459');
      expect(getCarrierId('canada_post')).toBe('se-123460');
    });

    it('should return null for unsupported carriers', () => {
      const getCarrierId = (connector as any).getCarrierId.bind(connector);
      expect(getCarrierId('unknown')).toBeNull();
      expect(getCarrierId('')).toBeNull();
      expect(getCarrierId(undefined)).toBeNull();
    });
  });

  describe('status mapping', () => {
    it('should map ShipEngine status codes correctly', () => {
      const mapStatus = (connector as any).mapShipEngineStatus.bind(connector);

      expect(mapStatus('I')).toBe('In Transit');
      expect(mapStatus('D')).toBe('Delivered');
      expect(mapStatus('X')).toBe('Exception');
      expect(mapStatus('P')).toBe('In Transit');
      expect(mapStatus('M')).toBe('Out for Delivery');
      expect(mapStatus('Unknown')).toBe('Unknown');
    });
  });
});