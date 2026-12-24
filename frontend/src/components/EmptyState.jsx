import { Link } from 'react-router-dom';

export default function EmptyState({ title, text, to, action }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      {text && <p className="muted">{text}</p>}
      {to && <Link className="btn" to={to}>{action}</Link>}
    </div>
  );
}