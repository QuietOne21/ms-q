import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch } from '../api.js';
import usePageTitle from '../usePageTitle.js';
import './RestaurantPage.css';

export default function RestaurantPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  usePageTitle(data?.restaurant.name);

  useEffect(() => {
    let ignore = false;
    setData(null);
    setError('');

    const loadReviews = apiFetch(`/restaurants/${id}/reviews?limit=10`)
      .then((page) => ({ page, failed: false }))
      .catch((err) => {
        console.warn('Reviews failed to load:', err.status, err.message);
        return { page: { items: [] }, failed: true };
      });

    Promise.all([
      apiFetch(`/restaurants/${id}`),
      apiFetch(`/restaurants/${id}/categories/`),
      apiFetch(`/restaurants/${id}/items/`),
      apiFetch(`/restaurants/${id}/rating`),
      loadReviews,
    ])
      .then(([restaurant, categories, items, rating, reviews]) => {
        if (!ignore) {
          setData({
            restaurant,
            categories,
            items,
            rating,
            reviews: reviews.page,
            reviewsFailed: reviews.failed,
          });
        }
      })
      .catch((err) => {
        if (!ignore) setError(err.status === 404 ? 'Restaurant not found.' : err.message);
      });

    return () => {
      ignore = true;
    };
  }, [id]);

  if (error) return <p className="form-error" role="alert">{error}</p>;
  if (!data) {
    return (
      <>
        <p role="status" className="sr-only">Loading restaurant…</p>
        <div className="skeleton" style={{ height: 56, width: '50%' }} />
        <div className="skeleton" style={{ height: 20, width: '70%', marginTop: 16 }} />
        <div className="skeleton" style={{ height: 240, marginTop: 32 }} />
      </>
    );
  }

  const { restaurant, categories, items, rating, reviews, reviewsFailed } = data;
  const fee = Number(restaurant.reservation_fee);

  return (
    <>
      <h1 className="page-title">{restaurant.name}</h1>
      <p className="muted">
        {[restaurant.cusine_type, restaurant.address, restaurant.phone].filter(Boolean).join(' · ')}
      </p>
      {restaurant.description && <p>{restaurant.description}</p>}
      <p className="muted">
        {fee > 0 ? `Reservation fee: R ${fee.toFixed(2)}` : 'No reservation fee'}
        {typeof rating.average_rating === 'number' &&
          ` · Rated ${rating.average_rating.toFixed(1)} (${rating.review_count} reviews)`}
      </p>
      <Link className="btn" to={`/restaurants/${id}/book`}>Reserve a table</Link>

      <h2 className="section-title">Menu</h2>
      {categories.length === 0 && <p className="muted">The menu isn’t available yet.</p>}
      {categories.map((cat) => {
        const catItems = items.filter((i) => i.category_id === cat.id);
        if (catItems.length === 0) return null;
        return (
          <section key={cat.id} className="menu-category">
            <h3>{cat.name}</h3>
            <ul className="menu-list">
              {catItems.map((item) => (
                <li key={item.id} className={item.is_available ? '' : 'unavailable'}>
                  <div>
                    <strong>{item.name}</strong>
                    {!item.is_available && <span className="tag">Unavailable</span>}
                    {item.description && <p className="muted">{item.description}</p>}
                  </div>
                  <span>R {Number(item.price).toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <h2 className="section-title">Reviews</h2>
      {reviewsFailed && (
        <p className="form-error" role="alert">Reviews couldn’t be loaded right now. Please try again later.</p>
      )}
      {!reviewsFailed && reviews.items.length === 0 && <p className="muted">No reviews yet.</p>}
      <ul className="review-list">
        {reviews.items.map((rev) => (
          <li key={rev.id}>
            <strong aria-label={`${rev.rating} out of 5`}>
              {'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}
            </strong>
            {rev.comment && <p>{rev.comment}</p>}
          </li>
        ))}
      </ul>
    </>
  );
}