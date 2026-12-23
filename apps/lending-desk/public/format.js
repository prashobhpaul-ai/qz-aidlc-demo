// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-24 01:31:33 +05:30
// How numbers and dates read on the page. No DOM here, so it is unit tested.

export const whole = (n) => n.toLocaleString('en-US');
export const dollars = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const percent = (bps) => `${(bps / 100).toFixed(2)}%`;

// "2027-01-04" reads "Mon 4 Jan 2027".
export function longDay(day) {
  const date = new Date(`${day.slice(0, 10)}T00:00:00Z`);
  const part = (options) => date.toLocaleDateString('en-GB', { timeZone: 'UTC', ...options });
  return `${part({ weekday: 'short' })} ${part({ day: 'numeric' })} ${part({ month: 'short' })} ${part({ year: 'numeric' })}`;
}

export const clock = (at) => at.slice(11, 16);
