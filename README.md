# Service Core

A TypeScript Node.js/Express service scaffold with modular architecture, dependency injection, logging, error handling, and rate limiting.

## Project Structure

```
src/
├── api/
│   ├── routes/          # Express route handlers
│   └── middleware/      # Express middleware (error handling, validation)
├── modules/
│   ├── parsing/         # Data parsing service
│   ├── tracking/        # Shipment tracking service
│   └── feedback/        # Feedback service
├── shared/
│   ├── types/           # Shared types, models, and DTOs
│   ├── di/              # Dependency injection container
│   ├── logging/         # Logger service
│   ├── errors/          # Error handling
│   ├── cache/           # Cache service
│   ├── rate-limit/      # Rate limiting service
│   └── middleware/      # Shared middleware
├── config/              # Configuration and environment
├── app.ts               # Express app setup
└── index.ts             # Entry point
```

## Setup

### Install Dependencies

```bash
npm install
```

### Environment Variables

Copy `.env.example` to `.env` and update as needed:

```bash
cp .env.example .env
```

## Development

### Run in Development Mode

```bash
npm run dev
```

### Build

```bash
npm run build
```

### Run Production Build

```bash
npm run start
```

## Testing

### Run Tests

```bash
npm test
```

### Run Tests in Watch Mode

```bash
npm run test:watch
```

## Linting

### Check Code Style

```bash
npm run lint
```

### Fix Code Style Issues

```bash
npm run lint:fix
```

## Type Checking

```bash
npm run type-check
```

## Architecture

### Dependency Injection

Services are registered in the DI container for easy testing and dependency management:

```typescript
const trackingService = appContainer.resolve<TrackingService>('TrackingService');
```

### Logging

Structured JSON logging with configurable log levels:

```typescript
const logger = createLogger('ModuleName', 'info');
logger.info('User created', { userId: user.id });
```

### Error Handling

Consistent error handling with HTTP status codes and error codes:

```typescript
throw AppError.notFound('User not found');
```

### Caching

In-memory cache service with TTL support:

```typescript
cache.set('key', value, 3600); // 1 hour TTL
const cached = cache.get('key');
```

### Rate Limiting

Rate limiter with configurable windows and request limits:

```typescript
const rateLimiter = new InMemoryRateLimiter({ 
  windowMs: 60000, 
  maxRequests: 100 
});

if (rateLimiter.isAllowed(clientId)) {
  // Process request
}
```

## API Endpoints

### Health Check

- `GET /api/health` - Service health status
- `GET /api/ready` - Service readiness

### Tracking

- `GET /api/shipments/:shipmentId/tracking` - Get shipment tracking
- `GET /api/shipments/:shipmentId/tracking-events` - Get tracking events

## Models

- **User**: User account with email and name
- **Order**: Customer order with items and total amount
- **Shipment**: Shipment tracking information
- **TrackingEvent**: Individual tracking event for a shipment
