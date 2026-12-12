import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api.js';

export default function PaymentStep({ restaurant, reservation, estimate }) {
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');

  async function handlePay() {
    setError('');
    setStatus('paying');
    try {
      const payment = await apiFetch('/payments/', {
        method: 'POST',
        body: { reservation_id: reservation.id },
      });
      setStatus('paid');
    } catch (err) {
      setStatus('idle');
      setError(
        err.status === 402
          ? 'Your payment didn’t go through. You can try again.'
          : err.message
      );
    }
  }

  if (status === 'paid') {
    return (
      <>
        <h2 className="section-title">Payment received</h2>
        <p>
          Thank you. Your table at {restaurant.name} is booked for {reservation.date} at{' '}
          {reservation.time}.
        </p>
        <Link className="btn" to="/">Back to restaurants</Link>
      </>
    );
  }

  return (
    <div className="summary" style={{ maxWidth: 420 }}>
      <h2>Confirm and pay</h2>
      <p className="muted">
        {restaurant.name} · {reservation.date} · {reservation.time} · {reservation.party_size} guests
      </p>
      <div className="summary-line total">
        <span>Estimated total</span>
        <span>R {estimate.toFixed(2)}</span>
      </div>
      <p className="muted">The final amount is calculated by the restaurant system.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn" onClick={handlePay} disabled={status === 'paying'}>
        {status === 'paying' ? 'Processing…' : error ? 'Try again' : 'Pay now'}
      </button>
    </div>
  );
}