import { formatDate } from '../format.js';

const LABELS = { created: 'Opened', alert: 'Alert', status: 'Status', note: 'Note', analysis: 'Analysis' };

// Newest event first. The message is rendered as plain text, so alert or note text can never
// inject HTML into the page.
export default function IncidentTimeline({ entries = [] }) {
  if (entries.length === 0) return <p className="muted">No timeline events yet.</p>;

  // reverse() works on a copy, so the entries prop is not changed. Reversing first means that
  // events with the same time ("opened" and the first alert) also show the later one first.
  const newestFirst = [...entries].reverse().sort((a, b) => new Date(b.at) - new Date(a.at));

  return (
    <ol className="timeline">
      {newestFirst.map((entry) => (
        <li key={entry._id} className={`timeline-item timeline-${entry.type}`}>
          <span className="timeline-label">{LABELS[entry.type] ?? entry.type}</span>
          <p className="timeline-message">{entry.message}</p>
          <time className="timeline-time" dateTime={entry.at}>
            {formatDate(entry.at)}
          </time>
        </li>
      ))}
    </ol>
  );
}
