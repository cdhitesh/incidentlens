import { NavLink, Route, Routes } from 'react-router';
import DashboardPage from './pages/DashboardPage.jsx';
import IncidentsPage from './pages/IncidentsPage.jsx';
import IncidentDetailPage from './pages/IncidentDetailPage.jsx';
import SendAlertPage from './pages/SendAlertPage.jsx';
import DeploymentsPage from './pages/DeploymentsPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

const NAV = [
  { to: '/', label: 'Dashboard' },
  { to: '/incidents', label: 'Incidents' },
  { to: '/deployments', label: 'Deployments' },
  { to: '/alerts/new', label: 'Send test alert' },
];

export default function App() {
  return (
    <>
      <header className="site-header">
        <NavLink to="/" className="brand">
          IncidentLens
        </NavLink>
        <nav aria-label="Main">
          {NAV.map(({ to, label }) => (
            <NavLink key={to} to={to} end={to === '/'}>
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="page">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/incidents" element={<IncidentsPage />} />
          <Route path="/incidents/:id" element={<IncidentDetailPage />} />
          <Route path="/alerts/new" element={<SendAlertPage />} />
          <Route path="/deployments" element={<DeploymentsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </>
  );
}
