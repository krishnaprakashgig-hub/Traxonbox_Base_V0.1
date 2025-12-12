import { Router, Request, Response, NextFunction } from 'express';
import { TrackingService } from '../../modules/tracking';
import { createLogger } from '../../shared/logging';
import { AppError } from '../../shared/errors';

export function createTrackingRouter(trackingService: TrackingService): Router {
  const router = Router();
  const logger = createLogger('TrackingRouter');

  router.get('/shipments/:shipmentId/tracking', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { shipmentId } = req.params;
      logger.info('Fetching tracking for shipment', { shipmentId });

      const tracking = trackingService.getShipmentTracking(shipmentId);
      if (!tracking) {
        return next(AppError.notFound('Shipment not found'));
      }

      res.status(200).json(tracking);
    } catch (error) {
      next(error);
    }
  });

  router.get('/shipments/:shipmentId/tracking-events', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { shipmentId } = req.params;
      logger.info('Fetching tracking events', { shipmentId });

      const events = trackingService.getTrackingEvents(shipmentId);
      res.status(200).json(events);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
