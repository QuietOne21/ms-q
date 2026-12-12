import { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import './MenuStep.css';

export default function MenuStep({ restaurant, reservation, onDone }) {
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let ignore = false;
    Promise.all([
      apiFetch(`/restaurants/${restaurant.id}/categories/`),
      apiFetch(`/restaurants/${restaurant.id}/items/`),
    ])
      .then(([cats, its]) => {
        if (ignore) return;
        setCategories(cats);
        setItems(its.filter((i) => i.is_available));
      })
      .catch((err) => !ignore && setError(err.message))
      .finally(() => !ignore && setLoading(false));
    return () => {
      ignore = true;
    };
  }, [restaurant.id]);

  function change(itemId, delta) {
    setQuantities((prev) => {
      const next = Math.min(100, Math.max(0, (prev[itemId] ?? 0) + delta));
      return { ...prev, [itemId]: next };
    });
  }

  const chosen = items.filter((i) => (quantities[i.id] ?? 0) > 0);
  const itemsTotal = chosen.reduce((sum, i) => sum + Number(i.price) * quantities[i.id], 0);
  const fee = Number(restaurant.reservation_fee);

  async function handleContinue() {
    setError('');
    if (chosen.length === 0) {
      onDone(null, fee);
      return;
    }
    setSubmitting(true);
    try {
      const order = await apiFetch('/orders/', {
        method: 'POST',
        body: {
          reservation_id: reservation.id,
          items: chosen.map((i) => ({ menu_item_id: i.id, quantity: quantities[i.id] })),
        },
      });
      onDone(order, itemsTotal + fee);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p className="muted">Loading menu…</p>;

  return (
    <div className="menu-step">
      <section>
        {items.length === 0 && (
          <p className="muted">No dishes are available to pre-order right now.</p>
        )}
        {categories.map((cat) => {
          const catItems = items.filter((i) => i.category_id === cat.id);
          if (catItems.length === 0) return null;
          return (
            <div key={cat.id} className="menu-category">
              <h3>{cat.name}</h3>
              <ul className="menu-list">
                {catItems.map((item) => (
                  <li key={item.id}>
                    {item.image_url && <img className="thumb" src={item.image_url} alt="" />}
                    <div className="grow">
                      <strong>{item.name}</strong>
                      {item.description && <p className="muted">{item.description}</p>}
                      <span className="muted">R {Number(item.price).toFixed(2)}</span>
                    </div>
                    <div className="qty">
                      <button
                        type="button"
                        className="btn-outline"
                        aria-label={`Remove one ${item.name}`}
                        onClick={() => change(item.id, -1)}
                      >
                        −
                      </button>
                      <span aria-live="polite">{quantities[item.id] ?? 0}</span>
                      <button
                        type="button"
                        className="btn-outline"
                        aria-label={`Add one ${item.name}`}
                        onClick={() => change(item.id, 1)}
                      >
                        +
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      <aside className="summary">
        <h2>Your reservation</h2>
        <p className="muted">
          {reservation.date} · {reservation.time} · {reservation.party_size} guests
        </p>
        {chosen.map((i) => (
          <div key={i.id} className="summary-line">
            <span>{i.name} × {quantities[i.id]}</span>
            <span>R {(Number(i.price) * quantities[i.id]).toFixed(2)}</span>
          </div>
        ))}
        <div className="summary-line muted">
          <span>Reservation fee</span>
          <span>R {fee.toFixed(2)}</span>
        </div>
        <div className="summary-line total">
          <span>Estimated total</span>
          <span>R {(itemsTotal + fee).toFixed(2)}</span>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn" onClick={handleContinue} disabled={submitting}>
          {submitting ? 'Saving…' : chosen.length ? 'Continue to payment' : 'Skip pre-order'}
        </button>
      </aside>
    </div>
  );
}