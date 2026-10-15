import { test, expect } from '@playwright/test';
import { DefectsService } from '../../services/defectsService';

test.describe('QZD-101 | Defect Intake - defect API @smoke', () => {
  test('QZD-101 | Defect Intake - lists defects newest first @smoke', async ({ request }) => {
    const res = await new DefectsService(request).list();
    expect(res.status()).toBe(200);
    const { data } = await res.json();
    const times = data.map((d: { createdAt: string }) => d.createdAt);
    expect(times).toEqual([...times].sort().reverse());
  });

  test('QZD-101 | Defect Intake - rejects an invalid severity filter @regression', async ({ request }) => {
    const res = await new DefectsService(request).list('severity=S9');
    expect(res.status()).toBe(400);
  });
});
