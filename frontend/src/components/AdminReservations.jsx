import { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import '../pages/MyReservationPage.css';
import './AdminReservations.css';
import { formatDate, formatTime } from '../format.js';
import EmptyState from './EmptyState.jsx';

const PAGE_SIZE = 20;

function Row({ reservation, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { id, customer_id, date, time, party_size, status, special_requests } = reservation;

  async function setStatus(next) {
    setError('');
    setBusy(true);
    try {
      const updated = await apiFetch(`/reservations/${id}/status`, {
        method: 'PUT',
        body: { status: next },
      });
      onChange(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <tr>
      <td>Guest #{customer_id}</td>
      <td>{formatDate(date)} · {formatTime(time)}</td>
      <td>{party_size}</td>
      <td>{special_requests || '—'}</td>
      <td><span className={`chip chip-${status}`}>{String(status).replace('_', ' ')}</span></td>
      <td>
        <div className="row-actions">
          {status === 'pending' && (
            <button className="btn-outline" disabled={busy} onClick={() => setStatus('confirmed')}>
              Confirm
            </button>
          )}
          {status === 'confirmed' && (
            <>
              <button className="btn-outline" disabled={busy} onClick={() => setStatus('completed')}>
                Mark completed
              </button>
              <button className="btn-outline" disabled={busy} onClick={() => setStatus('no_show')}>
                No-show
              </button>
            </>
          )}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
      </td>
    </tr>
  );
}

export default function AdminReservations({ restaurantId }) {
  const [reservations, setReservations] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');

  async function load(offset) {
    setLoading(true);
    setError('');
    try {
      const page = await apiFetch(
        `/reservations/restaurant/${restaurantId}?limit=${PAGE_SIZE}&offset=${offset}`
      );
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
  }, []);

  function replaceOne(updated) {
    setReservations((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }

  const visible = filter === 'all' ? reservations : reservations.filter((r) => r.status === filter);

  return (
    <section>
      <h2 className="section-title">Reservations</h2>

      <label className="search">
        Show
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="completed">Completed</option>
          <option value="no_show">No-show</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </label>

      {error && <p className="form-error" role="alert">{error}</p>}
      {loading && <p className="muted">Loading reservations…</p>}
      {!loading && !error && reservations.length === 0 && (
        <EmptyState title="No reservations yet" text="Bookings for this restaurant will appear here." />
      )}
      {!loading && reservations.length > 0 && visible.length === 0 && (
        <p className="muted">Nothing with that status.</p>
      )}

      {visible.length > 0 && (
        <div className="table-wrap">
          <table className="res-table">
            <thead>
              <tr>
                <th>Guest</th>
                <th>When</th>
                <th>Party</th>
                <th>Requests</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <Row key={r.id} reservation={r} onChange={replaceOne} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && reservations.length < total && (
        <button className="btn-outline" onClick={() => load(reservations.length)}>
          Load more
        </button>
      )}
    </section>
  );
}