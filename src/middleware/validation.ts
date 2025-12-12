import Joi from 'joi';

export const trackingRequestSchema = Joi.object({
  tracking_number: Joi.string().required().min(3).max(100),
  carrier: Joi.string().optional().max(50),
  service_type: Joi.string().optional().max(50),
  origin: Joi.string().optional().max(100),
  destination: Joi.string().optional().max(100),
  metadata: Joi.object().optional()
});

export const healthCheckSchema = Joi.object({
  service: Joi.string().valid('tracking', 'cache', 'connectors').optional()
});

export const cacheInvalidateSchema = Joi.object({
  pattern: Joi.string().required().max(200)
});

export const rateLimitStatusSchema = Joi.object({
  provider: Joi.string().valid('aftership', 'shipengine', 'easypost', 'scraper').optional()
});