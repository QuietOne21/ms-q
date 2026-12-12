import { useState } from 'react';
import { apiFetch } from '../api.js';

export default function RestaurantForm({ restaurant, onSaved, onCancel }) {
  const [name, setName] = useState(restaurant?.name ?? '');
  const [description, setDescription] = useState(restaurant?.description ?? '');
  const [cuisine, setCuisine] = useState(restaurant?.cuisine_type ?? '');
  const [address, setAddress] = useState(restaurant?.address ?? '');
  const [phone, setPhone] = useState(restaurant?.phone ?? '');
  const [fee, setFee] = useState(restaurant?.reservation_fee ?? 0);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const body = {
      name: name.trim(),
      reservation_fee: Number(fee),
      ...(description.trim() ? { description: description.trim() } : {}),
      ...(cuisine.trim() ? { cuisine_type: cuisine.trim() } : {}),
      ...(address.trim() ? { address: address.trim() } : {}),
      ...(phone.trim() ? { phone: phone.trim() } : {}),
    };
    try {
      const saved = restaurant
        ? await apiFetch(`/restaurants/${restaurant.id}`, { method: 'PUT', body })
        : await apiFetch('/restaurants/', { method: 'POST', body });
      onSaved(saved);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="auth-form item-form" onSubmit={handleSubmit}>
      <h3>{restaurant ? `Edit ${restaurant.name}` : 'New restaurant'}</h3>
      <label>Name<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
      <label>Cuisine (e.g. French fine dining)<input value={cuisine} onChange={(e) => setCuisine(e.target.value)} /></label>
      <label>Description<input value={description} onChange={(e) => setDescription(e.target.value)} /></label>
      <label>Address<input value={address} onChange={(e) => setAddress(e.target.value)} /></label>
      <label>Phone<input value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
      <label>
        Reservation fee (R)
        <input type="number" step="0.01" min="0" value={fee} onChange={(e) => setFee(e.target.value)} required />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="row-actions">
        <button className="btn" disabled={submitting}>{submitting ? 'Saving…' : 'Save'}</button>
        <button type="button" className="btn-outline" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}