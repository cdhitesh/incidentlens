import { useState } from 'react';
import { api } from '../api.js';
import { formatDate } from '../format.js';
import { ErrorMessage } from './States.jsx';

const FALLBACK_TEXT = {
  AI_NOT_CONFIGURED: 'AI is not set up on the server, so this is a rule-based suggestion.',
  AI_TIMEOUT: 'The AI did not answer within 30 seconds, so this is a rule-based suggestion.',
  AI_REQUEST_FAILED: 'The AI service returned an error, so this is a rule-based suggestion.',
  AI_INVALID_RESPONSE: 'The AI service sent an unexpected response, so this is a rule-based suggestion.',
  AI_INVALID_JSON: 'The AI answer was not in the required format, so it was rejected.',
  AI_EMPTY_EVIDENCE: 'The AI answer cited no evidence, so it was rejected.',
  AI_UNKNOWN_EVIDENCE: 'The AI answer cited IDs that are not in this incident, so it was rejected.',
};

// Turns an evidence ID back into the alert, deployment or note it points to.
function describeEvidence(id, incident) {
  const alert = incident.alerts.find((a) => a._id === id);
  if (alert) return `Alert: ${alert.message} (${formatDate(alert.receivedAt)})`;
  const deployment = incident.relatedDeployments.find((d) => d._id === id);
  if (deployment) return `Deployment: ${deployment.version} by ${deployment.author} (${formatDate(deployment.deployedAt)})`;
  const note = incident.timeline.find((entry) => entry._id === id && entry.type === 'note');
  if (note) return `Note: ${note.message}`;
  return `Item ${id} (no longer in the latest data)`;
}

export default function AnalysisPanel({ incident, onChanged }) {
  const [busy, setBusy] = useState(null); // 'analyze' | 'accepted' | 'rejected' | null
  const [error, setError] = useState(null);
  const analysis = incident.analysis;

  async function run(action, call) {
    setBusy(action);
    setError(null);
    try {
      await call();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
      onChanged();
    }
  }

  return (
    <section className="analysis" aria-labelledby="analysis-heading">
      <div className="section-header">
        <h2 id="analysis-heading">Root-cause suggestion</h2>
        {/* An accepted analysis is final (the backend returns 409), so no button then. */}
        {analysis?.decision !== 'accepted' && (
          <button
            type="button"
            className={analysis ? 'button-secondary' : undefined}
            disabled={busy !== null}
            onClick={() => run('analyze', () => api.analyze(incident._id))}
          >
            {busy === 'analyze' ? 'Analysing… (up to 30 s)' : analysis ? 'Analyse again' : 'Suggest root cause'}
          </button>
        )}
      </div>

      {!analysis && <p className="muted">No suggestion yet. Each claim must point to a real alert, deployment or note.</p>}

      {analysis && (
        <div className="analysis-card">
          <p className="badges">
            <span className={`badge badge-source-${analysis.source}`}>{analysis.source === 'ai' ? 'AI' : 'Rule-based'}</span>
            <span className="badge badge-low">Confidence: {analysis.confidence}</span>
            {analysis.decision !== 'pending' && <span className={`badge badge-decision-${analysis.decision}`}>{analysis.decision}</span>}
          </p>
          {analysis.fallbackReason && <p className="muted small">{FALLBACK_TEXT[analysis.fallbackReason] ?? analysis.fallbackReason}</p>}

          <p className="analysis-cause">{analysis.likelyCause}</p>

          <h3>Evidence</h3>
          {analysis.evidenceIds.length === 0 ? (
            <p className="muted small">None.</p>
          ) : (
            <ul className="small">
              {analysis.evidenceIds.map((id) => (
                <li key={id}>{describeEvidence(id, incident)}</li>
              ))}
            </ul>
          )}

          <h3>Suggested steps</h3>
          <ol className="small">
            {analysis.suggestedSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>

          {analysis.decision === 'pending' && (
            <div className="button-row">
              <button type="button" disabled={busy !== null} onClick={() => run('accepted', () => api.decideAnalysis(incident._id, 'accepted'))}>
                {busy === 'accepted' ? 'Saving…' : 'Accept'}
              </button>
              <button
                type="button"
                className="button-secondary"
                disabled={busy !== null}
                onClick={() => run('rejected', () => api.decideAnalysis(incident._id, 'rejected'))}
              >
                {busy === 'rejected' ? 'Saving…' : 'Reject'}
              </button>
            </div>
          )}
        </div>
      )}

      {error && <ErrorMessage error={error} />}
    </section>
  );
}
