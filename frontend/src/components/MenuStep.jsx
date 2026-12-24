import { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import './MenuStep.css';
import { formatDate, formatTime } from '../format.js';

const MAX_QTY = 100;

export default function MenuStep({ restaurant, reservation, onDone }) {
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [categoryId, setCategoryId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [qty, setQty] = useState(1);
  const [lines, setLines] = useState({}); // { itemId: quantity }
  const [brokenImages, setBrokenImages] = useState({});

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

  const shownCategories = categories.filter((c) => items.some((i) => i.category_id === c.id));
  const activeCategory = shownCategories.find((c) => c.id === categoryId) ?? shownCategories[0];
  const catItems = activeCategory ? items.filter((i) => i.category_id === activeCategory.id) : [];
  const current = catItems.find((i) => i.id === selectedId) ?? catItems[0];

  const chosen = items.filter((i) => lines[i.id] > 0);
  const itemsTotal = chosen.reduce((sum, i) => sum + Number(i.price) * lines[i.id], 0);
  const fee = Number(restaurant.reservation_fee);

  function pickCategory(id) {
    setCategoryId(id);
    setSelectedId(null);
    setQty(1);
  }

  function pickItem(id) {
    setSelectedId(id);
    setQty(1);
  }

  function addToOrder() {
    if (!current) return;
    setLines((prev) => ({ ...prev, [current.id]: Math.min(MAX_QTY, (prev[current.id] ?? 0) + qty) }));
    setQty(1);
  }

  function removeLine(id) {
    setLines((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  async function handleContinue() {
    if (chosen.length === 0) return;
    setError('');
    setSubmitting(true);
    try {
      const order = await apiFetch('/orders/', {
        method: 'POST',
        body: {
          reservation_id: reservation.id,
          items: chosen.map((i) => ({ menu_item_id: i.id, quantity: lines[i.id] })),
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
      <section className="panel pick">
        {shownCategories.length === 0 ? (
          <p className="muted">No dishes are available to pre-order right now.</p>
        ) : (
          <>
            <div className="tabs">
              {shownCategories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={c.id === activeCategory.id ? 'btn' : 'btn-outline'}
                  aria-pressed={c.id === activeCategory.id}
                  onClick={() => pickCategory(c.id)}
                >
                  {c.name}
                </button>
              ))}
            </div>
            <ul className="pick-list">
              {catItems.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`pick-item${item.id === current.id ? ' selected' : ''}`}
                    aria-pressed={item.id === current.id}
                    onClick={() => pickItem(item.id)}
                  >
                    <span>
                      {item.name}
                      {lines[item.id] > 0 && <span className="badge">×{lines[item.id]}</span>}
                    </span>
                    <span className="muted">R {Number(item.price).toFixed(2)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {current && (
        <section className="panel detail">
          <div className="photo">
            {current.image_url && !brokenImages[current.id] ? (
              <img
                src={current.image_url}
                alt={current.name}
                loading="lazy"
                onError={() => setBrokenImages((prev) => ({ ...prev, [current.id]: true }))}
              />
            ) : (
              <span className="muted">No photo</span>
            )}
          </div>
          <div className="detail-body">
            <h2>{current.name}</h2>
            {current.description && <p className="muted">{current.description}</p>}
            <p>R {Number(current.price).toFixed(2)}</p>
            <div className="add-row">
              <div className="qty">
                <button
                  type="button"
                  className="btn-outline"
                  aria-label="Decrease quantity"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                >
                  −
                </button>
                <span aria-live="polite">{qty}</span>
                <button
                  type="button"
                  className="btn-outline"
                  aria-label="Increase quantity"
                  onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))}
                >
                  +
                </button>
              </div>
              <button type="button" className="btn" onClick={addToOrder}>Add to order</button>
            </div>
          </div>
        </section>
      )}

      <aside className="summary">
        <h2>Your reservation</h2>
        <p className="muted">
          {formatDate(reservation.date)} · {formatTime(reservation.time)} · {reservation.party_size} guests
        </p>

        {chosen.length === 0 && <p className="muted">No dishes added yet.</p>}
        {chosen.map((i) => (
          <div key={i.id} className="summary-line">
            <span className="line-name">{i.name} × {lines[i.id]}</span>
            <span>R {(Number(i.price) * lines[i.id]).toFixed(2)}</span>
            <button
              type="button"
              className="icon-btn"
              aria-label={`Remove ${i.name} from order`}
              onClick={() => removeLine(i.id)}
            >
              ✕
            </button>
          </div>
        ))}

        <div className="summary-line muted">
          <span className="line-name">Reservation fee</span>
          <span>R {fee.toFixed(2)}</span>
        </div>
        <div className="summary-line total">
          <span className="line-name">Estimated total</span>
          <span>R {(itemsTotal + fee).toFixed(2)}</span>
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}

        <button className="btn" onClick={handleContinue} disabled={submitting || chosen.length === 0}>
          {submitting ? 'Saving…' : 'Continue to payment'}
        </button>
        <button className="btn-outline" onClick={() => onDone(null, fee)} disabled={submitting}>
          Skip pre-order
        </button>
      </aside>
    </div>
  );
}