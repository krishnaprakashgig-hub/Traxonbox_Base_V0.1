# Tracking Engine

A comprehensive, production-ready tracking engine that provides unified tracking capabilities across multiple shipping providers and carriers. This system normalizes disparate API responses into a consistent schema and includes advanced features like caching, rate limiting, and web scraping fallback.

## Features

### 🚀 Core Functionality
- **Multi-Provider Support**: Integrates with AfterShip, ShipEngine, EasyPost APIs
- **Web Scraping Fallback**: Configurable scrapers for carriers without APIs
- **Unified Schema**: Normalizes all responses to a consistent tracking format
- **Smart Orchestration**: Intelligent provider selection and fallback logic
- **Deterministic JSON**: Consistent response format across all providers

### 🔧 Advanced Features
- **Caching System**: Configurable TTL cache to reduce API calls and improve performance
- **Rate Limiting**: Per-provider rate limiting with configurable windows
- **Request Validation**: Comprehensive input validation using Joi
- **Error Handling**: Robust error handling with detailed error messages
- **Health Monitoring**: Built-in health checks and system monitoring
- **Admin API**: Management endpoints for cache and rate limit control

### 🛡️ Production Ready
- **TypeScript**: Full type safety and IntelliSense support
- **Comprehensive Testing**: Unit tests and integration tests with Jest
- **Logging**: Structured logging with Winston
- **Security**: Helmet security headers and CORS configuration
- **Graceful Shutdown**: Proper signal handling for container environments

## Quick Start

### Installation

```bash
npm install
```

### Environment Configuration

Copy the example environment file and configure your API keys:

```bash
cp .env.example .env
```

Edit `.env` with your API keys:

```env
NODE_ENV=development
PORT=3000
LOG_LEVEL=info

# API Keys
AFTERSHIP_API_KEY=your_aftership_api_key_here
SHIPENGINE_API_KEY=your_shipengine_api_key_here
EASYPOST_API_KEY=your_easypost_api_key_here

# Cache Configuration
CACHE_TTL=300

# Rate Limits
AFTERSHIP_RATE_LIMIT=100
SHIPENGINE_RATE_LIMIT=1000
EASYPOST_RATE_LIMIT=500
SCRAPER_RATE_LIMIT=60
```

### Development

```bash
# Run in development mode with hot reload
npm run dev

# Build the project
npm run build

# Start production server
npm start

# Run tests
npm test

# Run tests in watch mode
npm run test:watch
```

## API Reference

### Main Endpoints

#### POST /ai/track

Track a shipment using the unified tracking API.

**Request Body:**
```json
{
  "tracking_number": "1Z999AA1234567890",
  "carrier": "ups",
  "service_type": "ground",
  "origin": "New York, NY",
  "destination": "Los Angeles, CA",
  "metadata": {
    "customer_id": "12345"
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "tracking_number": "1Z999AA1234567890",
    "carrier": "ups",
    "current_status": "In Transit",
    "current_location": "Phoenix, AZ",
    "eta": "2024-01-15T18:00:00Z",
    "checkpoints": [
      {
        "status": "Picked Up",
        "location": "New York, NY",
        "timestamp": "2024-01-10T09:00:00Z",
        "description": "Package received by carrier",
        "carrier": "ups"
      }
    ],
    "last_updated": "2024-01-13T11:15:00Z",
    "service_type": "ground",
    "origin": "New York, NY",
    "destination": "Los Angeles, CA",
    "is_delivered": false,
    "provider": "aftership"
  },
  "cached": false,
  "provider_used": "aftership",
  "response_time": 150,
  "attempts": 1
}
```

#### GET /health

Health check endpoint for monitoring service status.

**Query Parameters:**
- `service` (optional): Specific service to check (`tracking`, `cache`)

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2024-01-13T12:00:00Z",
  "uptime": 3600,
  "version": "1.0.0",
  "connectors": {
    "aftership": { "success": true },
    "shipengine": { "success": true },
    "easypost": { "success": true },
    "scraper": { "success": true }
  }
}
```

### Admin Endpoints

#### GET /admin/cache/stats
Get cache statistics and performance metrics.

#### POST /admin/cache/clear
Clear all cached tracking data.

#### GET /admin/rate-limits
Get current rate limit status for all providers.

#### POST /admin/reset-rate-limits
Reset all rate limit counters.

#### GET /admin/connectors
Get list of available connectors and connection test results.

## Architecture

### Core Components

#### TrackingEngine
The main orchestrator that manages all connectors, caching, and rate limiting.

```typescript
const engine = new TrackingEngine({
  aftership: { api_key: 'key' },
  shipengine: { api_key: 'key' },
  easypost: { api_key: 'key' },
  scrapers: [...],
  cache: { defaultTTL: 300 },
  rateLimit: {...}
});
```

#### Connectors
Each connector implements the `TrackingConnector` interface:

- **AfterShipConnector**: Handles AfterShip API integration
- **ShipEngineConnector**: Handles ShipEngine API integration  
- **EasyPostConnector**: Handles EasyPost API integration
- **WebScraperConnector**: Handles web scraping for carriers without APIs

#### Supporting Services

- **CacheManager**: In-memory caching with TTL support
- **RateLimiter**: Token bucket rate limiting per provider
- **TrackingOrchestrator**: Request routing and fallback logic

### Unified Response Schema

All providers normalize to this structure:

```typescript
interface TrackingResponse {
  tracking_number: string;
  carrier: string;
  current_status: string;
  current_location?: string;
  eta?: string;
  checkpoints: TrackingCheckpoint[];
  last_updated: string;
  service_type?: string;
  origin?: string;
  destination?: string;
  is_delivered: boolean;
  provider: 'aftership' | 'shipengine' | 'easypost' | 'scraper';
  raw_response?: any;
}
```

## Configuration

### Rate Limiting
Configure rate limits per provider:

```typescript
const rateLimits = {
  aftership: { requests: 100, window: 3600 }, // 100 req/hour
  shipengine: { requests: 1000, window: 3600 }, // 1000 req/hour
  easypost: { requests: 500, window: 3600 }, // 500 req/hour
  scraper: { requests: 60, window: 60 } // 60 req/minute
};
```

### Web Scraping
Configure scrapers for carriers without APIs:

```typescript
const scrapers = [
  {
    name: 'UPS Web Tracker',
    carrier_code: 'ups',
    url_template: 'https://www.ups.com/track?tracknum={tracking_number}',
    selectors: {
      status: '.pkg-status .status-text',
      location: '.pkg-status .location',
      checkpoints: '.tracking-results table tr',
      eta: '.estimated-delivery'
    },
    rate_limit: { requests: 30, window: 60 }
  }
];
```

## Testing

### Running Tests
```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm test -- --coverage
```

### Test Structure
- **Unit Tests**: Individual component testing with mocked dependencies
- **Integration Tests**: End-to-end API testing with real request/response cycles
- **Mock Data**: Comprehensive mock responses from all providers

### Example Tests
```typescript
// Unit test for connector
describe('AfterShipConnector', () => {
  it('should successfully track a shipment', async () => {
    const connector = new AfterShipConnector({ api_key: 'test-key' });
    const result = await connector.track(mockRequest);
    expect(result.success).toBe(true);
    expect(result.data?.current_status).toBeDefined();
  });
});

// Integration test for API endpoint
describe('POST /ai/track', () => {
  it('should return normalized tracking data', async () => {
    const response = await request(app)
      .post('/ai/track')
      .send({ tracking_number: 'TEST123', carrier: 'ups' })
      .expect(200);
    
    expect(response.body.success).toBe(true);
    expect(response.body.data).toHaveProperty('tracking_number');
  });
});
```

## Deployment

### Docker
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist/ ./dist/
EXPOSE 3000
CMD ["node", "dist/server.js"]
```

### Environment Variables
- `NODE_ENV`: Environment (development/production)
- `PORT`: Server port (default: 3000)
- `LOG_LEVEL`: Logging level (error/warn/info/debug)
- API keys for each provider
- Cache and rate limiting configurations

## Contributing

1. Fork the repository
2. Create a feature branch
3. Write tests for new functionality
4. Ensure all tests pass
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions:
1. Check the existing tests for usage examples
2. Review the API documentation above
3. Create an issue with detailed error information and steps to reproduce