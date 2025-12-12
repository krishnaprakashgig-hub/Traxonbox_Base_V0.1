import { TrackingService } from '../tracking.service';
import { InMemoryCache } from '../../../shared/cache';

describe('TrackingService', () => {
  let trackingService: TrackingService;
  let cache: InMemoryCache;

  beforeEach(() => {
    cache = new InMemoryCache();
    trackingService = new TrackingService(cache);
  });

  it('should return null for non-existent shipment', () => {
    const tracking = trackingService.getShipmentTracking('non-existent');
    expect(tracking).toBeNull();
  });

  it('should return empty array for tracking events', () => {
    const events = trackingService.getTrackingEvents('shipment-1');
    expect(events).toEqual([]);
  });

  it('should use cache for tracking data', () => {
    const shipmentId = 'shipment-1';
    const trackingData = {
      id: shipmentId,
      orderId: 'order-1',
      trackingNumber: 'TRK001',
      carrier: 'FedEx',
      status: 'in_transit' as const,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    cache.set(`shipment:${shipmentId}`, trackingData);
    const result = trackingService.getShipmentTracking(shipmentId);
    expect(result).toEqual(trackingData);
  });
});
