import type { APIRequestContext, APIResponse } from '@playwright/test';

export class DefectsService {
  constructor(private readonly request: APIRequestContext) {}

  list(query = ''): Promise<APIResponse> {
    return this.request.get(`/api/defects${query ? `?${query}` : ''}`);
  }

  log(body: Record<string, unknown>): Promise<APIResponse> {
    return this.request.post('/api/defects', { data: body });
  }

  move(id: string, status: string): Promise<APIResponse> {
    return this.request.patch(`/api/defects/${id}/status`, { data: { status } });
  }
}
