import { test, expect } from '@playwright/test';
import { PricingServices } from '../../services/pricingServices';

test('DEMO-101 | Pricing - Get a rate quote for a valid request @smoke', async ({ request }) => {
  const response = await PricingServices.retrievePricing(request, { origin: 'AAA', destination: 'BBB', weight: 10 });
  expect(response.status()).toBe(200);
});

test('Pricing - rejects same origin and destination', async ({ request }) => {
  const response = await PricingServices.retrievePricing(request, { origin: 'AAA', destination: 'AAA', weight: 10 });
  expect(response.status()).toBe(400);
});
