import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { createServer } from 'http';
import winston from 'winston';

// Import middleware
import { errorHandler, notFound, asyncHandler, CustomError } from './middleware/error-handler';
import { trackingRequestSchema, healthCheckSchema, cacheInvalidateSchema, rateLimitStatusSchema } from './middleware/validation';

// Import utilities
import { TrackingEngine, TrackingEngineConfig } from './utils/tracking-engine';
import { TrackingOrchestrator } from './utils/orchestrator';

// Load environment variables
dotenv.config();

// Configure logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'tracking-engine' },
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' })
  ]
});

// Initialize Express app
const app = express();
const server = createServer(app);

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`, {
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString()
  });
  next();
});

// Initialize tracking engine
let trackingEngine: TrackingEngine;

function initializeTrackingEngine() {
  const config: TrackingEngineConfig = {
    aftership: process.env.AFTERSHIP_API_KEY ? {
      api_key: process.env.AFTERSHIP_API_KEY
    } : undefined,
    shipengine: process.env.SHIPENGINE_API_KEY ? {
      api_key: process.env.SHIPENGINE_API_KEY
    } : undefined,
    easypost: process.env.EASYPOST_API_KEY ? {
      api_key: process.env.EASYPOST_API_KEY
    } : undefined,
    scrapers: [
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
      },
      {
        name: 'FedEx Web Tracker',
        carrier_code: 'fedex',
        url_template: 'https://www.fedex.com/fedextrack/?tracknumbers={tracking_number}',
        selectors: {
          status: '.status',
          location: '.location',
          checkpoints: '.scan-events .event'
        },
        rate_limit: { requests: 30, window: 60 }
      }
    ],
    cache: {
      defaultTTL: parseInt(process.env.CACHE_TTL || '300') // 5 minutes default
    },
    rateLimit: {
      aftership: {
        requests: parseInt(process.env.AFTERSHIP_RATE_LIMIT || '100'),
        window: 3600
      },
      shipengine: {
        requests: parseInt(process.env.SHIPENGINE_RATE_LIMIT || '1000'),
        window: 3600
      },
      easypost: {
        requests: parseInt(process.env.EASYPOST_RATE_LIMIT || '500'),
        window: 3600
      },
      scraper: {
        requests: parseInt(process.env.SCRAPER_RATE_LIMIT || '60'),
        window: 60
      }
    }
  };

  trackingEngine = new TrackingEngine(config);
  logger.info('Tracking engine initialized with providers:', trackingEngine.getAvailableConnectors());
}

// Routes

// Health check endpoint
app.get('/health', asyncHandler(async (req: Request, res: Response) => {
  const service = req.query.service as string;
  
  let status = 'ok';
  let details: any = {
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: process.env.npm_package_version || '1.0.0'
  };

  if (service === 'tracking' || !service) {
    try {
      const connectors = await trackingEngine.testConnections();
      details.connectors = connectors;
      
      const failedConnectors = Object.entries(connectors)
        .filter(([_, result]: [string, any]) => !result.success)
        .map(([name, _]) => name);
        
      if (failedConnectors.length > 0) {
        status = 'degraded';
        details.failed_connectors = failedConnectors;
      }
    } catch (error: any) {
      status = 'error';
      details.error = error.message;
    }
  }

  if (service === 'cache') {
    try {
      details.cache = trackingEngine.getCacheStats();
    } catch (error: any) {
      status = 'error';
      details.cache_error = error.message;
    }
  }

  const statusCode = status === 'ok' ? 200 : 503;
  res.status(statusCode).json({
    status,
    ...details
  });
}));

// Main tracking endpoint
app.post('/ai/track', asyncHandler(async (req: Request, res: Response) => {
  // Validate request body
  const { error, value } = trackingRequestSchema.validate(req.body);
  if (error) {
    throw new CustomError(`Invalid request: ${error.details[0].message}`, 400);
  }

  const trackingRequest = value;

  logger.info(`Tracking request received`, {
    tracking_number: trackingRequest.tracking_number,
    carrier: trackingRequest.carrier
  });

  // Check cache first
  const cached = trackingEngine.cache.get(trackingRequest.tracking_number, trackingRequest.carrier);
  if (cached) {
    logger.info(`Cache hit for ${trackingRequest.tracking_number}`);
    return res.json({
      success: true,
      data: cached,
      cached: true,
      response_time: 0
    });
  }

  // Use orchestrator to handle the tracking request
  const result = await TrackingOrchestrator.orchestrate(trackingRequest, trackingEngine);

  if (result.success) {
    logger.info(`Tracking successful for ${trackingRequest.tracking_number}`, {
      provider: result.provider_used,
      response_time: result.response_time
    });

    res.json({
      success: true,
      data: result.data,
      cached: false,
      provider_used: result.provider_used,
      response_time: result.response_time,
      attempts: result.attempts
    });
  } else {
    logger.error(`Tracking failed for ${trackingRequest.tracking_number}`, {
      errors: result.errors,
      attempts: result.attempts
    });

    res.status(502).json({
      success: false,
      error: result.error,
      attempts: result.attempts,
      errors: result.errors
    });
  }
}));

// Cache management endpoints
app.get('/admin/cache/stats', asyncHandler(async (req: Request, res: Response) => {
  const stats = trackingEngine.getCacheStats();
  res.json(stats);
}));

app.post('/admin/cache/invalidate', asyncHandler(async (req: Request, res: Response) => {
  const { error, value } = cacheInvalidateSchema.validate(req.body);
  if (error) {
    throw new CustomError(`Invalid request: ${error.details[0].message}`, 400);
  }

  const deleted = trackingEngine.cache.invalidatePattern(value.pattern);
  res.json({
    success: true,
    invalidated: deleted
  });
}));

app.post('/admin/cache/clear', asyncHandler(async (req: Request, res: Response) => {
  trackingEngine.clearCache();
  res.json({
    success: true,
    message: 'Cache cleared'
  });
}));

// Rate limit status endpoint
app.get('/admin/rate-limits', asyncHandler(async (req: Request, res: Response) => {
  const provider = req.query.provider as string;
  
  if (provider) {
    const { error } = rateLimitStatusSchema.validate({ provider });
    if (error) {
      throw new CustomError(`Invalid provider: ${error.details[0].message}`, 400);
    }
  }

  const status = trackingEngine.getRateLimitStatus();
  
  if (provider) {
    res.json({
      provider,
      status: status[provider] || null
    });
  } else {
    res.json(status);
  }
}));

// Admin endpoints
app.post('/admin/reset-rate-limits', asyncHandler(async (req: Request, res: Response) => {
  trackingEngine.resetRateLimits();
  res.json({
    success: true,
    message: 'Rate limits reset'
  });
}));

app.get('/admin/connectors', asyncHandler(async (req: Request, res: Response) => {
  const connectors = trackingEngine.getAvailableConnectors();
  const connectionTests = await trackingEngine.testConnections();
  
  res.json({
    connectors,
    connection_tests: connectionTests
  });
}));

// Error handling middleware
app.use(notFound);
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    // Initialize tracking engine
    initializeTrackingEngine();
    
    // Start HTTP server
    server.listen(PORT, () => {
      logger.info(`Tracking Engine server running on port ${PORT}`);
      logger.info(`Health check: http://localhost:${PORT}/health`);
      logger.info(`Tracking endpoint: POST http://localhost:${PORT}/ai/track`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});

startServer();

export default app;