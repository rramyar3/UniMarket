import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api.js';
import { Message, when } from '../components/Common.jsx';

/** UC-13 Send inquiry (shown on the listing details page). */
export function InquiryForm({ listing }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const submitInquiry = async (e) => {
    e.preventDefault();
    setError(''); setSent(false);
    try {
      await api.sendInquiry(listing.listingId, message);
      setMessage(''); setSent(true);
    } catch (err) {
      if (err instanceof ApiError) setError(err.errors.message || err.message); else throw err;
    }
  };

  if (listing.status !== 'Available') return <p className="muted">This item is {listing.status.toLowerCase()}, so new inquiries are closed.</p>;
  return (
    <form onSubmit={submitInquiry} className="inline-form">
      <h2>Ask {listing.sellerName} about this item</h2>
      <Message>{error}</Message>
      <Message kind="ok">{sent ? 'Message sent. The seller will see it in their inbox.' : ''}</Message>
      <textarea rows="3" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Is it still available? Where can we meet?" aria-label="Your message" />
      <button className="btn primary" type="submit">Send message</button>
    </form>
  );
}

/** UC-14 View received inquiries. */
export function InboxPage() {
  const [inquiries, setInquiries] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.received().then((r) => setInquiries(r.inquiries)).catch((e) => setError(e.message)); }, []);

  return (
    <div>
      <h1>Inquiries I received</h1>
      <Message>{error}</Message>
      {inquiries && inquiries.length === 0 && <div className="empty"><p>No inquiries yet. When a buyer writes to you about a listing, it shows up here.</p></div>}
      <ul className="rows">
        {(inquiries || []).map((i) => (
          <li key={i.inquiryId} className="rowitem col">
            <div><strong>{i.senderName}</strong> <span className="muted">asked about</span> <Link to={`/listings/${i.listingId}`}>{i.listingTitle}</Link> <span className="muted">· {when(i.createdAt)}</span></div>
            <p className="pre">{i.message}</p>
            <div className="muted">Reply to {i.senderEmail}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
