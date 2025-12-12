import { Logger, createLogger } from '../../shared/logging';
import { IStorageService } from '../../shared/storage';
import { DeliveryAlert, Shipment } from '../../shared/types';

export class AlertService {
  private logger: Logger;
  private storage: IStorageService;

  constructor(storage: IStorageService) {
    this.logger = createLogger('AlertService');
    this.storage = storage;
  }

  createAddressIssueAlert(shipmentId: string, orderId: string, message: string): DeliveryAlert {
    return this.createAlert(shipmentId, orderId, 'address_issue', 'high', message);
  }

  createDeliveryDelayAlert(shipmentId: string, orderId: string, message: string): DeliveryAlert {
    return this.createAlert(shipmentId, orderId, 'delivery_delay', 'medium', message);
  }

  createCustomReviewAlert(shipmentId: string, orderId: string, message: string): DeliveryAlert {
    return this.createAlert(shipmentId, orderId, 'custom_review', 'medium', message);
  }

  createHighValueAlert(shipmentId: string, orderId: string, message: string): DeliveryAlert {
    return this.createAlert(shipmentId, orderId, 'high_value', 'high', message);
  }

  private createAlert(
    shipmentId: string,
    orderId: string,
    alertType: 'address_issue' | 'delivery_delay' | 'custom_review' | 'high_value',
    severity: 'low' | 'medium' | 'high',
    message: string
  ): DeliveryAlert {
    const alert: DeliveryAlert = {
      id: `alert-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      shipmentId,
      orderId,
      alertType,
      severity,
      message,
      resolved: false,
      createdAt: new Date(),
    };

    this.storage.saveAlert(alert);

    this.logger.info('Delivery alert created', {
      alertId: alert.id,
      shipmentId,
      alertType,
      severity,
    });

    return alert;
  }

  checkForAlerts(shipment: Shipment): DeliveryAlert[] {
    const alerts: DeliveryAlert[] = [];

    // Check for delivery delay (estimated delivery passed)
    if (shipment.estimatedDelivery && new Date() > shipment.estimatedDelivery) {
      if (shipment.status !== 'delivered') {
        alerts.push(
          this.createDeliveryDelayAlert(
            shipment.id,
            shipment.orderId,
            `Delivery was estimated on ${shipment.estimatedDelivery.toDateString()} but has not been completed`
          )
        );
      }
    }

    return alerts;
  }

  resolveAlert(alertId: string): void {
    this.storage.updateAlert(alertId, true, new Date());
    this.logger.info('Alert resolved', { alertId });
  }

  getUnresolvedAlerts(): DeliveryAlert[] {
    return this.storage.getUnresolvedAlerts();
  }

  getAlerts(shipmentId: string): DeliveryAlert[] {
    return this.storage.getAlerts(shipmentId);
  }
}
