import { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import usePageTitle from '../usePageTitle.js';
import AdminStats from '../components/AdminStats.jsx';
import AdminReservations from '../components/AdminReservations.jsx';
import AdminMenu from '../components/AdminMenu.jsx';
import RestaurantForm from '../components/RestaurantForm.jsx';

export default function AdminPage() {
  usePageTitle('Admin');

  const [restaurants, setRestaurants] = useState([]);
  const [restaurantId, setRestaurantId] = useState('');
  const [tab, setTab] = useState('overview');
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
  apiFetch('/restaurants/mine')
    .then((data) => {
      const list = Array.isArray(data) ? data : data.items;
      setRestaurants(list);
      if (list.length > 0) setRestaurantId(String(list[0].id));
    })
    .catch((err) => setError(err.message))
    .finally(() => setLoading(false));
}, []);

  function handleSaved(saved) {
    setRestaurants((prev) =>
      prev.some((r) => r.id === saved.id)
        ? prev.map((r) => (r.id === saved.id ? saved : r))
        : [...prev, saved]
    );
    setRestaurantId(String(saved.id));
    setForm(null);
  }

  const current = restaurants.find((r) => String(r.id) === restaurantId);

  return (
    <>
      <h1 className="page-title">Admin dashboard</h1>
      {error && <p className="form-error" role="alert">{error}</p>}
      {loading && <p className="muted">Loading…</p>}

      {!loading && (
        <>
          {form ? (
            <RestaurantForm
              key={form === 'edit' ? current?.id : 'new'}
              restaurant={form === 'edit' ? current : null}
              onSaved={handleSaved}
              onCancel={() => setForm(null)}
            />
          ) : (
            <div className="row-actions" style={{ marginBottom: 16 }}>
              <button className="btn" onClick={() => setForm('new')}>Add restaurant</button>
              {current && (
                <button className="btn-outline" onClick={() => setForm('edit')}>
                  Edit {current.name}
                </button>
              )}
            </div>
          )}

          {restaurants.length === 0 && !error && (
            <p className="muted">You have no restaurants yet. Add one to get started.</p>
          )}

          {restaurants.length > 0 && (
            <>
              <label className="search">
                Restaurant
                <select value={restaurantId} onChange={(e) => setRestaurantId(e.target.value)}>
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </label>

              <div className="row-actions" style={{ margin: '8px 0 24px' }}>
                <button
                  className={tab === 'overview' ? 'btn' : 'btn-outline'}
                  onClick={() => setTab('overview')}
                >
                  Overview
                </button>
                <button
                  className={tab === 'reservations' ? 'btn' : 'btn-outline'}
                  onClick={() => setTab('reservations')}
                >
                  Reservations
                </button>
                <button
                  className={tab === 'menu' ? 'btn' : 'btn-outline'}
                  onClick={() => setTab('menu')}
                >
                  Menu
                </button>
              </div>

              {tab === 'overview' && <AdminStats key={restaurantId} restaurantId={restaurantId} />}
              {tab === 'reservations' && <AdminReservations key={restaurantId} restaurantId={restaurantId} />}
              {tab === 'menu' && <AdminMenu key={restaurantId} restaurantId={restaurantId} />}
            </>
          )}
        </>
      )}
    </>
  );
}