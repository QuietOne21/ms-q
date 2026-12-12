import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <>
      <h1 className="page-title">Page not found</h1>
      <p className="muted">That page doesn’t exist.</p>
      <Link className="btn" to="/">Back to restaurants</Link>
    </>
  );
}