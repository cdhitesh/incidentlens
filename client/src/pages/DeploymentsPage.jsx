import { useState } from 'react';
import { api } from '../api.js';
import { useApi } from '../useApi.js';
import { fieldErrors, formatDate } from '../format.js';
import Field from '../components/Field.jsx';
import Pagination from '../components/Pagination.jsx';
import { Empty, ErrorMessage, Loading } from '../components/States.jsx';

const EMPTY = { service: '', version: '', author: '', description: '', deployedAt: '' };
const PAGE_SIZE = 10;

export default function DeploymentsPage() {
  const [page, setPage] = useState(1);
  const list = useApi((signal) => api.listDeployments({ page, limit: PAGE_SIZE }, signal), page);

  return (
    <>
      <h1>Deployments</h1>
      <div className="detail-grid">
        <section>
          <h2>Add a deployment</h2>
          <DeploymentForm onCreated={() => (page === 1 ? list.reload() : setPage(1))} />
        </section>
        <section>
          <h2>Recent deployments</h2>
          {list.loading && !list.data && <Loading />}
          {list.error && <ErrorMessage error={list.error} onRetry={list.reload} />}
          {list.data?.items.length === 0 && <Empty>No deployments yet.</Empty>}
          {list.data?.items.length > 0 && (
            <>
              <ul className="plain-list">
                {list.data.items.map((deployment) => (
                  <li key={deployment._id}>
                    <strong>{deployment.service}</strong> {deployment.version} by {deployment.author}
                    <span className="muted small"> · {formatDate(deployment.deployedAt)}</span>
                    {deployment.description && <p className="small">{deployment.description}</p>}
                  </li>
                ))}
              </ul>
              <Pagination page={list.data.page} totalPages={list.data.totalPages} onChange={setPage} />
            </>
          )}
        </section>
      </div>
    </>
  );
}

function DeploymentForm({ onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const errors = fieldErrors(error);

  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });

  async function onSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const { description, deployedAt, ...required } = form;
    try {
      await api.createDeployment({
        ...required,
        ...(description.trim() && { description }),
        // The date input gives local time; the API expects ISO 8601 with a timezone.
        ...(deployedAt && { deployedAt: new Date(deployedAt).toISOString() }),
      });
      setForm(EMPTY);
      onCreated();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      <Field label="Service" error={errors.service}>
        <input value={form.service} onChange={set('service')} maxLength={100} required />
      </Field>
      <Field label="Version" error={errors.version}>
        <input value={form.version} onChange={set('version')} maxLength={100} required />
      </Field>
      <Field label="Author" error={errors.author}>
        <input value={form.author} onChange={set('author')} maxLength={100} required />
      </Field>
      <Field label="Description (optional)" error={errors.description}>
        <textarea value={form.description} onChange={set('description')} maxLength={1000} rows={2} />
      </Field>
      <Field label="Deployed at (optional)" error={errors.deployedAt} hint="Leave empty for now">
        <input type="datetime-local" value={form.deployedAt} onChange={set('deployedAt')} />
      </Field>
      <button type="submit" disabled={saving}>
        {saving ? 'Saving…' : 'Add deployment'}
      </button>
      {error && <ErrorMessage error={error} />}
    </form>
  );
}
