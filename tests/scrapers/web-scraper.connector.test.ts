import axios from 'axios';
import * as cheerio from 'cheerio';
import { WebScraperConnector } from '../../src/scrapers/web-scraper.connector';
import { mockTrackingRequest, mockScraperHtml } from '../../utils/mock-data';

jest.mock('axios');
jest.mock('cheerio');

describe('WebScraperConnector', () => {
  let connector: WebScraperConnector;
  let mockAxios: jest.Mocked<typeof axios>;
  let mockCheerio: jest.Mocked<typeof cheerio>;

  const mockScrapers = [
    {
      name: 'UPS Web Tracker',
      carrier_code: 'ups',
      url_template: 'https://www.ups.com/track?tracknum={tracking_number}',
      selectors: {
        status: '.pkg-status .status-text',
        location: '.pkg-status .location',
        checkpoints: '.tracking-results table tr',
        eta: '.estimated-delivery'
      }
    }
  ];

  beforeEach(() => {
    mockAxios = axios as jest.Mocked<typeof axios>;
    mockCheerio = cheerio as jest.Mocked<typeof cheerio>;
    
    connector = new WebScraperConnector({
      scrapers: mockScrapers
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should initialize with correct configuration', () => {
      expect(connector.name).toBe('WebScraper');
      expect(connector.type).toBe('scraper');
    });
  });

  describe('canHandle', () => {
    it('should return true for supported carriers', () => {
      expect(connector.canHandle(mockTrackingRequest)).toBe(true);
    });

    it('should return false for unsupported carriers', () => {
      const unsupportedRequest = { ...mockTrackingRequest, carrier: 'unsupported' };
      expect(connector.canHandle(unsupportedRequest)).toBe(false);
    });

    it('should return false when no carrier is specified', () => {
      const noCarrierRequest = { ...mockTrackingRequest, carrier: undefined };
      expect(connector.canHandle(noCarrierRequest)).toBe(false);
    });
  });

  describe('track', () => {
    it('should successfully scrape tracking information', async () => {
      const mockResponse = { data: mockScraperHtml };
      mockAxios.get.mockResolvedValue(mockResponse);

      const mockCheerioInstance = {
        load: jest.fn().mockReturnValue({
          find: jest.fn().mockReturnValue({
            each: jest.fn().mockImplementation((callback) => {
              // Simulate DOM elements
              callback(0, {} as any);
              callback(1, {} as any);
            })
          }),
          is: jest.fn().mockReturnValue(false),
          val: jest.fn().mockReturnValue(null),
          text: jest.fn().mockReturnValue('Test Value'),
          length: 1
        }),
        length: 1
      };
      mockCheerio.load.mockReturnValue(mockCheerioInstance);

      const result = await connector.track(mockTrackingRequest);

      expect(result.success).toBe(true);
      expect(result.data?.tracking_number).toBe('1Z999AA1234567890');
      expect(result.data?.carrier).toBe('ups');
      expect(result.data?.provider).toBe('scraper');
      expect(mockAxios.get).toHaveBeenCalledWith(
        'https://www.ups.com/track?tracknum=1Z999AA1234567890'
      );
    });

    it('should handle unsupported carriers', async () => {
      const unsupportedRequest = { ...mockTrackingRequest, carrier: 'unsupported' };

      const result = await connector.track(unsupportedRequest);

      expect(result.success).toBe(false);
      expect(result.error).toContain('No scraper available');
      expect(mockAxios.get).not.toHaveBeenCalled();
    });

    it('should handle scraping errors', async () => {
      const error = new Error('Network error');
      mockAxios.get.mockRejectedValue(error);

      const result = await connector.track(mockTrackingRequest);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Network error');
    });
  });

  describe('testConnection', () => {
    it('should successfully test connection', async () => {
      const mockResponse = { status: 200, data: 'test' };
      mockAxios.get.mockResolvedValue(mockResponse);

      const result = await connector.testConnection();

      expect(result.success).toBe(true);
      expect(mockAxios.get).toHaveBeenCalledWith('https://httpbin.org/get');
    });

    it('should handle connection test failures', async () => {
      mockAxios.get.mockRejectedValue(new Error('Connection failed'));

      const result = await connector.testConnection();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Connection failed');
    });
  });

  describe('helper methods', () => {
    let connectorInstance: any;

    beforeEach(() => {
      connectorInstance = connector;
    });

    describe('buildTrackingUrl', () => {
      it('should build URL with tracking number', () => {
        const buildUrl = connectorInstance.buildTrackingUrl.bind(connector);
        const url = buildUrl('https://example.com/track/{tracking_number}', '123456');
        expect(url).toBe('https://example.com/track/123456');
      });
    });

    describe('parseTrackingPage', () => {
      it('should parse HTML and extract tracking information', () => {
        const mockCheerioInstance = {
          load: jest.fn().mockReturnValue({
            find: jest.fn().mockReturnValue({
              each: jest.fn().mockImplementation((callback) => {
                // Mock table row with checkpoint data
                const mockRow = {
                  find: jest.fn().mockReturnValue([
                    { text: () => 'In Transit' },
                    { text: () => 'Phoenix, AZ' },
                    { text: () => '2024-01-13 11:15' }
                  ])
                };
                callback(0, mockRow);
              })
            }),
            is: jest.fn().mockReturnValue(false),
            val: jest.fn().mockReturnValue(null),
            text: jest.fn().mockReturnValue('In Transit'),
            length: 1
          })
        };
        mockCheerio.load.mockReturnValue(mockCheerioInstance);

        const parsePage = connectorInstance.parseTrackingPage.bind(connector);
        const result = parsePage(mockScraperHtml, mockScrapers[0], '1Z999AA1234567890');

        expect(result.tracking_number).toBe('1Z999AA1234567890');
        expect(result.carrier).toBe('ups');
        expect(result.current_status).toBe('In Transit');
        expect(result.checkpoints).toBeDefined();
        expect(result.is_delivered).toBe(false);
      });

      it('should handle delivered status', () => {
        const mockCheerioInstance = {
          load: jest.fn().mockReturnValue({
            find: jest.fn().mockReturnValue({
              each: jest.fn().mockReturnValue(undefined)
            }),
            is: jest.fn().mockReturnValue(false),
            val: jest.fn().mockReturnValue(null),
            text: jest.fn().mockReturnValue('Delivered'),
            length: 1
          })
        };
        mockCheerio.load.mockReturnValue(mockCheerioInstance);

        const parsePage = connectorInstance.parseTrackingPage.bind(connector);
        const result = parsePage(mockScraperHtml, mockScrapers[0], '1Z999AA1234567890');

        expect(result.is_delivered).toBe(true);
        expect(result.current_status).toBe('Delivered');
      });
    });

    describe('extractText', () => {
      it('should extract text from elements', () => {
        const mockCheerioInstance = {
          text: jest.fn().mockReturnValue(' Test Value '),
          val: jest.fn().mockReturnValue('input value'),
          length: 1,
          is: jest.fn().mockReturnValue(false)
        };
        mockCheerio.load = jest.fn().mockReturnValue(mockCheerioInstance);

        const extractText = connectorInstance.extractText.bind(connector);
        const result = extractText(mockCheerio.load('<div>Test</div>'), '.selector');
        
        expect(result).toBe('Test Value');
      });

      it('should return null for missing elements', () => {
        const mockCheerioInstance = {
          length: 0,
          text: jest.fn(),
          val: jest.fn(),
          is: jest.fn()
        };
        mockCheerio.load = jest.fn().mockReturnValue(mockCheerioInstance);

        const extractText = connectorInstance.extractText.bind(connector);
        const result = extractText(mockCheerio.load('<div></div>'), '.nonexistent');
        
        expect(result).toBeNull();
      });
    });
  });
});