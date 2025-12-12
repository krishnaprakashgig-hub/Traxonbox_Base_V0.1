import { TrackingRequest } from '../schemas/tracking';

export class TrackingOrchestrator {
  /**
   * Orchestrate tracking requests by selecting the best connector
   * and aggregating results from multiple providers if needed
   */
  static async orchestrate(
    request: TrackingRequest,
    engine: any, // Will be injected properly in the main server
    preferredProviders?: string[]
  ) {
    try {
      // Determine the best providers to try
      const providers = preferredProviders || this.selectPreferredProviders(request);
      
      const results = [];
      const errors = [];

      // Try each provider in order of preference
      for (const provider of providers) {
        try {
          const connector = engine.connectors.get(provider);
          if (!connector || !connector.canHandle(request)) {
            continue;
          }

          // Check rate limits before making request
          const rateLimitStatus = engine.rateLimiter.isAllowed(connector.type);
          if (!rateLimitStatus.allowed) {
            errors.push({
              provider,
              error: 'Rate limit exceeded',
              resetTime: rateLimitStatus.resetTime
            });
            continue;
          }

          const result = await connector.track(request);
          
          if (result.success && result.data) {
            results.push({
              provider,
              data: result.data,
              response_time: result.response_time
            });
            
            // Cache the successful result
            engine.cache.set(result.data.tracking_number, result.data);
            
            // Return the first successful result
            return {
              success: true,
              data: result.data,
              provider_used: provider,
              response_time: result.response_time,
              attempts: results.length
            };
          } else {
            errors.push({
              provider,
              error: result.error
            });
          }
        } catch (error: any) {
          errors.push({
            provider,
            error: error.message
          });
        }
      }

      // If we reach here, all providers failed
      return {
        success: false,
        error: 'All tracking providers failed',
        errors,
        attempts: providers.length
      };

    } catch (error: any) {
      return {
        success: false,
        error: error.message,
        attempts: 0
      };
    }
  }

  /**
   * Select preferred providers based on the request characteristics
   */
  private static selectPreferredProviders(request: TrackingRequest): string[] {
    const providers: string[] = [];

    // If carrier is specified, try connectors that support it well
    if (request.carrier) {
      const carrier = request.carrier.toLowerCase();
      
      // Map common carriers to their best providers
      if (['usps', 'ups', 'fedex'].includes(carrier)) {
        providers.push('shipengine', 'easypost', 'aftership', 'scraper');
      } else if (['dhl_express', 'dhl'].includes(carrier)) {
        providers.push('easypost', 'aftership', 'shipengine', 'scraper');
      } else if (['canada_post', 'royal_mail'].includes(carrier)) {
        providers.push('easypost', 'aftership', 'scraper');
      } else {
        // Unknown carrier, try all providers
        providers.push('aftership', 'easypost', 'shipengine', 'scraper');
      }
    } else {
      // No carrier specified, try providers in order of reliability
      providers.push('aftership', 'easypost', 'shipengine', 'scraper');
    }

    return providers;
  }

  /**
   * Aggregate tracking information from multiple sources
   */
  static aggregateResults(results: any[]): any {
    if (results.length === 0) {
      throw new Error('No results to aggregate');
    }

    // Start with the most complete result
    let primary = results[0];
    let aggregatedCheckpoints: any[] = [];
    let providers: string[] = [];

    for (const result of results) {
      if (result.data) {
        providers.push(result.provider);
        
        // Merge checkpoints, avoiding duplicates
        if (result.data.checkpoints && result.data.checkpoints.length > 0) {
          for (const checkpoint of result.data.checkpoints) {
            const existing = aggregatedCheckpoints.find(c => 
              c.timestamp === checkpoint.timestamp && c.status === checkpoint.status
            );
            
            if (!existing) {
              aggregatedCheckpoints.push({
                ...checkpoint,
                source_provider: result.provider
              });
            }
          }
        }
      }
    }

    // Sort checkpoints by timestamp (newest first)
    aggregatedCheckpoints.sort((a, b) => 
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    // Merge information from multiple sources
    return {
      ...primary.data,
      checkpoints: aggregatedCheckpoints,
      providers_used: providers,
      aggregated_at: new Date().toISOString(),
      aggregation_count: results.length
    };
  }
}