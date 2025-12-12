import { FeedbackService } from '../feedback.service';

describe('FeedbackService', () => {
  let feedbackService: FeedbackService;

  beforeEach(() => {
    feedbackService = new FeedbackService();
  });

  it('should create feedback', () => {
    const feedback = feedbackService.createFeedback('user-1', 'shipment-1', 5, 'Great service');
    expect(feedback).toBeDefined();
    expect(feedback.userId).toBe('user-1');
    expect(feedback.shipmentId).toBe('shipment-1');
    expect(feedback.rating).toBe(5);
    expect(feedback.comment).toBe('Great service');
  });

  it('should return null for non-existent feedback', () => {
    const feedback = feedbackService.getFeedback('non-existent');
    expect(feedback).toBeNull();
  });

  it('should return empty array for non-existent shipment feedback', () => {
    const feedback = feedbackService.getFeedbackByShipment('non-existent');
    expect(feedback).toEqual([]);
  });
});
