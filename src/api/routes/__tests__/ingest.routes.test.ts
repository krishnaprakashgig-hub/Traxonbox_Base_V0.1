import request from 'supertest';
import { Express } from 'express';
import { createApp } from '../../../app';

describe('Ingest Routes Integration Tests', () => {
  let app: Express;

  beforeEach(() => {
    const appInstance = createApp();
    app = appInstance.getApp();
  });

  describe('POST /api/ai/ingest-order', () => {
    it('should ingest a complete order with shipments', async () => {
      const ingestPayload = {
        userId: 'user-123',
        orderNumber: 'ORD-001',
        confidence: 0.95,
        order: {
          userId: 'user-123',
          orderNumber: 'ORD-001',
          totalAmount: 199.99,
          items: [
            {
              productId: 'prod-1',
              quantity: 2,
              price: 99.99,
            },
          ],
        },
        shipments: [
          {
            orderId: 'order-1',
            trackingNumber: 'TRK-001',
            carrier: 'UPS',
            estimatedDelivery: new Date(Date.now() + 86400000).toISOString(),
          },
        ],
      };

      const response = await request(app)
        .post('/api/ai/ingest-order')
        .send(ingestPayload)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.order.orderNumber).toBe('ORD-001');
      expect(response.body.shipments).toHaveLength(1);
      expect(response.body.shipments[0].trackingNumber).toBe('TRK-001');
      expect(response.body.confidence).toBe(0.95);
    });

    it('should create alerts for low-confidence fields', async () => {
      const ingestPayload = {
        userId: 'user-456',
        orderNumber: 'ORD-002',
        confidence: 0.65,
        lowConfidenceFields: ['recipientName', 'address'],
        order: {
          userId: 'user-456',
          orderNumber: 'ORD-002',
          totalAmount: 299.99,
          items: [
            {
              productId: 'prod-2',
              quantity: 1,
              price: 299.99,
            },
          ],
        },
        shipments: [],
      };

      const response = await request(app)
        .post('/api/ai/ingest-order')
        .send(ingestPayload)
        .expect(201);

      expect(response.body.lowConfidenceFields).toContain('recipientName');
      expect(response.body.lowConfidenceFields).toContain('address');

      // Verify audit trail was created
      const auditResponse = await request(app)
        .get(`/api/ai/parsed-orders/${response.body.id}/audit-trail`)
        .expect(200);

      expect(auditResponse.body).toHaveLength(2);
      expect(auditResponse.body[0].action).toBe('ingest');
      expect(auditResponse.body[1].action).toBe('review');
    });

    it('should return 400 for missing required fields', async () => {
      const invalidPayload = {
        orderNumber: 'ORD-003',
        order: {
          userId: 'user-789',
          orderNumber: 'ORD-003',
          totalAmount: 199.99,
          items: [],
        },
      };

      const response = await request(app)
        .post('/api/ai/ingest-order')
        .send(invalidPayload)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error.message).toContain('userId');
    });

    it('should enqueue tracking refresh jobs for shipments', async () => {
      const ingestPayload = {
        userId: 'user-999',
        orderNumber: 'ORD-004',
        order: {
          userId: 'user-999',
          orderNumber: 'ORD-004',
          totalAmount: 99.99,
          items: [
            {
              productId: 'prod-3',
              quantity: 1,
              price: 99.99,
            },
          ],
        },
        shipments: [
          {
            orderId: 'order-999',
            trackingNumber: 'TRK-999',
            carrier: 'FedEx',
          },
        ],
      };

      const response = await request(app)
        .post('/api/ai/ingest-order')
        .send(ingestPayload)
        .expect(201);

      expect(response.body.shipments).toHaveLength(1);
      // In real implementation, would verify refresh job in queue
    });
  });

  describe('POST /api/ai/parsed-orders/:parsedOrderId/corrections', () => {
    let parsedOrderId: string;

    beforeEach(async () => {
      const ingestPayload = {
        userId: 'user-corr-1',
        orderNumber: 'ORD-CORR-001',
        order: {
          userId: 'user-corr-1',
          orderNumber: 'ORD-CORR-001',
          totalAmount: 150.0,
          items: [
            {
              productId: 'prod-corr',
              quantity: 1,
              price: 150.0,
            },
          ],
        },
        shipments: [],
      };

      const response = await request(app)
        .post('/api/ai/ingest-order')
        .send(ingestPayload);

      parsedOrderId = response.body.id;
    });

    it('should accept a user correction', async () => {
      const correctionPayload = {
        userId: 'user-corr-1',
        parsedOrderId,
        fieldName: 'recipientName',
        originalValue: 'John Doe',
        correctedValue: 'Jane Doe',
        reason: 'Incorrect first name',
      };

      const response = await request(app)
        .post(`/api/ai/parsed-orders/${parsedOrderId}/corrections`)
        .send(correctionPayload)
        .expect(201);

      expect(response.body.fieldName).toBe('recipientName');
      expect(response.body.correctedValue).toBe('Jane Doe');
      expect(response.body.reason).toBe('Incorrect first name');
    });

    it('should create audit trail for corrections', async () => {
      const correctionPayload = {
        userId: 'user-corr-1',
        parsedOrderId,
        fieldName: 'address',
        originalValue: '123 Main St',
        correctedValue: '456 Oak Ave',
        reason: 'Wrong address',
      };

      await request(app)
        .post(`/api/ai/parsed-orders/${parsedOrderId}/corrections`)
        .send(correctionPayload)
        .expect(201);

      const auditResponse = await request(app)
        .get(`/api/ai/parsed-orders/${parsedOrderId}/audit-trail`)
        .expect(200);

      const correctionAudit = auditResponse.body.find(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (entry: any) => entry.action === 'correction'
      );

      expect(correctionAudit).toBeDefined();
      expect(correctionAudit.details.fieldName).toBe('address');
    });

    it('should retrieve all corrections for a parsed order', async () => {
      const corrections = [
        {
          userId: 'user-corr-1',
          parsedOrderId,
          fieldName: 'field1',
          correctedValue: 'value1',
        },
        {
          userId: 'user-corr-1',
          parsedOrderId,
          fieldName: 'field2',
          correctedValue: 'value2',
        },
      ];

      for (const correction of corrections) {
        await request(app)
          .post(`/api/ai/parsed-orders/${parsedOrderId}/corrections`)
          .send(correction)
          .expect(201);
      }

      const response = await request(app)
        .get(`/api/ai/parsed-orders/${parsedOrderId}/corrections`)
        .expect(200);

      expect(response.body).toHaveLength(2);
      expect(response.body[0].fieldName).toBe('field1');
      expect(response.body[1].fieldName).toBe('field2');
    });
  });

  describe('POST /api/ai/shipments/:shipmentId/alerts', () => {
    it('should create an address issue alert', async () => {
      const alertPayload = {
        orderId: 'order-alert-1',
        message: 'Address appears invalid',
        alertType: 'address_issue',
        severity: 'high',
      };

      const response = await request(app)
        .post('/api/ai/shipments/shipment-alert-1/alerts')
        .send(alertPayload)
        .expect(201);

      expect(response.body.alertType).toBe('address_issue');
      expect(response.body.severity).toBe('high');
      expect(response.body.resolved).toBe(false);
    });

    it('should create a delivery delay alert', async () => {
      const alertPayload = {
        orderId: 'order-alert-2',
        message: 'Delivery is delayed',
        alertType: 'delivery_delay',
        severity: 'medium',
      };

      const response = await request(app)
        .post('/api/ai/shipments/shipment-alert-2/alerts')
        .send(alertPayload)
        .expect(201);

      expect(response.body.alertType).toBe('delivery_delay');
      expect(response.body.severity).toBe('medium');
    });

    it('should retrieve alerts for a shipment', async () => {
      const shipmentId = 'shipment-alert-3';

      const alerts = [
        {
          orderId: 'order-3',
          message: 'First alert',
          alertType: 'custom_review',
          severity: 'low',
        },
        {
          orderId: 'order-3',
          message: 'Second alert',
          alertType: 'high_value',
          severity: 'high',
        },
      ];

      for (const alert of alerts) {
        await request(app)
          .post(`/api/ai/shipments/${shipmentId}/alerts`)
          .send(alert)
          .expect(201);
      }

      const response = await request(app)
        .get(`/api/ai/shipments/${shipmentId}/alerts`)
        .expect(200);

      expect(response.body).toHaveLength(2);
    });

    it('should resolve an alert', async () => {
      const shipmentId = 'shipment-alert-4';
      const alertPayload = {
        orderId: 'order-4',
        message: 'Test alert',
        alertType: 'custom_review',
        severity: 'medium',
      };

      const createResponse = await request(app)
        .post(`/api/ai/shipments/${shipmentId}/alerts`)
        .send(alertPayload)
        .expect(201);

      const alertId = createResponse.body.id;

      const resolveResponse = await request(app)
        .put(`/api/ai/alerts/${alertId}/resolve`)
        .expect(200);

      expect(resolveResponse.body.resolved).toBe(true);
    });
  });

  describe('Notification System', () => {
    it('should queue notifications for tracking updates', async () => {
      const ingestPayload = {
        userId: 'user-notify-1',
        orderNumber: 'ORD-NOTIFY-001',
        order: {
          userId: 'user-notify-1',
          orderNumber: 'ORD-NOTIFY-001',
          totalAmount: 100.0,
          items: [
            {
              productId: 'prod-notify',
              quantity: 1,
              price: 100.0,
            },
          ],
        },
        shipments: [
          {
            orderId: 'order-notify-1',
            trackingNumber: 'TRK-NOTIFY-001',
            carrier: 'UPS',
          },
        ],
      };

      await request(app)
        .post('/api/ai/ingest-order')
        .send(ingestPayload)
        .expect(201);

      const notifications = await request(app)
        .get(`/api/ai/notifications/user-notify-1`)
        .expect(200);

      expect(Array.isArray(notifications.body)).toBe(true);
    });

    it('should send pending notifications', async () => {
      const response = await request(app)
        .post('/api/ai/notifications/send')
        .expect(200);

      expect(response.body).toHaveProperty('sent');
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('Audit Trail', () => {
    it('should create and retrieve complete audit trail', async () => {
      const ingestPayload = {
        userId: 'user-audit-1',
        orderNumber: 'ORD-AUDIT-001',
        confidence: 0.8,
        lowConfidenceFields: ['field1'],
        order: {
          userId: 'user-audit-1',
          orderNumber: 'ORD-AUDIT-001',
          totalAmount: 200.0,
          items: [
            {
              productId: 'prod-audit',
              quantity: 1,
              price: 200.0,
            },
          ],
        },
        shipments: [],
      };

      const ingestResponse = await request(app)
        .post('/api/ai/ingest-order')
        .send(ingestPayload)
        .expect(201);

      const parsedOrderId = ingestResponse.body.id;

      const correctionPayload = {
        userId: 'user-audit-1',
        parsedOrderId,
        fieldName: 'field1',
        originalValue: 'old',
        correctedValue: 'new',
        reason: 'Correction test',
      };

      await request(app)
        .post(`/api/ai/parsed-orders/${parsedOrderId}/corrections`)
        .send(correctionPayload)
        .expect(201);

      const auditResponse = await request(app)
        .get(`/api/ai/parsed-orders/${parsedOrderId}/audit-trail`)
        .expect(200);

      expect(auditResponse.body.length).toBeGreaterThanOrEqual(2);

      const ingestEntry = auditResponse.body.find(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (entry: any) => entry.action === 'ingest'
      );
      expect(ingestEntry).toBeDefined();

      const correctionEntry = auditResponse.body.find(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (entry: any) => entry.action === 'correction'
      );
      expect(correctionEntry).toBeDefined();
    });
  });

  describe('End-to-End Order Flow', () => {
    it('should handle complete order ingestion with feedback flow', async () => {
      // Step 1: Ingest order
      const ingestPayload = {
        userId: 'user-e2e-1',
        orderNumber: 'ORD-E2E-001',
        confidence: 0.7,
        lowConfidenceFields: ['recipientName'],
        order: {
          userId: 'user-e2e-1',
          orderNumber: 'ORD-E2E-001',
          totalAmount: 250.0,
          items: [
            {
              productId: 'prod-e2e-1',
              quantity: 2,
              price: 125.0,
            },
          ],
        },
        shipments: [
          {
            orderId: 'order-e2e-1',
            trackingNumber: 'TRK-E2E-001',
            carrier: 'DHL',
            estimatedDelivery: new Date(Date.now() + 172800000).toISOString(),
          },
        ],
      };

      const ingestResponse = await request(app)
        .post('/api/ai/ingest-order')
        .send(ingestPayload)
        .expect(201);

      expect(ingestResponse.body).toHaveProperty('id');
      const parsedOrderId = ingestResponse.body.id;

      // Step 2: Submit correction
      const correctionPayload = {
        userId: 'user-e2e-1',
        parsedOrderId,
        fieldName: 'recipientName',
        originalValue: 'Jon Smith',
        correctedValue: 'John Smith',
        reason: 'Typo correction',
      };

      const correctionResponse = await request(app)
        .post(`/api/ai/parsed-orders/${parsedOrderId}/corrections`)
        .send(correctionPayload)
        .expect(201);

      expect(correctionResponse.body).toHaveProperty('id');

      // Step 3: Verify corrections are stored
      const correctionsResponse = await request(app)
        .get(`/api/ai/parsed-orders/${parsedOrderId}/corrections`)
        .expect(200);

      expect(correctionsResponse.body).toHaveLength(1);
      expect(correctionsResponse.body[0].fieldName).toBe('recipientName');

      // Step 4: Verify audit trail
      const auditResponse = await request(app)
        .get(`/api/ai/parsed-orders/${parsedOrderId}/audit-trail`)
        .expect(200);

      expect(auditResponse.body.length).toBeGreaterThanOrEqual(2);

      // Step 5: Create alert for the shipment
      const shipmentId = ingestResponse.body.shipments[0].id;
      const alertPayload = {
        orderId: ingestResponse.body.order.id,
        message: 'Delivery approaching',
        alertType: 'custom_review',
        severity: 'low',
      };

      const alertResponse = await request(app)
        .post(`/api/ai/shipments/${shipmentId}/alerts`)
        .send(alertPayload)
        .expect(201);

      expect(alertResponse.body).toHaveProperty('id');

      // Step 6: Verify notifications were queued
      const notificationsResponse = await request(app)
        .get(`/api/ai/notifications/user-e2e-1`)
        .expect(200);

      expect(Array.isArray(notificationsResponse.body)).toBe(true);
    });
  });
});
