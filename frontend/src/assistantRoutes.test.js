import { describe, it, expect, vi } from 'vitest';
import { pathFor, describeError } from './assistantRoutes.js';

const customer = { role: 'customer' };
const admin = { role: 'res_admin' };
const nav = (target, restaurant_id = null) => ({ type: 'navigate', target, restaurant_id });

describe('pathFor', () => {
  it('maps every known target to a real route', () => {
    expect(pathFor(nav('home'), customer)).toBe('/');
    expect(pathFor(nav('restaurants'), customer)).toBe('/');
    expect(pathFor(nav('my_reservations'), customer)).toBe('/my-reservations');
    expect(pathFor(nav('restaurant_detail', 7), customer)).toBe('/restaurants/7');
  });

  it('needs a positive whole-number id for restaurant_detail', () => {
    for (const bad of [null, undefined, 0, -3, '2', 1.5]) {
      expect(pathFor(nav('restaurant_detail', bad), customer)).toBeNull();
    }
  });

  it('ignores unknown targets, including names every object inherits', () => {
    for (const target of ['evil', 'constructor', 'toString', '__proto__', undefined]) {
      expect(pathFor(nav(target), customer)).toBeNull();
    }
  });

  it('offers the admin dashboard only to restaurant admins', () => {
    expect(pathFor(nav('admin_dashboard'), admin)).toBe('/admin');
    expect(pathFor(nav('admin_dashboard'), customer)).toBeNull();
    expect(pathFor(nav('admin_dashboard'), null)).toBeNull();
  });

  it('ignores actions that are missing or are not navigate', () => {
    expect(pathFor(undefined, customer)).toBeNull();
    expect(pathFor({ type: 'delete', target: 'home' }, customer)).toBeNull();
  });
});

describe('describeError', () => {
  it('has friendly messages for an expired session and rate limiting', () => {
    expect(describeError({ status: 401 })).toMatch(/session expired/i);
    expect(describeError({ status: 429 })).toMatch(/too many messages/i);
  });

  it('shows the backend text for a 503, with a fallback', () => {
    expect(describeError({ status: 503, data: { detail: 'Provider is busy' } })).toBe('Provider is busy');
    expect(describeError({ status: 503, data: null })).toMatch(/unavailable/i);
  });

  it('never leaks raw error details for anything else', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const generic = 'Something went wrong. Please try again.';
    expect(describeError({ status: 500, message: 'SQL syntax error near users' })).toBe(generic);
    expect(describeError({ status: 422, data: { detail: [{ loc: ['body', 'message'] }] } })).toBe(generic);
  });
});