// Coloured label for a severity (low...critical) or a status (open, investigating, resolved).
export default function Badge({ value }) {
  return <span className={`badge badge-${value}`}>{value}</span>;
}
