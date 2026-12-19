import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api.js';

export default function PaymentStep({ restaurant, reservation, estimate }) {
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [payment, setPayment] = useState(null);

  async function handlePay() {
    setError('');
    setStatus('paying');
    try {
      const result = await apiFetch('/payments/', {
        method: 'POST',
        body: { reservation_id: reservation.id },
      });
      setPayment(result);
      setStatus('paid');
    } catch (err) {
      setStatus('idle');
      if (err.status === 402) {
        setError('Your payment didn’t go through. You can try again.');
      } else if (err.status === 400 && /cancelled/i.test(err.message)) {
        setError('This reservation was cancelled, or its payment hold expired. Please make a new booking.');
      } else {
        setError(err.message);
      }
    }
  }

  if (status === 'paid') {
    return (
      <>
        <h2 className="section-title">Payment received</h2>
        <p>
          Thank you. Your table at {restaurant.name} is confirmed for {reservation.date} at{' '}
          {String(reservation.time).slice(0, 5)}.
        </p>
        {payment?.amount && <p className="muted">Amount paid: R {Number(payment.amount).toFixed(2)}</p>}
        <Link className="btn" to="/my-reservations">View my reservations</Link>
      </>
    );
  }

  return (
    <div className="summary" style={{ maxWidth: 420 }}>
      <h2>Confirm and pay</h2>
      <p className="muted">
        {restaurant.name} · {reservation.date} · {String(reservation.time).slice(0, 5)} · {reservation.party_size} guests
      </p>
      {typeof estimate === 'number' && (
        <div className="summary-line total">
          <span>Estimated total</span>
          <span>R {estimate.toFixed(2)}</span>
        </div>
      )}
      <p className="muted">The final amount is calculated by the restaurant system.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn" onClick={handlePay} disabled={status === 'paying'}>
        {status === 'paying' ? 'Processing…' : error ? 'Try again' : 'Pay now'}
      </button>
    </div>
  );
}