import { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import RestaurantCard from '../components/RestaurantCard.jsx';
import './HomePage.css';
import usePageTitle from '../usePageTitle.js';
import { CardSkeletons } from '../components/Skeletons.jsx';
import EmptyState from '../components/EmptyState.jsx';

const PAGE_SIZE = 20;

export default function HomePage() {

  usePageTitle('Restaurants');

  const [restaurants, setRestaurants] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  async function load(offset) {
    setLoading(true);
    setError('');
    try {
      const page = await apiFetch(`/restaurants/?limit=${PAGE_SIZE}&offset=${offset}`);
      setRestaurants((prev) => (offset === 0 ? page.items : [...prev, ...page.items]));
      setTotal(page.total);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(0);
  }, []);

  const term = search.trim().toLowerCase();
  const visible = restaurants.filter(
    (r) =>
      r.name.toLowerCase().includes(term) ||
      (r.cusine_type ?? '').toLowerCase().includes(term)
  );

  return (
    <>
      <h1 className="page-title">Pick your fine dining experience</h1>
      <p className="muted">Browse restaurants, reserve a table and pre-order your meal.</p>

      <label className="search">
        Search
        <input
          type="text"
          placeholder="Restaurant name or cuisine"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="grid">
        {visible.map((r) => (
          <RestaurantCard key={r.id} restaurant={r} />
        ))}
      </div>

      {loading && (
      <>
        <p role="status" className="sr-only">Loading restaurants…</p>
        <CardSkeletons />
      </>
      )}
      {!loading && !error && restaurants.length === 0 && (
        <EmptyState title="No restaurants yet" text="Check back soon." />
      )}
      {!loading && restaurants.length > 0 && visible.length === 0 && (
        <p className="muted">No restaurants match “{search}”.</p>
      )}

      {!loading && restaurants.length < total && (
        <button className="btn-outline" onClick={() => load(restaurants.length)}>
          Load more
        </button>
      )}
    </>
  );
}