import type { APIRequestContext, APIResponse } from '@playwright/test';

export class ChatService {
  constructor(private readonly request: APIRequestContext) {}

  ask(question: unknown, viaVoice = false): Promise<APIResponse> {
    return this.request.post('/api/chat', { data: { question, viaVoice } });
  }

  transcript(): Promise<APIResponse> {
    return this.request.get('/api/transcript');
  }

  meta(): Promise<APIResponse> {
    return this.request.get('/api/meta');
  }
}
