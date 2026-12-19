export function Loading({ label = 'Loading…' }) {
  return (
    <p className="state" role="status">
      {label}
    </p>
  );
}

export function ErrorMessage({ error, onRetry }) {
  return (
    <div className="state state-error" role="alert">
      <p>{error.message}</p>
      {error.requestId && <p className="muted small">Request ID: {error.requestId}</p>}
      {onRetry && (
        <button type="button" className="button-secondary" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Empty({ children }) {
  return <p className="state muted">{children}</p>;
}
