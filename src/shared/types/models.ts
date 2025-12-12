export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Order {
  id: string;
  userId: string;
  orderNumber: string;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  totalAmount: number;
  items: OrderItem[];
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderItem {
  id: string;
  productId: string;
  quantity: number;
  price: number;
}

export interface Shipment {
  id: string;
  orderId: string;
  trackingNumber: string;
  carrier: string;
  status: 'pending' | 'in_transit' | 'delivered' | 'failed';
  estimatedDelivery?: Date;
  actualDelivery?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface TrackingEvent {
  id: string;
  shipmentId: string;
  timestamp: Date;
  status: string;
  location?: string;
  details?: string;
  createdAt: Date;
}

export interface ParsedOrderData {
  id: string;
  rawData: Record<string, unknown>;
  order: Order;
  shipments: Array<Shipment & { confidence?: Record<string, number> }>;
  lowConfidenceFields: string[];
  confidence: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserCorrection {
  id: string;
  userId: string;
  parsedOrderId: string;
  fieldName: string;
  originalValue: unknown;
  correctedValue: unknown;
  reason?: string;
  createdAt: Date;
}

export interface AuditTrail {
  id: string;
  userId: string;
  action: 'correction' | 'review' | 'ingest';
  parsedOrderId: string;
  details: Record<string, unknown>;
  createdAt: Date;
}

export interface NotificationPayload {
  id: string;
  type: 'tracking_update' | 'delivery_alert' | 'user_action_required';
  recipientId: string;
  recipientType: 'mobile_app' | 'backend' | 'user';
  message: string;
  data: Record<string, unknown>;
  sent: boolean;
  createdAt: Date;
  sentAt?: Date;
}

export interface DeliveryAlert {
  id: string;
  shipmentId: string;
  orderId: string;
  alertType: 'address_issue' | 'delivery_delay' | 'custom_review' | 'high_value';
  severity: 'low' | 'medium' | 'high';
  message: string;
  resolved: boolean;
  createdAt: Date;
  resolvedAt?: Date;
}

export interface TrackingRefreshJob {
  id: string;
  shipmentId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  attempts: number;
  lastAttempt?: Date;
  nextRetry?: Date;
  createdAt: Date;
  updatedAt: Date;
}
