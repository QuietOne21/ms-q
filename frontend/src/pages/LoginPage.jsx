import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import usePageTitle from '../usePageTitle.js';


export default function LoginPage() {

    usePageTitle('Log in');``

    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setSubmitting(true);

        try {
            const me = await login(email, password);
            const fallback = me.role === 'res_admin' ? '/admin' : '/';
            navigate(location.state?.from.pathname ?? fallback, { replace: true });

        } catch (err) {
            setError(
                err.status === 429
                ? 'Too many attempts. Please wait a minute and try again.'
                : err.message
            );
        }finally {
            setSubmitting(false);
        }
    }

    return (
        <form className="auth-form" onSubmit={handleSubmit}>
            <h1 className="page-title">Log in </h1>

            <label>
                Email
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>

            <label>
                Password
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </label>

            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="btn" disabled={submitting}>
                {submitting ? 'Logging in...' : 'Log in'}
            </button>

            <p className="muted">
                New here? <Link to="/register" style={{ color: 'var(--gold)' }}>Create an account</Link>
            </p>
        </form>
    );
}