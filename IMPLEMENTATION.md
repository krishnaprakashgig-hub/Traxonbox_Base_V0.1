# Order Ingestion, Feedback Logging, and Tracking System Implementation

## Overview
This implementation provides a complete system for ingesting orders with AI-parsed data, capturing user feedback and corrections, managing delivery alerts, and orchestrating notifications to mobile apps and backend services.

## API Endpoints

### Order Ingestion
- **POST `/api/ai/ingest-order`** - Ingest parsed orders with shipments
  - Accepts `userId`, `orderNumber`, `order` (with items), `shipments`, optional `confidence` and `lowConfidenceFields`
  - Returns complete parsed order data with associated shipments
  - Auto-creates tracking refresh jobs for shipments
  - Generates notifications for low-confidence fields

### Feedback & Corrections
- **POST `/api/ai/parsed-orders/:parsedOrderId/corrections`** - Submit user correction
  - Records user corrections to parsed fields
  - Creates audit entry for correction
  - Supports optional reason field

- **GET `/api/ai/parsed-orders/:parsedOrderId/corrections`** - Retrieve all corrections for an order
  - Returns all user corrections submitted for the order

- **GET `/api/ai/parsed-orders/:parsedOrderId/audit-trail`** - Retrieve complete audit trail
  - Shows all actions (ingest, review, correction) with timestamps and details
  - Used for retraining and compliance

### Alerts & Notifications
- **POST `/api/ai/shipments/:shipmentId/alerts`** - Create delivery alert
  - Supports alert types: `address_issue`, `delivery_delay`, `custom_review`, `high_value`
  - Severity levels: `low`, `medium`, `high`

- **GET `/api/ai/shipments/:shipmentId/alerts`** - Retrieve alerts for shipment
  - Returns all alerts (resolved and unresolved)

- **PUT `/api/ai/alerts/:alertId/resolve`** - Mark alert as resolved
  - Updates resolution status and timestamp

- **GET `/api/ai/notifications/:recipientId`** - Retrieve notifications
  - Gets all notifications for a specific recipient

- **POST `/api/ai/notifications/send`** - Process pending notifications
  - Sends all queued notifications to appropriate handlers
  - Returns count of notifications sent

## Core Services

### OrderIngestService
Handles the ingestion of parsed orders:
- Creates Order and Shipment entities from DTOs
- Persists data to storage
- Enqueues tracking refresh jobs for each shipment
- Creates initial audit entry for ingestion

### FeedbackService
Manages user feedback and corrections:
- Captures user corrections to parsed fields
- Supports low-confidence field review marking
- Creates audit trail entries for all feedback actions
- Retrieves corrections and audit history

### AlertService
Manages delivery alerts:
- Creates alerts for specific alert types
- Auto-detects delivery delays based on estimated delivery dates
- Resolves alerts with timestamps
- Provides alert queries and management

### NotificationService
Orchestrates notifications:
- Supports multiple notification types (tracking_update, delivery_alert, user_action_required)
- Routes notifications to appropriate handlers (mobile_app, backend, user)
- Maintains notification queue
- Processes pending notifications asynchronously

### InMemoryStorageService
In-memory data persistence:
- Stores orders, shipments, and tracking events
- Manages parsed order data with confidence scores
- Tracks user corrections and audit trail
- Queues and manages delivery alerts
- Maintains notification payload queue
- Manages tracking refresh jobs

## Data Models

### Core Models
- **Order** - Contains order details, items, status, timestamps
- **Shipment** - Tracking information, carrier, status, delivery estimates
- **TrackingEvent** - Individual tracking updates with location/details
- **OrderItem** - Line items in orders

### New Models
- **ParsedOrderData** - Raw input data, order/shipment association, confidence scores, low-confidence fields
- **UserCorrection** - User feedback on incorrect parsed values with reason
- **AuditTrail** - Complete action history for compliance and retraining
- **DeliveryAlert** - Alert conditions requiring user/system attention
- **NotificationPayload** - Queued notifications with delivery status
- **TrackingRefreshJob** - Background jobs for tracking updates

## Key Features

### Order Parsing & Ingestion
- Accepts AI-parsed order data with confidence scores
- Marks low-confidence fields for manual review
- Automatically flags issues for user attention
- Queues background refresh jobs for tracking updates

### Feedback & Corrections
- Users can correct any parsed field value
- Reason field supports feedback on why correction was needed
- Complete audit trail of all corrections
- Data suitable for retraining ML models

### Smart Alerts
- Address issues detected in parsed addresses
- Delivery delay detection when estimated dates pass
- Custom review alerts for complex cases
- High-value shipment alerts
- Auto-resolution capability

### Notification System
- Multiple notification channels (mobile app, backend, user)
- Queuing system for reliable delivery
- Notification tracking (sent/unsent status)
- Support for different notification types

## Testing

Comprehensive integration tests included:
- **51 passing tests** covering all major features
- In-memory storage ensures no external dependencies
- End-to-end test flows validating complete user journeys
- Tests validate:
  - Order ingestion with multiple shipments
  - Low-confidence field flagging
  - User correction submission and retrieval
  - Audit trail creation and retrieval
  - Alert creation and management
  - Notification queuing
  - Notification sending

## Technical Details

### Dependencies Added
- `reflect-metadata` - Required for class-validator decorators

### Key Implementation Patterns
- Service injection via constructor (dependency injection)
- DTOs for request/response validation
- In-memory Maps for storage (key-value pairs)
- Unique ID generation: `{type}-{timestamp}-{randomString}`
- Comprehensive logging at service level
- Error handling via AppError with error codes

### Built-In Validations
- Email validation for user data
- Required field validation
- Type validation for all inputs
- Nested object validation for orders and shipments

## Future Enhancements
1. Replace in-memory storage with persistent database
2. Implement actual ML parsing in ParsingService
3. Add real push notification service integration
4. Implement webhook callbacks for external systems
5. Add metrics and analytics for feedback analysis
6. Implement background job processing for refresh jobs
7. Add pagination for list endpoints
8. Implement retry logic for failed notifications
