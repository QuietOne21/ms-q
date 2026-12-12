import { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import ItemForm from './ItemForm.jsx';
import '../pages/RestaurantPage.css';
import './AdminMenu.css';

export default function AdminMenu({ restaurantId }) {
  const base = `/restaurants/${restaurantId}`;
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    Promise.all([apiFetch(`${base}/categories/`), apiFetch(`${base}/items/`)])
      .then(([cats, its]) => {
        setCategories(cats);
        setItems(its);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function run(action) {
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err.message);
    }
  }

  const addCategory = (e) =>
    run(async () => {
      e.preventDefault();
      const cat = await apiFetch(`${base}/categories/`, {
        method: 'POST',
        body: { name: newCategory.trim() },
      });
      setCategories((prev) => [...prev, cat]);
      setNewCategory('');
    });

  const deleteCategory = (cat) =>
    run(async () => {
      if (!window.confirm(`Delete the category “${cat.name}”?`)) return;
      await apiFetch(`${base}/categories/${cat.id}`, { method: 'DELETE' });
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
    });

  const toggle = (item) =>
    run(async () => {
      const updated = await apiFetch(`${base}/items/${item.id}/availability`, {
        method: 'PATCH',
        body: { is_available: !item.is_available },
      });
      setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
    });

  const deleteItem = (item) =>
    run(async () => {
      if (!window.confirm(`Delete “${item.name}”?`)) return;
      await apiFetch(`${base}/items/${item.id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    });

  function handleSaved(saved) {
    setItems((prev) =>
      prev.some((i) => i.id === saved.id)
        ? prev.map((i) => (i.id === saved.id ? saved : i))
        : [...prev, saved]
    );
    setEditing(null);
  }

  if (loading) return <p className="muted">Loading menu…</p>;

  return (
    <section>
      <h2 className="section-title">Menu</h2>
      {error && <p className="form-error" role="alert">{error}</p>}

      <form className="inline-form" onSubmit={addCategory}>
        <label className="search">
          New category
          <input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} required />
        </label>
        <button className="btn">Add category</button>
      </form>

      {editing && (
        <ItemForm
          key={editing.item?.id ?? 'new'}
          restaurantId={restaurantId}
          categories={categories}
          item={editing.item}
          defaultCategoryId={editing.categoryId}
          onSaved={handleSaved}
          onCancel={() => setEditing(null)}
        />
      )}

      {categories.length === 0 && <p className="muted">Add a category to start building the menu.</p>}

      {categories.map((cat) => (
        <div key={cat.id} className="menu-category">
          <div className="cat-head">
            <h3>{cat.name}</h3>
            <div className="row-actions">
              <button className="btn-outline" onClick={() => setEditing({ item: null, categoryId: cat.id })}>
                Add dish
              </button>
              <button className="btn-outline" onClick={() => deleteCategory(cat)}>
                Delete category
              </button>
            </div>
          </div>
          <ul className="menu-list">
            {items.filter((i) => i.category_id === cat.id).map((item) => (
              <li key={item.id} className={item.is_available ? '' : 'unavailable'}>
                <div className="grow">
                  <strong>{item.name}</strong>
                  {!item.is_available && <span className="tag">Unavailable</span>}
                  {item.description && <p className="muted">{item.description}</p>}
                  <span className="muted">R {Number(item.price).toFixed(2)}</span>
                </div>
                <div className="row-actions">
                  <button className="btn-outline" onClick={() => toggle(item)}>
                    {item.is_available ? 'Mark unavailable' : 'Mark available'}
                  </button>
                  <button className="btn-outline" onClick={() => setEditing({ item, categoryId: cat.id })}>
                    Edit
                  </button>
                  <button className="btn-outline" onClick={() => deleteItem(item)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}