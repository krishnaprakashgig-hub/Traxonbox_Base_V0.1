import { Logger, createLogger } from '../../shared/logging';
import { IStorageService } from '../../shared/storage';
import { Order, Shipment, ParsedOrderData, TrackingRefreshJob } from '../../shared/types';
import { CreateOrderDTO, CreateShipmentDTO, IngestOrderDTO } from '../../shared/types/dtos';

export class OrderIngestService {
  private logger: Logger;
  private storage: IStorageService;

  constructor(storage: IStorageService) {
    this.logger = createLogger('OrderIngestService');
    this.storage = storage;
  }

  ingestOrder(userId: string, ingestData: IngestOrderDTO): ParsedOrderData {
    this.logger.info('Ingesting order', { userId, orderNumber: ingestData.orderNumber });

    const orderId = `order-${Date.now()}`;
    const parsedOrderId = `parsed-${orderId}`;

    // Create order
    const order = this.createOrderFromDTO(userId, orderId, ingestData.order);
    this.storage.saveOrder(order);

    // Create shipments if provided
    const shipments: Shipment[] = [];
    if (ingestData.shipments && ingestData.shipments.length > 0) {
      for (const shipmentDTO of ingestData.shipments) {
        const shipment = this.createShipmentFromDTO(orderId, shipmentDTO);
        this.storage.saveShipment(shipment);
        shipments.push(shipment);

        // Enqueue tracking refresh job for each shipment
        this.enqueueTrackingRefresh(shipment.id);
      }
    }

    // Create parsed order data
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawData: Record<string, unknown> = ingestData as any;
    const parsedOrder: ParsedOrderData = {
      id: parsedOrderId,
      rawData,
      order,
      shipments,
      lowConfidenceFields: ingestData.lowConfidenceFields || [],
      confidence: ingestData.confidence || 1.0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.storage.saveParsedOrder(parsedOrder);

    // Add audit entry for ingestion
    this.storage.addAuditEntry({
      id: `audit-${Date.now()}`,
      userId,
      action: 'ingest',
      parsedOrderId,
      details: {
        orderId,
        shipmentCount: shipments.length,
        confidence: parsedOrder.confidence,
      },
      createdAt: new Date(),
    });

    this.logger.info('Order ingested successfully', {
      parsedOrderId,
      orderId,
      shipmentCount: shipments.length,
    });

    return parsedOrder;
  }

  private createOrderFromDTO(userId: string, orderId: string, dto: CreateOrderDTO): Order {
    return {
      id: orderId,
      userId,
      orderNumber: dto.orderNumber,
      status: 'pending',
      totalAmount: dto.totalAmount,
      items: dto.items.map((item, index) => ({
        id: `item-${orderId}-${index}`,
        productId: item.productId,
        quantity: item.quantity,
        price: item.price,
      })),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  private createShipmentFromDTO(orderId: string, dto: CreateShipmentDTO): Shipment {
    const shipmentId = `shipment-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    return {
      id: shipmentId,
      orderId,
      trackingNumber: dto.trackingNumber,
      carrier: dto.carrier,
      status: 'pending',
      estimatedDelivery: dto.estimatedDelivery,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  private enqueueTrackingRefresh(shipmentId: string): void {
    const jobId = `refresh-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const job: TrackingRefreshJob = {
      id: jobId,
      shipmentId,
      status: 'pending',
      attempts: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.storage.enqueueRefreshJob(job);
    this.logger.debug('Tracking refresh job enqueued', { jobId, shipmentId });
  }

  getParsedOrder(parsedOrderId: string): ParsedOrderData | null {
    return this.storage.getParsedOrder(parsedOrderId);
  }

  getOrdersByUser(userId: string): Order[] {
    return this.storage
      .getAllOrders()
      .filter((order) => order.userId === userId);
  }
}
