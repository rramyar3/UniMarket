import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api.js';
import { Message, when } from '../components/Common.jsx';

/** UC-15 Report listing (shown on the listing details page). */
export function ReportForm({ listingId }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submitReport = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.reportListing(listingId, reason);
      setDone(true); setOpen(false); setReason('');
    } catch (err) {
      if (err instanceof ApiError) setError(err.errors.reason || err.message); else throw err;
    }
  };

  if (done) return <Message kind="ok">Thanks, an administrator will take a look.</Message>;
  if (!open) return <button className="linkbtn" onClick={() => setOpen(true)}>Report this listing</button>;
  return (
    <form onSubmit={submitReport} className="inline-form">
      <h2>Report this listing</h2>
      <Message>{error}</Message>
      <textarea rows="2" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What is wrong with it?" aria-label="Reason" />
      <div className="row"><button className="btn danger" type="submit">Send report</button><button className="btn" type="button" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>
  );
}

/** UC-16 Review reports and UC-17 Hide listing (administrators only). */
export function ReportsPage() {
  const [reports, setReports] = useState(null);
  const [error, setError] = useState('');
  const load = () => api.reports().then((r) => setReports(r.reports)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const act = async (fn, id) => {
    setError('');
    try { await fn(id); await load(); } catch (err) { if (err instanceof ApiError) setError(err.message); else throw err; }
  };

  return (
    <div>
      <h1>Reported listings</h1>
      <Message>{error}</Message>
      {reports && reports.length === 0 && <div className="empty"><p>No open reports. Nice and quiet.</p></div>}
      <ul className="rows">
        {(reports || []).map((r) => (
          <li key={r.reportId} className="rowitem col">
            <div><Link to={`/listings/${r.listingId}`}><strong>{r.listingTitle}</strong></Link> <span className="muted">({r.listingStatus}) · reported by {r.reporterName} on {when(r.createdAt)}</span></div>
            <p className="pre">“{r.reason}”</p>
            <div className="row">
              <button className="btn small danger" onClick={() => act(api.hideListing, r.reportId)}>Hide listing</button>
              <button className="btn small" onClick={() => act(api.dismissReport, r.reportId)}>Dismiss report</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
