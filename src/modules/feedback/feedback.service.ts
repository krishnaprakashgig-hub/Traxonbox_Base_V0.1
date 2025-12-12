import { Logger, createLogger } from '../../shared/logging';
import { IStorageService } from '../../shared/storage';
import { UserCorrection, AuditTrail } from '../../shared/types';

export interface Feedback {
  id: string;
  userId: string;
  shipmentId: string;
  rating: number;
  comment?: string;
  createdAt: Date;
}

export class FeedbackService {
  private logger: Logger;
  private storage: IStorageService;

  constructor(storage: IStorageService) {
    this.logger = createLogger('FeedbackService');
    this.storage = storage;
  }

  createFeedback(userId: string, shipmentId: string, rating: number, comment?: string): Feedback {
    this.logger.info('Creating feedback', { userId, shipmentId, rating });

    // Placeholder: In a real implementation, this would save to database
    const feedback: Feedback = {
      id: `feedback-${Date.now()}`,
      userId,
      shipmentId,
      rating,
      comment,
      createdAt: new Date(),
    };

    return feedback;
  }

  getFeedback(feedbackId: string): Feedback | null {
    this.logger.debug('Fetching feedback', { feedbackId });

    // Placeholder: In a real implementation, this would fetch from database
    return null;
  }

  getFeedbackByShipment(shipmentId: string): Feedback[] {
    this.logger.debug('Fetching feedback for shipment', { shipmentId });

    // Placeholder: In a real implementation, this would fetch from database
    return [];
  }

  submitCorrection(
    userId: string,
    parsedOrderId: string,
    fieldName: string,
    originalValue: unknown,
    correctedValue: unknown,
    reason?: string
  ): UserCorrection {
    this.logger.info('Submitting user correction', {
      userId,
      parsedOrderId,
      fieldName,
    });

    const correction: UserCorrection = {
      id: `correction-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      userId,
      parsedOrderId,
      fieldName,
      originalValue,
      correctedValue,
      reason,
      createdAt: new Date(),
    };

    this.storage.saveCorrection(correction);

    // Add audit entry for the correction
    this.storage.addAuditEntry({
      id: `audit-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      userId,
      action: 'correction',
      parsedOrderId,
      details: {
        correctionId: correction.id,
        fieldName,
        originalValue,
        correctedValue,
        reason,
      },
      createdAt: new Date(),
    });

    return correction;
  }

  getCorrections(parsedOrderId: string): UserCorrection[] {
    this.logger.debug('Fetching corrections for parsed order', { parsedOrderId });
    return this.storage.getCorrections(parsedOrderId);
  }

  getAuditTrail(parsedOrderId: string): AuditTrail[] {
    this.logger.debug('Fetching audit trail for parsed order', { parsedOrderId });
    return this.storage.getAuditTrail(parsedOrderId);
  }

  markFieldsForReview(
    userId: string,
    parsedOrderId: string,
    fieldNames: string[]
  ): AuditTrail {
    this.logger.info('Marking fields for review', {
      userId,
      parsedOrderId,
      fieldCount: fieldNames.length,
    });

    const auditEntry: AuditTrail = {
      id: `audit-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      userId,
      action: 'review',
      parsedOrderId,
      details: {
        fieldNames,
        reason: 'Flagged for manual review',
      },
      createdAt: new Date(),
    };

    this.storage.addAuditEntry(auditEntry);
    return auditEntry;
  }
}
