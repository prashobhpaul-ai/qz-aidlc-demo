'use strict';

// Demo data, relative to "now" so the app always shows a realistic mix of fresh and ageing defects.
const HOUR = 60 * 60 * 1000;

function seedDefects(now = new Date()) {
  const ago = (hours) => new Date(now.getTime() - hours * HOUR).toISOString();
  return [
    { id: 'QZD-1001', title: 'Checkout total ignores discount code on mobile', component: 'Payments', severity: 'S1', status: 'NEW', reporter: 'Anita R.', steps: 'Add item, apply SAVE10, open cart on mobile: total unchanged.', createdAt: ago(6) },
    { id: 'QZD-1002', title: 'Login page shows raw error code after password reset', component: 'Web', severity: 'S2', status: 'NEW', reporter: 'Kiran M.', steps: 'Reset password, log in with the new password: "ERR_4012" shown.', createdAt: ago(30) },
    { id: 'QZD-1003', title: 'Monthly report export misses the last day of the month', component: 'Reporting', severity: 'S2', status: 'TRIAGED', reporter: 'Sara P.', steps: 'Export October report: data stops at 30 Oct.', createdAt: ago(40) },
    { id: 'QZD-1004', title: 'Order API returns 500 for quantity zero', component: 'API', severity: 'S3', status: 'NEW', reporter: 'Vikram S.', steps: 'POST /orders with quantity 0: 500 instead of 400.', createdAt: ago(20) },
    { id: 'QZD-1005', title: 'Profile avatar slightly misaligned on tablets', component: 'Mobile', severity: 'S4', status: 'NEW', reporter: 'Meera J.', steps: 'Open profile on an iPad in portrait.', createdAt: ago(12) },
    { id: 'QZD-1006', title: 'Push notification opens the wrong screen', component: 'Mobile', severity: 'S3', status: 'IN_PROGRESS', reporter: 'Arjun K.', steps: 'Tap an order-shipped notification: home screen opens instead of the order.', createdAt: ago(90) },
    { id: 'QZD-1007', title: 'Refund not visible in transaction history', component: 'Payments', severity: 'S2', status: 'RESOLVED', reporter: 'Divya N.', steps: 'Issue refund, open history: refund missing until next day.', createdAt: ago(120) },
    { id: 'QZD-1008', title: 'Typo on the pricing page footer', component: 'Web', severity: 'S4', status: 'CLOSED', reporter: 'Rahul T.', steps: '"Pricng" in the footer.', createdAt: ago(300) },
    { id: 'QZD-1009', title: 'Search returns duplicate products for "shoes"', component: 'API', severity: 'S3', status: 'NEW', reporter: 'Anita R.', steps: 'Search "shoes": the same product appears twice.', createdAt: ago(80) },
    { id: 'QZD-1010', title: 'Payment page times out under slow 3G', component: 'Payments', severity: 'S1', status: 'NEW', reporter: 'Kiran M.', steps: 'Throttle to slow 3G and pay: spinner never ends.', createdAt: ago(3.5) },
  ];
}

if (require.main === module && process.argv.includes('--write')) {
  const fs = require('node:fs');
  const path = require('node:path');
  const file = path.join(__dirname, '..', '..', 'data', 'defects.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(seedDefects(), null, 2) + '\n');
  process.stdout.write(`Seed data written to ${path.relative(process.cwd(), file)}\n`);
}

module.exports = { seedDefects };
