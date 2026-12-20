import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import './AssistantPanel.css';

const MAX_HISTORY = 10;
const MAX_MESSAGE = 1000;
const MAX_HISTORY_CONTENT = 2000;

// The lookup table is the allowlist: unknown targets are ignored.
const ROUTES = {
  home: () => '/',
  restaurants: () => '/',
  my_reservations: () => '/my-reservations',
  restaurant_detail: (action) =>
    Number.isInteger(action.restaurant_id) && action.restaurant_id > 0
      ? `/restaurants/${action.restaurant_id}`
      : null,
  admin_dashboard: () => '/admin',
};

function pathFor(action, user) {
  if (!action || action.type !== 'navigate') return null;
  if (!Object.hasOwn(ROUTES, action.target)) return null;
  if (action.target === 'admin_dashboard' && user?.role !== 'res_admin') return null;
  return ROUTES[action.target](action);
}

function describeError(err) {
  if (err.status === 401) return 'Your session expired. Please log in again.';
  if (err.status === 429) return 'Too many messages. Please wait a minute and try again.';
  if (err.status === 503) {
    return typeof err.data?.detail === 'string'
      ? err.data.detail
      : 'The assistant is unavailable right now. Please try again.';
  }
  if (err.status === 422 && import.meta.env.DEV) {
    console.warn('Assistant 422:', err.data?.detail);
  }
  return 'Something went wrong. Please try again.';
}

export default function AssistantPanel({ open, onClose }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const endRef = useRef(null);

  // A different person logging in must not see the previous conversation
  useEffect(() => {
    setMessages([]);
    setError('');
  }, [user?.id]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [messages]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSend(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || text.length > MAX_MESSAGE || sending) return;

    // Previous turns only: the current message goes in "message", never in history
    const history = messages
      .filter((m) => m.content.trim())
      .slice(-MAX_HISTORY)
      .map(({ role, content }) => ({ role, content: content.slice(0, MAX_HISTORY_CONTENT) }));

    setMessages([...messages, { role: 'user', content: text }]);
    setInput('');
    setError('');
    setSending(true);

    try {
      const res = await apiFetch('/assistant/chat', {
        method: 'POST',
        body: { message: text, history },
      });
      const reply = String(res.reply ?? '').trim() || 'Sorry, I couldn’t come up with an answer.';
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: reply, path: pathFor(res.actions?.[0], user) },
      ]);
    } catch (err) {
      setMessages(messages); // the backend never saw this turn, so take it back
      setInput(text);
      setError(describeError(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="assistant" role="dialog" aria-label="Assistant">
      <div className="assistant-head">
        <strong>Assistant</strong>
        <button className="btn-outline" onClick={onClose} aria-label="Close assistant">✕</button>
      </div>

      {!user ? (
        <div className="assistant-body">
          <p className="muted">Log in to use the assistant.</p>
          <Link className="btn" to="/login" onClick={onClose}>Log in</Link>
        </div>
      ) : (
        <>
          <div className="assistant-body" aria-live="polite">
            {messages.length === 0 && (
              <p className="muted">Ask me to find a restaurant, show a menu, check availability, or take you somewhere in the app.</p>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`bubble bubble-${m.role}`}>
                <span className="who">{m.role === 'user' ? 'You' : 'Assistant'}</span>
                <p>{m.content}</p>
                {m.path && (
                  <Link className="btn-outline" to={m.path} onClick={onClose}>Take me there</Link>
                )}
              </div>
            ))}
            {sending && <p className="muted">Thinking…</p>}
            <div ref={endRef} />
          </div>

          {error && <p className="form-error assistant-error" role="alert">{error}</p>}

          <form className="assistant-form" onSubmit={handleSend}>
            <input
              ref={inputRef}
              aria-label="Message"
              maxLength={MAX_MESSAGE}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a message…"
            />
            <button className="btn" disabled={sending || !input.trim()}>
              {sending ? '…' : 'Send'}
            </button>
          </form>
        </>
      )}
    </section>
  );
}