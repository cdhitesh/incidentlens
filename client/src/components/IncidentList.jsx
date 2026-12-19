import { Link } from 'react-router';
import Badge from './Badge.jsx';
import { formatDate } from '../format.js';

export default function IncidentList({ incidents }) {
  return (
    <ul className="incident-list">
      {incidents.map((incident) => (
        <li key={incident._id}>
          <Link to={`/incidents/${incident._id}`} className="incident-card">
            <span className="incident-card-title">{incident.title}</span>
            <span className="badges">
              <Badge value={incident.severity} />
              <Badge value={incident.status} />
            </span>
            <span className="muted small">
              {incident.alertCount} alert{incident.alertCount === 1 ? '' : 's'} · last {formatDate(incident.lastAlertAt)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
