import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import usePageTitle from '../usePageTitle.js';

export default function RegisterPage() {

  usePageTitle('Create an account'); 

  const { register } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isOwner, setIsOwner] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const me = await register(fullName, email, password, isOwner ? inviteCode : '');
      navigate(me.role === 'restaurant_admin' ? '/admin' : '/', { replace: true });
    } catch (err) {
      setError(
        err.status === 429
          ? 'Too many attempts. Please wait a minute and try again.'
          : err.message
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <h1 className="page-title">Create an account</h1>
      <label>
        Full name
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
      </label>
      <label>
        Email
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label>
        Password (8+ characters)
        <input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
      </label>
      <label className="check">
        <input type="checkbox" checked={isOwner} onChange={(e) => setIsOwner(e.target.checked)} />
        I run a restaurant (invite code required)
      </label>
      {isOwner && (
        <label>
          Invite code
          <input value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} required />
        </label>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn" disabled={submitting}>
        {submitting ? 'Creating…' : 'Create account'}
      </button>
      <p className="muted">
        Already registered? <Link to="/login" style={{ color: 'var(--gold)' }}>Log in</Link>
      </p>
    </form>
  );
}