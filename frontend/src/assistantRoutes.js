const ROUTES = {
  home: () => '/',
  restaurants: () => '/',
  my_reservations: () => '/my-reservations',
  restaurant_detail: (action) =>
    Number.isInteger(action.restaurant_id) && action.restaurant_id > 0
      ? `/restaurants/${action.restaurant_id}`
      : null,
  admin_dashboard: () => '/admin',
};

export function pathFor(action, user) {
  if (!action || action.type !== 'navigate') return null;
  if (!Object.hasOwn(ROUTES, action.target)) return null;
  if (action.target === 'admin_dashboard' && user?.role !== 'res_admin') return null;
  return ROUTES[action.target](action);
}

export function describeError(err) {
  if (err.status === 401) return 'Your session expired. Please log in again.';
  if (err.status === 429) return 'Too many messages. Please wait a minute and try again.';
  if (err.status === 503) {
    return typeof err.data?.detail === 'string'
      ? err.data.detail
      : 'The assistant is unavailable right now. Please try again.';
  }
  if (err.status === 422 && import.meta.env.DEV) {
    console.warn('Assistant 422:', err.data?.detail);
  }
  return 'Something went wrong. Please try again.';
}