import { describe, expect, it } from 'vitest';
import { wasRegistryRefreshedToday } from './registryRefresh';

describe('same-day registry refresh visibility', () => {
  const now = new Date(2026, 11, 31, 16, 15);

  it('hides the button for details updated today', () => {
    expect(wasRegistryRefreshedToday(new Date(2026, 11, 31, 9).toISOString(), now)).toBe(true);
  });

  it('shows the button for details updated yesterday', () => {
    expect(wasRegistryRefreshedToday(new Date(2026, 11, 30, 18).toISOString(), now)).toBe(false);
  });

  it('shows the button after midnight even if the data is less than 24 hours old', () => {
    expect(wasRegistryRefreshedToday(new Date(2026, 11, 31, 23, 59).toISOString(), new Date(2027, 0, 1, 0, 1))).toBe(false);
  });

  it('compares the local date of timestamps with an explicit timezone', () => {
    const timestamp = '2026-12-31T23:30:00-02:00';
    expect(wasRegistryRefreshedToday(timestamp, new Date(timestamp))).toBe(true);
  });

  it('shows the button for missing or invalid refresh dates', () => {
    for (const value of [null, undefined, '', 'not-a-date']) {
      expect(wasRegistryRefreshedToday(value, now)).toBe(false);
    }
  });
});