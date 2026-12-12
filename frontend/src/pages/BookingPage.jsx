import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch } from '../api';

import MenuStep from '../components/MenuStep.jsx';
import '../components/MenuStep.css';

import PaymentStep from '../components/PaymentStep.jsx';

import usePageTitle from '../usePageTitle.js';


function today() {
    const d = new Date();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return  `${d.getFullYear()}-${month}-${day}`;
}

export default function BookingPage() {
    const { id } = useParams();
    const [restaurant, setRestaurant]  = useState(null);
    const [date, setDate] = useState(today());
    const [time, setTime] = useState('19:00');
    const [partySize, setPartySize] = useState(2);
    const[specialRequests, setSpecialRequests] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [created, setCreated] = useState(null);
    const [step, setStep] = useState('details');
    const [order, setOrder] = useState(null);
    const [estimate, setEstimate] = useState(0);

    usePageTitle(restaurant?.name)

    useEffect(() => {
        apiFetch(`/restaurants/${id}`)
            .then(setRestaurant)
            .catch((err) => setError(err.message));
    }, [id]);

   async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const reservation = await apiFetch('/reservations/', {
        method: 'POST',
        body: {
          restaurant_id: Number(id),
          date,
          time: `${time}:00`,
          party_size: Number(partySize),
          ...(specialRequests.trim() ? { special_requests: specialRequests.trim() } : {}),
        },
      });
      setCreated(reservation);
      setStep('menu');
    } catch (err) {
      setError(err.status === 429 ? 'Too many requests. Please wait a moment.' : err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (created) {
  return (
    <>
      <h1 className="page-title">{restaurant?.name}</h1>
      <ol className="steps">
        <li>1. Details ✓</li>
        <li className={step === 'menu' ? 'current' : ''}>2. Menu</li>
        <li className={step === 'payment' ? 'current' : ''}>3. Payment</li>
      </ol>

      {step === 'menu' && restaurant && (
        <MenuStep
          restaurant={restaurant}
          reservation={created}
          onDone={(o, total) => {
            setOrder(o);
            setEstimate(total);
            setStep('payment');
          }}
        />
      )}

      {step === 'payment' && (
        <PaymentStep restaurant={restaurant} reservation={created} estimate={estimate} />
      )}
    </>
  );
}

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <h1 className="page-title">Reserve at {restaurant?.name ?? '…'}</h1>

      <label>
        Date
        <input type="date" min={today()} value={date} onChange={(e) => setDate(e.target.value)} required />
      </label>

      <label>
        Time
        <input type="time" step="900" value={time} onChange={(e) => setTime(e.target.value)} required />
      </label>

      <label>
        Number of guests
        <input
          type="number"
          min="1"
          max="20"
          value={partySize}
          onChange={(e) => setPartySize(e.target.value)}
          required
        />
      </label>

      <label>
        Special requests (optional)
        <input value={specialRequests} onChange={(e) => setSpecialRequests(e.target.value)} />
      </label>

      {error && <p className="form-error" role="alert">{error}</p>}

      <button className="btn" disabled={submitting}>
        {submitting ? 'Reserving…' : 'Reserve table'}
      </button>
    </form>
  );
}