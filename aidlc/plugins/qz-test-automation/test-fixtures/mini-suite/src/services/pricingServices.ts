import { APIRequestContext } from '@playwright/test';
export class PricingServices {
  public static async retrievePricing(request: APIRequestContext, body: unknown) {
    return request.post('/v1/pricing/rate-quotes', { data: body });
  }
}
