export function formatDate(value) {
  return value ? new Date(value).toLocaleString() : '—';
}

export function formatMinutes(minutes) {
  if (minutes == null) return '—';
  return minutes < 60 ? `${minutes} min` : `${(minutes / 60).toFixed(1)} h`;
}

// Turns backend validation details into { fieldName: message } for showing next to inputs.
export function fieldErrors(error) {
  const errors = {};
  for (const detail of error?.details ?? []) {
    if (detail.location === 'body' && detail.path && !errors[detail.path]) errors[detail.path] = detail.message;
  }
  return errors;
}
