import { describe, it, expect } from 'vitest';
import { luhnValid, formatCardNumber, formatExpiry, expiryValid, cardBrand } from './card.js';

describe('card helpers', () => {
  it('accepts real test numbers and rejects a changed digit', () => {
    expect(luhnValid('4242 4242 4242 4242')).toBe(true);
    expect(luhnValid('5555 5555 5555 4444')).toBe(true);
    expect(luhnValid('4242 4242 4242 4241')).toBe(false);
    expect(luhnValid('1234')).toBe(false);
  });

  it('formats the number in groups of four and the expiry as MM/YY', () => {
    expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242');
    expect(formatExpiry('1230')).toBe('12/30');
    expect(formatExpiry('1')).toBe('1');
  });

  it('treats a card as valid through the end of its expiry month', () => {
    const now = new Date(2026, 11, 20); // 20 December 2026
    expect(expiryValid('12/26', now)).toBe(true);
    expect(expiryValid('11/26', now)).toBe(false);
    expect(expiryValid('13/30', now)).toBe(false);
    expect(expiryValid('1/30', now)).toBe(false);
  });

  it('recognises Visa and Mastercard prefixes only', () => {
    expect(cardBrand('4242')).toBe('Visa');
    expect(cardBrand('5555 5555')).toBe('Mastercard');
    expect(cardBrand('2221 0000')).toBe('Mastercard');
    expect(cardBrand('2720 0000')).toBe('Mastercard');
    expect(cardBrand('2721 0000')).toBe('');
    expect(cardBrand('3782')).toBe('');
  });
});