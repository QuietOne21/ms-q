import { useEffect, useState } from 'react';
import { apiFetch, apiDownload } from '../api.js';
import './AdminStats.css';

function isoDate(d) {
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

function WeeklyChart({ weeks }) {
  const W = 600;
  const H = 180;
  const max = Math.max(1, ...weeks.map((w) => w.reservations));
  const slot = W / weeks.length;
  const barW = slot * 0.6;

  return (
    <svg
      viewBox={`0 0 ${W} ${H + 24}`}
      className="chart"
      role="img"
      aria-label={`Reservations per week over the last ${weeks.length} weeks`}
    >
      {weeks.map((w, i) => {
        const h = (w.reservations / max) * (H - 24);
        const x = i * slot + (slot - barW) / 2;
        return (
          <g key={w.week_start}>
            <rect x={x} y={H - h} width={barW} height={h} rx="4" fill="var(--gold)">
              <title>{`Week of ${w.week_start}: ${w.reservations}`}</title>
            </rect>
            <text x={x + barW / 2} y={H - h - 6} textAnchor="middle" fontSize="12" fill="var(--text)">
              {w.reservations}
            </text>
            <text x={x + barW / 2} y={H + 16} textAnchor="middle" fontSize="11" fill="var(--muted)">
              {w.week_start.slice(5)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function AdminStats({ restaurantId }) {
  const base = `/restaurants/${restaurantId}`;
  const [stats, setStats] = useState(null);
  const [weeks, setWeeks] = useState(null);
  const [error, setError] = useState('');
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return isoDate(d);
  });
  const [to, setTo] = useState(() => isoDate(new Date()));
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  useEffect(() => {
    let ignore = false;
    Promise.all([apiFetch(`${base}/stats`), apiFetch(`${base}/stats/weekly?weeks=8`)])
      .then(([s, w]) => {
        if (!ignore) {
          setStats(s);
          setWeeks(w);
        }
      })
      .catch((err) => {
        if (!ignore) {
            setError(
                err.status === 404
                ? 'Statistics are not available for this restaurant.'
                : err.message
            );
        }
      });
    return () => {
      ignore = true;
    };
  }, [base]);

  async function handleExport(e) {
    e.preventDefault();
    setExportError('');
    setExporting(true);
    try {
      await apiDownload(
        `/reservations/restaurant/${restaurantId}/export?from=${from}&to=${to}`,
        `reservations_${from}_to_${to}.csv`
      );
    } catch (err) {
      setExportError(err.message);
    } finally {
      setExporting(false);
    }
  }

  if (error) return <p className="form-error" role="alert">{error}</p>;
  if (!stats || !weeks) return <p className="muted">Loading overview…</p>;

  const rating = typeof stats.average_rating === 'number' ? stats.average_rating.toFixed(1) : '—';

  return (
    <section>
      <div className="stat-grid">
        <div className="stat"><span className="muted">Today’s reservations</span><strong>{stats.reservations_today}</strong></div>
        <div className="stat"><span className="muted">Pending</span><strong>{stats.pending}</strong></div>
        <div className="stat"><span className="muted">Revenue this month</span><strong>R {Number(stats.revenue_this_month).toFixed(2)}</strong></div>
        <div className="stat"><span className="muted">Average rating</span><strong>{rating}</strong><span className="muted">{stats.review_count} reviews</span></div>
      </div>

      <h2 className="section-title">Reservations per week</h2>
      <div className="chart-box"><WeeklyChart weeks={weeks} /></div>

      <h2 className="section-title">Export</h2>
      <form className="inline-form" onSubmit={handleExport}>
        <label className="search">From<input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} required /></label>
        <label className="search">To<input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} required /></label>
        <button className="btn" disabled={exporting}>{exporting ? 'Preparing…' : 'Download CSV'}</button>
      </form>
      {exportError && <p className="form-error" role="alert">{exportError}</p>}
    </section>
  );
}