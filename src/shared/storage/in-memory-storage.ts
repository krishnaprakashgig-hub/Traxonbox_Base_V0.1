import { Logger, createLogger } from '../logging';
import {
  Order,
  Shipment,
  TrackingEvent,
  ParsedOrderData,
  UserCorrection,
  AuditTrail,
  NotificationPayload,
  DeliveryAlert,
  TrackingRefreshJob,
} from '../types';

export interface IStorageService {
  // Orders
  saveOrder(order: Order): Order;
  getOrder(orderId: string): Order | null;
  getAllOrders(): Order[];

  // Shipments
  saveShipment(shipment: Shipment): Shipment;
  getShipment(shipmentId: string): Shipment | null;
  getShipmentsByOrder(orderId: string): Shipment[];

  // Tracking Events
  saveTrackingEvent(event: TrackingEvent): TrackingEvent;
  getTrackingEvents(shipmentId: string): TrackingEvent[];

  // Parsed Orders
  saveParsedOrder(data: ParsedOrderData): ParsedOrderData;
  getParsedOrder(parsedOrderId: string): ParsedOrderData | null;

  // User Corrections
  saveCorrection(correction: UserCorrection): UserCorrection;
  getCorrections(parsedOrderId: string): UserCorrection[];

  // Audit Trail
  addAuditEntry(entry: AuditTrail): AuditTrail;
  getAuditTrail(parsedOrderId: string): AuditTrail[];

  // Notifications
  saveNotification(notification: NotificationPayload): NotificationPayload;
  getNotifications(recipientId: string): NotificationPayload[];
  getPendingNotifications(): NotificationPayload[];
  updateNotification(notificationId: string, sent: boolean, sentAt?: Date): void;

  // Alerts
  saveAlert(alert: DeliveryAlert): DeliveryAlert;
  getAlert(alertId: string): DeliveryAlert | null;
  getAlerts(shipmentId: string): DeliveryAlert[];
  getUnresolvedAlerts(): DeliveryAlert[];
  updateAlert(alertId: string, resolved: boolean, resolvedAt?: Date): void;

  // Tracking Refresh Jobs
  enqueueRefreshJob(job: TrackingRefreshJob): TrackingRefreshJob;
  getPendingRefreshJobs(): TrackingRefreshJob[];
  updateRefreshJob(jobId: string, status: string, lastAttempt?: Date): void;
}

export class InMemoryStorageService implements IStorageService {
  private logger: Logger;
  private orders = new Map<string, Order>();
  private shipments = new Map<string, Shipment>();
  private trackingEvents = new Map<string, TrackingEvent[]>();
  private parsedOrders = new Map<string, ParsedOrderData>();
  private corrections = new Map<string, UserCorrection[]>();
  private auditTrails = new Map<string, AuditTrail[]>();
  private notifications = new Map<string, NotificationPayload>();
  private alerts = new Map<string, DeliveryAlert>();
  private refreshJobs = new Map<string, TrackingRefreshJob>();

  constructor() {
    this.logger = createLogger('InMemoryStorageService');
  }

  // Orders
  saveOrder(order: Order): Order {
    this.logger.debug('Saving order', { orderId: order.id });
    this.orders.set(order.id, order);
    return order;
  }

  getOrder(orderId: string): Order | null {
    this.logger.debug('Fetching order', { orderId });
    return this.orders.get(orderId) || null;
  }

  getAllOrders(): Order[] {
    this.logger.debug('Fetching all orders');
    return Array.from(this.orders.values());
  }

  // Shipments
  saveShipment(shipment: Shipment): Shipment {
    this.logger.debug('Saving shipment', { shipmentId: shipment.id });
    this.shipments.set(shipment.id, shipment);
    return shipment;
  }

  getShipment(shipmentId: string): Shipment | null {
    this.logger.debug('Fetching shipment', { shipmentId });
    return this.shipments.get(shipmentId) || null;
  }

  getShipmentsByOrder(orderId: string): Shipment[] {
    this.logger.debug('Fetching shipments for order', { orderId });
    return Array.from(this.shipments.values()).filter((s) => s.orderId === orderId);
  }

  // Tracking Events
  saveTrackingEvent(event: TrackingEvent): TrackingEvent {
    this.logger.debug('Saving tracking event', { eventId: event.id, shipmentId: event.shipmentId });
    const events = this.trackingEvents.get(event.shipmentId) || [];
    events.push(event);
    this.trackingEvents.set(event.shipmentId, events);
    return event;
  }

  getTrackingEvents(shipmentId: string): TrackingEvent[] {
    this.logger.debug('Fetching tracking events', { shipmentId });
    return this.trackingEvents.get(shipmentId) || [];
  }

  // Parsed Orders
  saveParsedOrder(data: ParsedOrderData): ParsedOrderData {
    this.logger.debug('Saving parsed order', { parsedOrderId: data.id });
    this.parsedOrders.set(data.id, data);
    return data;
  }

  getParsedOrder(parsedOrderId: string): ParsedOrderData | null {
    this.logger.debug('Fetching parsed order', { parsedOrderId });
    return this.parsedOrders.get(parsedOrderId) || null;
  }

  // User Corrections
  saveCorrection(correction: UserCorrection): UserCorrection {
    this.logger.debug('Saving user correction', { correctionId: correction.id });
    const corrections = this.corrections.get(correction.parsedOrderId) || [];
    corrections.push(correction);
    this.corrections.set(correction.parsedOrderId, corrections);
    return correction;
  }

  getCorrections(parsedOrderId: string): UserCorrection[] {
    this.logger.debug('Fetching corrections for parsed order', { parsedOrderId });
    return this.corrections.get(parsedOrderId) || [];
  }

  // Audit Trail
  addAuditEntry(entry: AuditTrail): AuditTrail {
    this.logger.debug('Adding audit entry', { entryId: entry.id });
    const trail = this.auditTrails.get(entry.parsedOrderId) || [];
    trail.push(entry);
    this.auditTrails.set(entry.parsedOrderId, trail);
    return entry;
  }

  getAuditTrail(parsedOrderId: string): AuditTrail[] {
    this.logger.debug('Fetching audit trail', { parsedOrderId });
    return this.auditTrails.get(parsedOrderId) || [];
  }

  // Notifications
  saveNotification(notification: NotificationPayload): NotificationPayload {
    this.logger.debug('Saving notification', { notificationId: notification.id });
    this.notifications.set(notification.id, notification);
    return notification;
  }

  getNotifications(recipientId: string): NotificationPayload[] {
    this.logger.debug('Fetching notifications for recipient', { recipientId });
    return Array.from(this.notifications.values()).filter((n) => n.recipientId === recipientId);
  }

  getPendingNotifications(): NotificationPayload[] {
    this.logger.debug('Fetching pending notifications');
    return Array.from(this.notifications.values()).filter((n) => !n.sent);
  }

  updateNotification(notificationId: string, sent: boolean, sentAt?: Date): void {
    this.logger.debug('Updating notification', { notificationId, sent });
    const notification = this.notifications.get(notificationId);
    if (notification) {
      notification.sent = sent;
      notification.sentAt = sentAt;
    }
  }

  // Alerts
  saveAlert(alert: DeliveryAlert): DeliveryAlert {
    this.logger.debug('Saving delivery alert', { alertId: alert.id });
    this.alerts.set(alert.id, alert);
    return alert;
  }

  getAlert(alertId: string): DeliveryAlert | null {
    this.logger.debug('Fetching alert', { alertId });
    return this.alerts.get(alertId) || null;
  }

  getAlerts(shipmentId: string): DeliveryAlert[] {
    this.logger.debug('Fetching alerts for shipment', { shipmentId });
    return Array.from(this.alerts.values()).filter((a) => a.shipmentId === shipmentId);
  }

  getUnresolvedAlerts(): DeliveryAlert[] {
    this.logger.debug('Fetching unresolved alerts');
    return Array.from(this.alerts.values()).filter((a) => !a.resolved);
  }

  updateAlert(alertId: string, resolved: boolean, resolvedAt?: Date): void {
    this.logger.debug('Updating alert', { alertId, resolved });
    const alert = this.alerts.get(alertId);
    if (alert) {
      alert.resolved = resolved;
      alert.resolvedAt = resolvedAt;
    }
  }

  // Tracking Refresh Jobs
  enqueueRefreshJob(job: TrackingRefreshJob): TrackingRefreshJob {
    this.logger.debug('Enqueuing refresh job', { jobId: job.id });
    this.refreshJobs.set(job.id, job);
    return job;
  }

  getPendingRefreshJobs(): TrackingRefreshJob[] {
    this.logger.debug('Fetching pending refresh jobs');
    return Array.from(this.refreshJobs.values()).filter((j) => j.status === 'pending');
  }

  updateRefreshJob(jobId: string, status: 'pending' | 'processing' | 'completed' | 'failed', lastAttempt?: Date): void {
    this.logger.debug('Updating refresh job', { jobId, status });
    const job = this.refreshJobs.get(jobId);
    if (job) {
      job.status = status;
      job.lastAttempt = lastAttempt;
      job.updatedAt = new Date();
    }
  }
}
