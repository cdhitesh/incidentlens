import { useSearchParams } from 'react-router';
import { api } from '../api.js';
import { useApi } from '../useApi.js';
import IncidentList from '../components/IncidentList.jsx';
import Pagination from '../components/Pagination.jsx';
import { Empty, ErrorMessage, Loading } from '../components/States.jsx';

const PAGE_SIZE = 10;

export default function IncidentsPage() {
  // Filters live in the URL, so a filtered list can be bookmarked or shared.
  const [params, setParams] = useSearchParams();
  const filters = {
    status: params.get('status') ?? '',
    severity: params.get('severity') ?? '',
    service: params.get('service') ?? '',
    page: Number(params.get('page') ?? 1),
  };
  const { data, error, loading, reload } = useApi(
    (signal) => api.listIncidents({ ...filters, limit: PAGE_SIZE }, signal),
    params.toString(),
  );

  // Any filter change goes back to page 1.
  function update(changes) {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  }

  function onSearch(event) {
    event.preventDefault();
    update({ service: new FormData(event.currentTarget).get('service').trim() });
  }

  return (
    <>
      <h1>Incidents</h1>

      <form className="filters" onSubmit={onSearch} role="search">
        <label className="field">
          <span className="field-label">Status</span>
          <select value={filters.status} onChange={(e) => update({ status: e.target.value })}>
            <option value="">All</option>
            <option value="open">Open</option>
            <option value="investigating">Investigating</option>
            <option value="resolved">Resolved</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">Severity</span>
          <select value={filters.severity} onChange={(e) => update({ severity: e.target.value })}>
            <option value="">All</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </label>
        <label className="field field-grow">
          <span className="field-label">Service</span>
          {/* key resets the input when the URL changes (for example Back in the browser). */}
          <input key={filters.service} name="service" defaultValue={filters.service} placeholder="e.g. payments" maxLength={100} />
        </label>
        <button type="submit">Search</button>
      </form>

      {loading && !data && <Loading />}
      {error && <ErrorMessage error={error} onRetry={reload} />}
      {data && !error && (
        <>
          <p className="muted small" aria-live="polite">
            {loading ? 'Updating…' : `${data.total} incident${data.total === 1 ? '' : 's'}`}
          </p>
          {data.items.length === 0 ? (
            <Empty>No incidents match these filters.</Empty>
          ) : (
            <IncidentList incidents={data.items} />
          )}
          <Pagination page={data.page} totalPages={data.totalPages} onChange={(page) => update({ page: String(page) })} />
        </>
      )}
    </>
  );
}
