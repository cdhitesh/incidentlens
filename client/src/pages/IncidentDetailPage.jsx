import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { api } from '../api.js';
import { useApi } from '../useApi.js';
import { formatDate } from '../format.js';
import Badge from '../components/Badge.jsx';
import IncidentTimeline from '../components/IncidentTimeline.jsx';
import AnalysisPanel from '../components/AnalysisPanel.jsx';
import { Empty, ErrorMessage, Loading } from '../components/States.jsx';

// The only allowed next step from each status (the backend enforces the same rule).
const NEXT_ACTION = {
  open: { status: 'investigating', label: 'Start investigating' },
  investigating: { status: 'resolved', label: 'Mark resolved' },
};
const NOTE_MAX = 1000;

export default function IncidentDetailPage() {
  const { id } = useParams();
  const notice = useLocation().state?.notice;
  const { data: incident, error, loading, reload } = useApi((signal) => api.getIncident(id, signal), id);

  if (loading && !incident) return <Loading />;
  if (error?.status === 404 || error?.code === 'VALIDATION_ERROR') {
    return (
      <>
        <h1>Incident not found</h1>
        <Link to="/incidents">Back to incidents</Link>
      </>
    );
  }
  if (error) return <ErrorMessage error={error} onRetry={reload} />;

  return (
    <>
      <Link to="/incidents" className="small">
        ← All incidents
      </Link>
      {notice && <p className="notice">{notice}</p>}

      <div className="detail-header">
        <h1>{incident.title}</h1>
        <span className="badges">
          <Badge value={incident.severity} />
          <Badge value={incident.status} />
        </span>
      </div>

      <dl className="facts">
        <div>
          <dt>Service</dt>
          <dd>{incident.service}</dd>
        </div>
        <div>
          <dt>Alerts</dt>
          <dd>{incident.alertCount}</dd>
        </div>
        <div>
          <dt>First alert</dt>
          <dd>{formatDate(incident.firstAlertAt)}</dd>
        </div>
        <div>
          <dt>Last alert</dt>
          <dd>{formatDate(incident.lastAlertAt)}</dd>
        </div>
      </dl>

      <StatusAction incident={incident} onChanged={reload} />

      <AnalysisPanel incident={incident} onChanged={reload} />

      <div className="detail-grid">
        <section>
          <h2>Timeline</h2>
          <NoteForm incidentId={incident._id} onAdded={reload} />
          <IncidentTimeline entries={incident.timeline} />
        </section>

        <div>
          <section>
            <h2>Deployments in the hour before</h2>
            {incident.relatedDeployments.length === 0 ? (
              <Empty>No deployments of {incident.service} in the 60 minutes before the first alert.</Empty>
            ) : (
              <ul className="plain-list">
                {incident.relatedDeployments.map((deployment) => (
                  <li key={deployment._id}>
                    <strong>{deployment.version}</strong> by {deployment.author}
                    <span className="muted small"> · {formatDate(deployment.deployedAt)}</span>
                    {deployment.description && <p className="small">{deployment.description}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2>Latest alerts</h2>
            <ul className="plain-list">
              {incident.alerts.map((alert) => (
                <li key={alert._id}>
                  <Badge value={alert.severity} /> {alert.message}
                  <span className="muted small"> · {formatDate(alert.receivedAt)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}

function StatusAction({ incident, onChanged }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const action = NEXT_ACTION[incident.status];
  if (!action) return null;

  async function onClick() {
    setSaving(true);
    setError(null);
    try {
      await api.updateStatus(incident._id, action.status);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
      onChanged(); // also after a 409: someone else may have changed it, so show the real status
    }
  }

  return (
    <div className="actions">
      <button type="button" onClick={onClick} disabled={saving}>
        {saving ? 'Saving…' : action.label}
      </button>
      {error && <ErrorMessage error={error} />}
    </div>
  );
}

function NoteForm({ incidentId, onAdded }) {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function onSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.addNote(incidentId, text);
      setText('');
      onAdded();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="note-form" onSubmit={onSubmit}>
      <label className="field">
        <span className="field-label">Add a note</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={NOTE_MAX} rows={3} required />
        <span className="field-hint">
          {text.length}/{NOTE_MAX}
        </span>
      </label>
      <button type="submit" disabled={saving || text.trim() === ''}>
        {saving ? 'Saving…' : 'Add note'}
      </button>
      {error && <ErrorMessage error={error} />}
    </form>
  );
}
