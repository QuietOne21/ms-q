import { describe, it, expect } from 'vitest';
import { formatDate, formatTime } from './format.js';

describe('formatDate', () => {
  it('turns an ISO date into a readable one', () => {
    expect(formatDate('2027-02-13')).toMatch(/13 Feb 2027/);
    expect(formatDate('2027-02-13')).toMatch(/Sat/);
  });

  it('never shifts the day, even on the last day of the year', () => {
    expect(formatDate('2026-12-31')).toMatch(/31 Dec 2026/);
  });

  it('returns the original text when it is not a date', () => {
    expect(formatDate('soon')).toBe('soon');
    expect(formatDate(null)).toBe('');
  });
});

describe('formatTime', () => {
  it('drops the seconds', () => {
    expect(formatTime('19:00:00')).toBe('19:00');
    expect(formatTime(null)).toBe('');
  });
});