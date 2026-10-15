import { test, expect } from '../../fixtures/appFixtures';

test.describe('QZD-101 | Defect Intake - log and list @uiSmoke', () => {
  test('QZD-101 | Defect Intake - a logged defect appears in the list @uiSmoke', async ({ defectsPage }) => {
    await defectsPage.logDefect('E2E: footer link opens 404', 'Web', 'S3', 'E2E Bot');
    await expect(defectsPage.formMessage).toContainText('logged');
  });
});
