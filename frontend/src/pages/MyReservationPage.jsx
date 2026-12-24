import { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import './MyReservationPage.css';
import usePageTitle from '../usePageTitle.js';
import { useNavigate } from 'react-router-dom';
import { formatDate, formatTime } from '../format.js';
import EmptyState from '../components/EmptyState.jsx';

const PAGE_SIZE = 20;

function ReviewForm({ reservationId, onDone }) {

  usePageTitle('My reservations');

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiFetch('/reviews/', {
        method: 'POST',
        body: {
          reservation_id: reservationId,
          rating: Number(rating),
          ...(comment.trim() ? { comment: comment.trim() } : {}),
        },
      });
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <label>
        Rating
        <select value={rating} onChange={(e) => setRating(e.target.value)}>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>{n} out of 5</option>
          ))}
        </select>
      </label>
      <label>
        Comment (optional)
        <textarea rows="3" value={comment} onChange={(e) => setComment(e.target.value)} />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn" disabled={submitting}>
        {submitting ? 'Sending…' : 'Submit review'}
      </button>
    </form>
  );
}

function ReservationCard({ reservation, restaurantName, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [reviewed, setReviewed] = useState(false);

  const { id, restaurant_id, date, time, party_size, status, special_requests } = reservation;
  const canCancel = status === 'pending' || status === 'confirmed';

  const navigate = useNavigate();

  async function handleCancel() {
    if (!window.confirm(`Cancel your reservation at ${restaurantName ?? 'this restaurant'} on ${formatDate(date)}?`)) return;
    setError('');
    setBusy(true);
    try {
      const updated = await apiFetch(`/reservations/${id}/cancel`, { method: 'PUT' });
      onChange(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="res-card">
      <div className="res-top">
        <strong>{restaurantName ?? `Restaurant #${restaurant_id}`}</strong>
        <span className={`chip chip-${status}`}>{String(status).replace('_', ' ')}</span>
      </div>
      <p className="muted">
        {formatDate(date)} · {formatTime(time)} · {party_size} guests
      </p>
      {special_requests && <p className="muted">Request: {special_requests}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="res-actions">

        {status === 'pending' && (
          <button
            className='btn'
            onClick={() =>
              navigate('/pay-reservation', {
                state: {
                  reservation,
                  restaurant: {id: restaurant_id, name: restaurantName ?? `Restaurant #${restaurant_id}`},
                },
              })
            }
            >
              Complete payment
          </button>
        )}

        {canCancel && (
          <button className="btn-outline" onClick={handleCancel} disabled={busy}>
            {busy ? 'Cancelling…' : 'Cancel reservation'}
          </button>
        )}
        {status === 'completed' && !reviewed && !reviewing && (
          <button className="btn" onClick={() => setReviewing(true)}>Leave a review</button>
        )}
      </div>

      {reviewing && !reviewed && (
        <ReviewForm
          reservationId={id}
          onDone={() => {
            setReviewing(false);
            setReviewed(true);
          }}
        />
      )}
      {reviewed && <p className="muted">Thank you for your review.</p>}
    </li>
  );
}

export default function MyReservationsPage() {
  const [reservations, setReservations] = useState([]);
  const [total, setTotal] = useState(0);
  const [names, setNames] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load(offset) {
    setLoading(true);
    setError('');
    try {
      const page = await apiFetch(`/reservations/?limit=${PAGE_SIZE}&offset=${offset}`);
      setReservations((prev) => (offset === 0 ? page.items : [...prev, ...page.items]));
      setTotal(page.total);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(0);
    apiFetch('/restaurants/?limit=100')
      .then((page) => setNames(Object.fromEntries(page.items.map((r) => [r.id, r.name]))))
      .catch(() => {});
  }, []);

  function replaceOne(updated) {
    setReservations((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }

  return (
    <>
      <h1 className="page-title">My reservations</h1>
      {error && <p className="form-error" role="alert">{error}</p>}
      {loading && <p className="muted">Loading…</p>}
      {!loading && !error && reservations.length === 0 && (
        <EmptyState
          title="No reservations yet"
          text="When you book a table, it will show up here."
          to="/"
          action="Browse restaurants"
        />
      )}
      <ul className="res-list">
        {reservations.map((r) => (
          <ReservationCard
            key={r.id}
            reservation={r}
            restaurantName={names[r.restaurant_id]}
            onChange={replaceOne}
          />
        ))}
      </ul>
      {!loading && reservations.length < total && (
        <button className="btn-outline" onClick={() => load(reservations.length)}>
          Load more
        </button>
      )}
    </>
  );
}