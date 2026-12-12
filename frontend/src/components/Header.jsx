import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import './Header.css';

export default function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <header className="header">
      <span className="brand">Ms Q</span>
      <nav className="nav">
        <NavLink to="/">Restaurants</NavLink>
        {user?.role === 'res_admin' && <NavLink to="/admin">Admin</NavLink>}
        {user?.role === 'customer' && <NavLink to="/my-reservations">My Reservations</NavLink>}
        <button className="btn-outline">Ask the assistant</button>
        {user ? (
          <button className="btn-outline" onClick={handleLogout}>Log off</button>
        ) : (
          <>
            <NavLink to="/login">Log in</NavLink>
            <NavLink to="/register">Register</NavLink>
          </>
        )}
      </nav>
    </header>
  );
}