import { Router, Request, Response, NextFunction } from 'express';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { OrderIngestService } from '../../modules/ingest';
import { FeedbackService } from '../../modules/feedback';
import { AlertService } from '../../modules/alert';
import { NotificationService } from '../../modules/notification';
import { createLogger } from '../../shared/logging';
import { AppError } from '../../shared/errors';
import {
  IngestOrderDTO,
  UserCorrectionDTO,
  DeliveryAlertDTO,
  ParsedOrderResponseDTO,
} from '../../shared/types/dtos';

export function createIngestRouter(
  ingestService: OrderIngestService,
  feedbackService: FeedbackService,
  alertService: AlertService,
  notificationService: NotificationService
): Router {
  const router = Router();
  const logger = createLogger('IngestRouter');

  router.post('/ai/ingest-order', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { userId } = req.body;
      if (!userId) {
        return next(AppError.badRequest('userId is required'));
      }

      logger.info('Ingesting order', { userId });

      const ingestDTO = plainToInstance(IngestOrderDTO, req.body);
      const errors = await validate(ingestDTO);

      if (errors.length > 0) {
        const errorMessages = errors
          .map((e) => `${e.property}: ${Object.values(e.constraints || {}).join(', ')}`)
          .join('; ');
        return next(AppError.badRequest(`Validation failed: ${errorMessages}`));
      }

      const parsedOrder = ingestService.ingestOrder(userId, ingestDTO);

      // Create alerts for each shipment
      for (const shipment of parsedOrder.shipments) {
        const alerts = alertService.checkForAlerts(shipment);
        for (const alert of alerts) {
          notificationService.notifyDeliveryAlert(
            userId,
            'user',
            shipment.id,
            alert.message,
            alert.severity,
            { alertId: alert.id }
          );
        }
      }

      // If there are low confidence fields, mark them for review
      if (parsedOrder.lowConfidenceFields.length > 0) {
        feedbackService.markFieldsForReview(userId, parsedOrder.id, parsedOrder.lowConfidenceFields);

        // Notify about fields requiring review
        notificationService.notifyUserActionRequired(
          userId,
          'user',
          parsedOrder.order.id,
          'Some fields in your order require manual review',
          { lowConfidenceFields: parsedOrder.lowConfidenceFields }
        );
      }

      const response: ParsedOrderResponseDTO = {
        id: parsedOrder.id,
        rawData: parsedOrder.rawData,
        order: {
          id: parsedOrder.order.id,
          userId: parsedOrder.order.userId,
          orderNumber: parsedOrder.order.orderNumber,
          status: parsedOrder.order.status,
          totalAmount: parsedOrder.order.totalAmount,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          items: parsedOrder.order.items.map((item: any) => ({
            id: item.id,
            productId: item.productId,
            quantity: item.quantity,
            price: item.price,
          })),
          createdAt: parsedOrder.order.createdAt,
          updatedAt: parsedOrder.order.updatedAt,
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        shipments: parsedOrder.shipments.map((shipment: any) => ({
          id: shipment.id,
          orderId: shipment.orderId,
          trackingNumber: shipment.trackingNumber,
          carrier: shipment.carrier,
          status: shipment.status,
          estimatedDelivery: shipment.estimatedDelivery,
          actualDelivery: shipment.actualDelivery,
          createdAt: shipment.createdAt,
          updatedAt: shipment.updatedAt,
        })),
        lowConfidenceFields: parsedOrder.lowConfidenceFields,
        confidence: parsedOrder.confidence,
        createdAt: parsedOrder.createdAt,
        updatedAt: parsedOrder.updatedAt,
      };

      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  });

  router.post(
    '/ai/parsed-orders/:parsedOrderId/corrections',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { parsedOrderId } = req.params;
        const { userId } = req.body;

        if (!userId) {
          return next(AppError.badRequest('userId is required'));
        }

        logger.info('Submitting correction', { userId, parsedOrderId });

        const correctionDTO = plainToInstance(UserCorrectionDTO, req.body);
        const errors = await validate(correctionDTO);

        if (errors.length > 0) {
          const errorMessages = errors
            .map((e) => `${e.property}: ${Object.values(e.constraints || {}).join(', ')}`)
            .join('; ');
          return next(AppError.badRequest(`Validation failed: ${errorMessages}`));
        }

        const correction = feedbackService.submitCorrection(
          userId,
          parsedOrderId,
          correctionDTO.fieldName,
          correctionDTO.originalValue,
          correctionDTO.correctedValue,
          correctionDTO.reason
        );

        res.status(201).json({
          id: correction.id,
          userId: correction.userId,
          parsedOrderId: correction.parsedOrderId,
          fieldName: correction.fieldName,
          originalValue: correction.originalValue,
          correctedValue: correction.correctedValue,
          reason: correction.reason,
          createdAt: correction.createdAt,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  router.get('/ai/parsed-orders/:parsedOrderId/corrections', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { parsedOrderId } = req.params;
      logger.info('Fetching corrections', { parsedOrderId });

      const corrections = feedbackService.getCorrections(parsedOrderId);
      res.status(200).json(corrections);
    } catch (error) {
      next(error);
    }
  });

  router.get('/ai/parsed-orders/:parsedOrderId/audit-trail', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { parsedOrderId } = req.params;
      logger.info('Fetching audit trail', { parsedOrderId });

      const auditTrail = feedbackService.getAuditTrail(parsedOrderId);
      res.status(200).json(auditTrail);
    } catch (error) {
      next(error);
    }
  });

  router.post('/ai/shipments/:shipmentId/alerts', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { shipmentId } = req.params;
      const { orderId, message } = req.body;

      if (!orderId || !message) {
        return next(AppError.badRequest('orderId and message are required'));
      }

      logger.info('Creating custom alert', { shipmentId, orderId });

      const alertDTO = plainToInstance(DeliveryAlertDTO, {
        ...req.body,
        shipmentId,
      });
      const errors = await validate(alertDTO);

      if (errors.length > 0) {
        const errorMessages = errors
          .map((e) => `${e.property}: ${Object.values(e.constraints || {}).join(', ')}`)
          .join('; ');
        return next(AppError.badRequest(`Validation failed: ${errorMessages}`));
      }

      let alert;
      switch (alertDTO.alertType) {
        case 'address_issue':
          alert = alertService.createAddressIssueAlert(shipmentId, orderId, message);
          break;
        case 'delivery_delay':
          alert = alertService.createDeliveryDelayAlert(shipmentId, orderId, message);
          break;
        case 'high_value':
          alert = alertService.createHighValueAlert(shipmentId, orderId, message);
          break;
        case 'custom_review':
        default:
          alert = alertService.createCustomReviewAlert(shipmentId, orderId, message);
      }

      res.status(201).json(alert);
    } catch (error) {
      next(error);
    }
  });

  router.get('/ai/shipments/:shipmentId/alerts', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { shipmentId } = req.params;
      logger.info('Fetching alerts', { shipmentId });

      const alerts = alertService.getAlerts(shipmentId);
      res.status(200).json(alerts);
    } catch (error) {
      next(error);
    }
  });

  router.put('/ai/alerts/:alertId/resolve', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { alertId } = req.params;
      logger.info('Resolving alert', { alertId });

      alertService.resolveAlert(alertId);
      res.status(200).json({ id: alertId, resolved: true });
    } catch (error) {
      next(error);
    }
  });

  router.get('/ai/notifications/:recipientId', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { recipientId } = req.params;
      logger.info('Fetching notifications', { recipientId });

      const notifications = notificationService.getNotifications(recipientId);
      res.status(200).json(notifications);
    } catch (error) {
      next(error);
    }
  });

  router.post('/ai/notifications/send', async (req: Request, res: Response, next: NextFunction) => {
    try {
      logger.info('Sending pending notifications');

      const sent = await notificationService.sendPendingNotifications();
      res.status(200).json({ sent, message: `Sent ${sent} pending notifications` });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
