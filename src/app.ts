import express, { Express, Request, Response, NextFunction } from 'express';
import { config } from './config/environment';
import { createLogger, Logger } from './shared/logging';
import { appContainer } from './shared/di';
import { InMemoryCache } from './shared/cache';
import { InMemoryRateLimiter } from './shared/rate-limit';
import { InMemoryStorageService } from './shared/storage';
import { ParsingService } from './modules/parsing';
import { TrackingService } from './modules/tracking';
import { FeedbackService } from './modules/feedback';
import { OrderIngestService } from './modules/ingest';
import { NotificationService } from './modules/notification';
import { AlertService } from './modules/alert';
import { createHealthRouter, createTrackingRouter, createIngestRouter } from './api/routes';
import { errorHandler, notFoundHandler } from './api/middleware';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export class App {
  private app: Express;
  private logger: Logger;
  private storage: InMemoryStorageService | null = null;

  constructor() {
    this.app = express();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.logger = createLogger('App', (config.logLevel as any) || 'info');
    this.setupDependencies();
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  private setupDependencies(): void {
    this.logger.info('Setting up dependencies');

    // Register shared services
    const cacheService = new InMemoryCache();
    const rateLimiter = new InMemoryRateLimiter();
    const storageService = new InMemoryStorageService();
    this.storage = storageService;

    // Store instances for module service initialization
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (appContainer as any).cacheService = cacheService;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (appContainer as any).rateLimiter = rateLimiter;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (appContainer as any).storageService = storageService;

    // Register module services
    appContainer.register('ParsingService', ParsingService, true);
    appContainer.register(
      'TrackingService',
      class TrackingServiceWrapper extends TrackingService {
        constructor() {
          super(cacheService);
        }
      },
      true
    );
    appContainer.register(
      'FeedbackService',
      class FeedbackServiceWrapper extends FeedbackService {
        constructor() {
          super(storageService);
        }
      },
      true
    );
    appContainer.register(
      'OrderIngestService',
      class OrderIngestServiceWrapper extends OrderIngestService {
        constructor() {
          super(storageService);
        }
      },
      true
    );
    appContainer.register(
      'NotificationService',
      class NotificationServiceWrapper extends NotificationService {
        constructor() {
          super(storageService);
        }
      },
      true
    );
    appContainer.register(
      'AlertService',
      class AlertServiceWrapper extends AlertService {
        constructor() {
          super(storageService);
        }
      },
      true
    );
  }

  private setupMiddleware(): void {
    this.logger.info('Setting up middleware');

    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));

    // Request logging middleware
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      this.logger.info(`${req.method} ${req.path}`);
      next();
    });
  }

  private setupRoutes(): void {
    this.logger.info('Setting up routes');

    const trackingService = appContainer.resolve<TrackingService>('TrackingService');
    const ingestService = appContainer.resolve<OrderIngestService>('OrderIngestService');
    const feedbackService = appContainer.resolve<FeedbackService>('FeedbackService');
    const notificationService = appContainer.resolve<NotificationService>('NotificationService');
    const alertService = appContainer.resolve<AlertService>('AlertService');

    this.app.use('/api', createHealthRouter());
    this.app.use('/api', createTrackingRouter(trackingService));
    this.app.use('/api', createIngestRouter(ingestService, feedbackService, alertService, notificationService));
  }

  private setupErrorHandling(): void {
    this.logger.info('Setting up error handling');

    this.app.use(notFoundHandler);
    this.app.use(errorHandler);
  }

  getApp(): Express {
    return this.app;
  }

  getStorage(): InMemoryStorageService | null {
    return this.storage;
  }

  start(): void {
    const port = config.port;

    this.app.listen(port, () => {
      this.logger.info(`Server started on port ${port}`, {
        nodeEnv: config.nodeEnv,
        logLevel: config.logLevel,
      });
    });
  }
}

export function createApp(): App {
  return new App();
}
