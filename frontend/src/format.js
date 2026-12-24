const dateFormat = new Intl.DateTimeFormat('en-ZA', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function formatDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ''));
  if (!m) return String(iso ?? '');
  // Build the date from its parts, so a time zone can never shift it to the day before
  return dateFormat.format(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

export function formatTime(value) {
  const m = /^(\d{2}):(\d{2})/.exec(String(value ?? ''));
  return m ? `${m[1]}:${m[2]}` : String(value ?? '');
}