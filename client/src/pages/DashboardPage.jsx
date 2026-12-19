import { Link } from 'react-router';
import { api } from '../api.js';
import { useApi } from '../useApi.js';
import { formatMinutes } from '../format.js';
import IncidentList from '../components/IncidentList.jsx';
import { Empty, ErrorMessage, Loading } from '../components/States.jsx';

const SEVERITY_ORDER = ['critical', 'high', 'medium', 'low'];

export default function DashboardPage() {
  const stats = useApi((signal) => api.getStats(signal), 'stats');
  const recent = useApi((signal) => api.listIncidents({ limit: 5 }, signal), 'recent');

  return (
    <>
      <h1>Dashboard</h1>

      <section aria-labelledby="stats-heading">
        <h2 id="stats-heading" className="visually-hidden">
          Statistics
        </h2>
        {stats.loading && !stats.data && <Loading />}
        {stats.error && <ErrorMessage error={stats.error} onRetry={stats.reload} />}
        {stats.data && (
          <>
            <div className="stat-grid">
              <div className="stat">
                <span className="stat-value">{stats.data.unresolvedTotal}</span>
                <span className="stat-label">Unresolved incidents</span>
              </div>
              <div className="stat">
                <span className="stat-value">{formatMinutes(stats.data.avgMinutesToAcknowledge)}</span>
                <span className="stat-label">Average time to acknowledge</span>
              </div>
              <div className="stat">
                <span className="stat-value">{formatMinutes(stats.data.avgMinutesToResolve)}</span>
                <span className="stat-label">Average time to resolve</span>
              </div>
            </div>
            <div className="stat-grid stat-grid-severity">
              {SEVERITY_ORDER.map((severity) => (
                <div key={severity} className={`stat stat-${severity}`}>
                  <span className="stat-value">{stats.data.unresolvedBySeverity[severity]}</span>
                  <span className="stat-label">Unresolved {severity}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <section>
        <div className="section-header">
          <h2>Latest incidents</h2>
          <Link to="/incidents">View all</Link>
        </div>
        {recent.loading && !recent.data && <Loading />}
        {recent.error && <ErrorMessage error={recent.error} onRetry={recent.reload} />}
        {recent.data?.items.length === 0 && (
          <Empty>
            No incidents yet. <Link to="/alerts/new">Send a test alert</Link> to create one.
          </Empty>
        )}
        {recent.data?.items.length > 0 && <IncidentList incidents={recent.data.items} />}
      </section>
    </>
  );
}
