import { Link } from 'react-router-dom';

export const money = (n) => '$' + Number(n).toFixed(2).replace(/\.00$/, '');
export const when = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export function StatusBadge({ status }) {
  return <span className={'badge badge-' + status.toLowerCase()}>{status}</span>;
}

export function Message({ kind = 'error', children }) {
  if (!children) return null;
  return <div className={'msg msg-' + kind} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>;
}

export function Field({ label, error, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error && <small className="field-error">{error}</small>}
    </label>
  );
}

export function ListingCard({ l }) {
  return (
    <Link to={`/listings/${l.listingId}`} className="card">
      {l.imageRef ? <img src={l.imageRef} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <div className="card-noimg">No photo</div>}
      <div className="card-body">
        <div className="card-top"><strong>{money(l.price)}</strong><StatusBadge status={l.status} /></div>
        <h3>{l.title}</h3>
        <p className="muted">{l.categoryName} · {l.condition}</p>
      </div>
    </Link>
  );
}
