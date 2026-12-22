import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api.js';
import { cardBrand, expiryValid, formatCardNumber, formatExpiry, luhnValid } from '../card.js';
import './PaymentStep.css';

const EMPTY = { name: '', number: '', expiry: '', cvv: '' };

function validate(card) {
  const errors = {};
  if (card.name.trim().length < 2) errors.name = 'Enter the name on the card.';
  if (!luhnValid(card.number)) errors.number = 'This card number is not valid.';
  if (!expiryValid(card.expiry)) errors.expiry = 'Enter a valid, future expiry date (MM/YY).';
  if (!/^\d{3}$/.test(card.cvv)) errors.cvv = 'Enter the 3-digit security code.';
  return errors;
}

function Field({ id, label, error, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && <span id={`${id}-error`} className="field-error">{error}</span>}
    </div>
  );
}

export default function PaymentStep({ restaurant, reservation, estimate }) {
  const [status, setStatus] = useState('idle'); // idle | paying | paid
  const [card, setCard] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [payment, setPayment] = useState(null);

  const set = (field, value) => setCard((prev) => ({ ...prev, [field]: value }));
  const describe = (id, hasError) => (hasError ? { 'aria-invalid': true, 'aria-describedby': `${id}-error` } : {});

  async function handlePay(e) {
    e.preventDefault();
    const found = validate(card);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setError('');
    setStatus('paying');
    try {
      // Only the reservation id is sent. Card details stay in this component.
      const result = await apiFetch('/payments/', {
        method: 'POST',
        body: { reservation_id: reservation.id },
      });
      setCard(EMPTY);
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
        <dl className="receipt">
          <dt>Reference number</dt>
          <dd className="ref">{payment?.payment_reference ?? 'Not available'}</dd>
          {payment?.amount && (
            <>
              <dt>Amount paid</dt>
              <dd>R {Number(payment.amount).toFixed(2)}</dd>
            </>
          )}
          <dt>Reservation</dt>
          <dd>#{reservation.id}</dd>
        </dl>
        <p className="muted">Keep your reference number if you need to contact the restaurant.</p>
        <div className="row-actions">
          <Link className="btn" to="/my-reservations">View my reservations</Link>
          <Link className="btn-outline" to="/">Back to restaurants</Link>
        </div>
      </>
    );
  }

  const brand = cardBrand(card.number);

  return (
    <form className="auth-form pay-form" onSubmit={handlePay} noValidate>
      <h2>Confirm and pay</h2>
      <p className="muted">
        {restaurant.name} · {reservation.date} · {String(reservation.time).slice(0, 5)} · {reservation.party_size} guests
      </p>
      {typeof estimate === 'number' && (
        <div className="summary-line total">
          <span className="line-name">Estimated total</span>
          <span>R {estimate.toFixed(2)}</span>
        </div>
      )}
      <p className="muted">The final amount is calculated by the restaurant system.</p>

      <p className="demo-note">
        Demo payment: no real charge is made. Card details are checked in your browser only and are
        never sent to the server or stored. Use a test number such as 4242 4242 4242 4242.
      </p>

      <Field id="pay-name" label="Cardholder name" error={errors.name}>
        <input
          id="pay-name"
          value={card.name}
          onChange={(e) => set('name', e.target.value)}
          autoComplete="off"
          {...describe('pay-name', errors.name)}
        />
      </Field>

      <Field id="pay-number" label="Card number" error={errors.number}>
        <input
          id="pay-number"
          inputMode="numeric"
          maxLength={23}
          value={card.number}
          onChange={(e) => set('number', formatCardNumber(e.target.value))}
          autoComplete="off"
          {...describe('pay-number', errors.number)}
        />
        {brand && !errors.number && <span className="card-brand">{brand}</span>}
      </Field>

      <div className="card-row">
        <Field id="pay-expiry" label="Expiry (MM/YY)" error={errors.expiry}>
          <input
            id="pay-expiry"
            inputMode="numeric"
            maxLength={5}
            placeholder="MM/YY"
            value={card.expiry}
            onChange={(e) => set('expiry', formatExpiry(e.target.value))}
            autoComplete="off"
            {...describe('pay-expiry', errors.expiry)}
          />
        </Field>
        <Field id="pay-cvv" label="CVV" error={errors.cvv}>
          <input
            id="pay-cvv"
            type="password"
            inputMode="numeric"
            maxLength={3}
            value={card.cvv}
            onChange={(e) => set('cvv', e.target.value.replace(/\D/g, ''))}
            autoComplete="off"
            {...describe('pay-cvv', errors.cvv)}
          />
        </Field>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      <button className="btn" disabled={status === 'paying'}>
        {status === 'paying' ? 'Processing…' : error ? 'Try again' : 'Pay now'}
      </button>
    </form>
  );
}