import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api.js';
import { fieldErrors } from '../format.js';
import Field from '../components/Field.jsx';
import { ErrorMessage } from '../components/States.jsx';

const EMPTY = { service: '', type: '', severity: 'high', message: '' };

export default function SendAlertPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const errors = fieldErrors(error);

  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });

  async function onSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { incident, isNewIncident } = await api.sendAlert(form);
      const notice = isNewIncident
        ? 'New incident created from your alert.'
        : `Alert grouped into this existing incident (now ${incident.alertCount} alerts).`;
      navigate(`/incidents/${incident._id}`, { state: { notice } });
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  }

  return (
    <>
      <h1>Send a test alert</h1>
      <p className="muted">Alerts with the same service and type are grouped into one open incident.</p>

      <form className="form" onSubmit={onSubmit} noValidate>
        <Field label="Service" error={errors.service} hint="For example payments-api">
          <input value={form.service} onChange={set('service')} maxLength={100} required />
        </Field>
        <Field label="Type" error={errors.type} hint="For example high-latency">
          <input value={form.type} onChange={set('type')} maxLength={100} required />
        </Field>
        <Field label="Severity" error={errors.severity}>
          <select value={form.severity} onChange={set('severity')}>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </Field>
        <Field label="Message" error={errors.message}>
          <textarea value={form.message} onChange={set('message')} maxLength={1000} rows={3} required />
        </Field>
        <button type="submit" disabled={saving}>
          {saving ? 'Sending…' : 'Send alert'}
        </button>
        {error && <ErrorMessage error={error} />}
      </form>
    </>
  );
}
