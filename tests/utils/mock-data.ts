import { TrackingResponse, TrackingRequest } from '../../src/schemas/tracking';

export const mockTrackingRequest: TrackingRequest = {
  tracking_number: '1Z999AA1234567890',
  carrier: 'ups',
  service_type: 'ground',
  origin: 'New York, NY',
  destination: 'Los Angeles, CA'
};

export const mockTrackingResponse: TrackingResponse = {
  tracking_number: '1Z999AA1234567890',
  carrier: 'ups',
  current_status: 'In Transit',
  current_location: 'Phoenix, AZ',
  eta: '2024-01-15T18:00:00Z',
  checkpoints: [
    {
      status: 'Picked Up',
      location: 'New York, NY',
      timestamp: '2024-01-10T09:00:00Z',
      description: 'Package received by carrier',
      carrier: 'ups'
    },
    {
      status: 'In Transit',
      location: 'Philadelphia, PA',
      timestamp: '2024-01-11T14:30:00Z',
      description: 'In transit to next facility',
      carrier: 'ups'
    },
    {
      status: 'In Transit',
      location: 'Phoenix, AZ',
      timestamp: '2024-01-13T11:15:00Z',
      description: 'Arrived at facility',
      carrier: 'ups'
    }
  ],
  last_updated: '2024-01-13T11:15:00Z',
  service_type: 'ground',
  origin: 'New York, NY',
  destination: 'Los Angeles, CA',
  is_delivered: false,
  provider: 'aftership'
};

export const mockAfterShipResponse = {
  data: {
    tracking: {
      id: "trk_1234567890",
      tracking_number: "1Z999AA1234567890",
      slug: "ups",
      tag: "InTransit",
      checkpoints: [
        {
          slug: "ups",
          location: "New York, NY",
          country_name: "United States",
          message: "Picked Up",
          checkpoint_time: "2024-01-10T09:00:00+00:00",
          tag: "PickedUp"
        },
        {
          slug: "ups",
          location: "Phoenix, AZ",
          country_name: "United States",
          message: "Arrived at facility",
          checkpoint_time: "2024-01-13T11:15:00+00:00",
          tag: "InTransit"
        }
      ],
      expected_delivery: "2024-01-15T18:00:00+00:00",
      updated_at: "2024-01-13T11:15:00+00:00",
      carrier_name: "UPS"
    }
  }
};

export const mockShipEngineResponse = {
  tracking_number: "1Z999AA1234567890",
  status_code: "I",
  status_description: "In Transit",
  carrier_code: "ups",
  carrier_detail: {
    location: "Phoenix, AZ"
  },
  estimated_delivery_date: "2024-01-15T18:00:00Z",
  events: [
    {
      status_description: "Picked Up",
      place: "New York, NY",
      occurred_at: "2024-01-10T09:00:00+00:00",
      description: "Package received by carrier"
    },
    {
      status_description: "In Transit",
      place: "Phoenix, AZ", 
      occurred_at: "2024-01-13T11:15:00+00:00",
      description: "Arrived at facility"
    }
  ],
  modified_at: "2024-01-13T11:15:00+00:00",
  service_type: "Ground",
  ship_from: "New York, NY",
  ship_to: "Los Angeles, CA"
};

export const mockEasyPostResponse = {
  tracker: {
    id: "trk_1234567890",
    tracking_code: "1Z999AA1234567890",
    status: "in_transit",
    status_detail: "In Transit",
    carrier: "UPS",
    tracking_details: [
      {
        status: "pre_transit",
        message: "Picked Up",
        tracking_location: {
          city: "New York",
          state: "NY",
          country: "US"
        },
        datetime: "2024-01-10T09:00:00+00:00"
      },
      {
        status: "in_transit",
        message: "Arrived at facility",
        tracking_location: {
          city: "Phoenix",
          state: "AZ",
          country: "US"
        },
        datetime: "2024-01-13T11:15:00+00:00"
      }
    ],
    est_delivery_date: "2024-01-15T18:00:00+00:00",
    updated_at: "2024-01-13T11:15:00+00:00",
    shipment: {
      from_address: {
        city: "New York"
      },
      to_address: {
        city: "Los Angeles"
      }
    },
    servicelevel: {
      name: "Ground"
    }
  }
};

export const mockScraperHtml = `
<!DOCTYPE html>
<html>
<head><title>UPS Tracking</title></head>
<body>
  <div class="pkg-status">
    <div class="status-text">In Transit</div>
    <div class="location">Phoenix, AZ</div>
  </div>
  <div class="estimated-delivery">2024-01-15 18:00</div>
  <table class="tracking-results">
    <tr>
      <td>Picked Up</td>
      <td>New York, NY</td>
      <td>2024-01-10 09:00</td>
    </tr>
    <tr>
      <td>In Transit</td>
      <td>Phoenix, AZ</td>
      <td>2024-01-13 11:15</td>
    </tr>
  </table>
</body>
</html>
`;