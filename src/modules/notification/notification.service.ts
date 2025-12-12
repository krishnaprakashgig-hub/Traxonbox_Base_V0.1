import { Logger, createLogger } from '../../shared/logging';
import { IStorageService } from '../../shared/storage';
import { NotificationPayload } from '../../shared/types';

export interface INotificationHandler {
  send(notification: NotificationPayload): Promise<boolean>;
}

export class MobileAppNotificationHandler implements INotificationHandler {
  private logger: Logger;

  constructor() {
    this.logger = createLogger('MobileAppNotificationHandler');
  }

  async send(notification: NotificationPayload): Promise<boolean> {
    this.logger.info('Sending notification to mobile app', {
      notificationId: notification.id,
      recipientId: notification.recipientId,
    });

    // Placeholder: In a real implementation, this would send to push notification service
    // For now, we just log and mark as sent
    return true;
  }
}

export class BackendNotificationHandler implements INotificationHandler {
  private logger: Logger;

  constructor() {
    this.logger = createLogger('BackendNotificationHandler');
  }

  async send(notification: NotificationPayload): Promise<boolean> {
    this.logger.info('Sending notification to backend', {
      notificationId: notification.id,
      recipientId: notification.recipientId,
    });

    // Placeholder: In a real implementation, this would call a backend webhook or API
    return true;
  }
}

export class NotificationService {
  private logger: Logger;
  private storage: IStorageService;
  private handlers: Map<string, INotificationHandler>;

  constructor(storage: IStorageService) {
    this.logger = createLogger('NotificationService');
    this.storage = storage;
    this.handlers = new Map();
    this.setupHandlers();
  }

  private setupHandlers(): void {
    this.handlers.set('mobile_app', new MobileAppNotificationHandler());
    this.handlers.set('backend', new BackendNotificationHandler());
  }

  notifyTrackingUpdate(
    recipientId: string,
    recipientType: 'mobile_app' | 'backend' | 'user',
    shipmentId: string,
    message: string,
    data: Record<string, unknown>
  ): NotificationPayload {
    const notification: NotificationPayload = {
      id: `notify-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'tracking_update',
      recipientId,
      recipientType,
      message,
      data: {
        ...data,
        shipmentId,
      },
      sent: false,
      createdAt: new Date(),
    };

    this.storage.saveNotification(notification);
    this.logger.info('Tracking update notification queued', {
      notificationId: notification.id,
      recipientId,
      shipmentId,
    });

    return notification;
  }

  notifyDeliveryAlert(
    recipientId: string,
    recipientType: 'mobile_app' | 'backend' | 'user',
    shipmentId: string,
    alertMessage: string,
    severity: 'low' | 'medium' | 'high',
    data: Record<string, unknown>
  ): NotificationPayload {
    const notification: NotificationPayload = {
      id: `notify-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'delivery_alert',
      recipientId,
      recipientType,
      message: alertMessage,
      data: {
        ...data,
        shipmentId,
        severity,
      },
      sent: false,
      createdAt: new Date(),
    };

    this.storage.saveNotification(notification);
    this.logger.info('Delivery alert notification queued', {
      notificationId: notification.id,
      recipientId,
      shipmentId,
      severity,
    });

    return notification;
  }

  notifyUserActionRequired(
    recipientId: string,
    recipientType: 'mobile_app' | 'backend' | 'user',
    orderId: string,
    message: string,
    data: Record<string, unknown>
  ): NotificationPayload {
    const notification: NotificationPayload = {
      id: `notify-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'user_action_required',
      recipientId,
      recipientType,
      message,
      data: {
        ...data,
        orderId,
      },
      sent: false,
      createdAt: new Date(),
    };

    this.storage.saveNotification(notification);
    this.logger.info('User action required notification queued', {
      notificationId: notification.id,
      recipientId,
      orderId,
    });

    return notification;
  }

  async sendPendingNotifications(): Promise<number> {
    const pending = this.storage.getPendingNotifications();
    this.logger.info('Processing pending notifications', { count: pending.length });

    let sent = 0;
    for (const notification of pending) {
      try {
        const handler = this.handlers.get(notification.recipientType);
        if (handler) {
          const success = await handler.send(notification);
          if (success) {
            this.storage.updateNotification(notification.id, true, new Date());
            sent++;
          }
        }
      } catch (error) {
        this.logger.error('Failed to send notification', {
          notificationId: notification.id,
          error: (error as Error).message,
        } as unknown as Error);
      }
    }

    this.logger.info('Pending notifications processed', { sent, total: pending.length });
    return sent;
  }

  getNotifications(recipientId: string): NotificationPayload[] {
    return this.storage.getNotifications(recipientId);
  }
}
