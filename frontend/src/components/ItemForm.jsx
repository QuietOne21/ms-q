import { useState } from 'react';
import { apiFetch } from '../api.js';

export default function ItemForm({ restaurantId, categories, item, defaultCategoryId, onSaved, onCancel }) {
  const [categoryId, setCategoryId] = useState(String(item?.category_id ?? defaultCategoryId));
  const [name, setName] = useState(item?.name ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [price, setPrice] = useState(item?.price ?? '');
  const [imageUrl, setImageUrl] = useState(item?.image_url ?? '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const body = {
      category_id: Number(categoryId),
      name: name.trim(),
      price: Number(price),
      ...(description.trim() ? { description: description.trim() } : {}),
      ...(imageUrl.trim() ? { image_url: imageUrl.trim() } : {}),
    };
    try {
      const base = `/restaurants/${restaurantId}/items/`;
      const saved = item
        ? await apiFetch(`${base}${item.id}`, { method: 'PUT', body })
        : await apiFetch(base, { method: 'POST', body });
      onSaved(saved);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="auth-form item-form" onSubmit={handleSubmit}>
      <h3>{item ? `Edit ${item.name}` : 'New dish'}</h3>
      <label>
        Category
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </label>
      <label>
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} required />
      </label>
      <label>
        Description (optional)
        <input value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <label>
        Price (R)
        <input type="number" step="0.01" min="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required />
      </label>
      <label>
        Image URL (optional, https://…)
        <input type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="row-actions">
        <button className="btn" disabled={submitting}>{submitting ? 'Saving…' : 'Save'}</button>
        <button type="button" className="btn-outline" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}