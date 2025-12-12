import { ParsingService } from '../parsing.service';

describe('ParsingService', () => {
  let parsingService: ParsingService;

  beforeEach(() => {
    parsingService = new ParsingService();
  });

  it('should parse valid JSON data', () => {
    const data = { trackingNumber: 'TRK001', carrier: 'FedEx' };
    const result = parsingService.parseTrackingData(JSON.stringify(data));
    expect(result).toEqual(data);
  });

  it('should throw error for invalid JSON', () => {
    expect(() => parsingService.parseTrackingData('invalid json')).toThrow();
  });

  it('should parse shipment info', () => {
    const data = {
      trackingNumber: 'TRK001',
      carrier: 'FedEx',
      status: 'in_transit',
    };
    const result = parsingService.parseShipmentInfo(data);
    expect(result.trackingNumber).toBe('TRK001');
    expect(result.carrier).toBe('FedEx');
    expect(result.status).toBe('in_transit');
  });
});
