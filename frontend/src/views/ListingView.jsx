import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { Field, ListingCard, Message, StatusBadge, money, when } from '../components/Common.jsx';
import { InquiryForm } from './InquiryView.jsx';
import { ReportForm } from './ModerationView.jsx';

const CONDITIONS = ['New', 'Like new', 'Good', 'Fair', 'Poor'];
const useCategories = () => {
  const [categories, setCategories] = useState([]);
  useEffect(() => { api.categories().then((r) => setCategories(r.categories)).catch(() => {}); }, []);
  return categories;
};

/** UC-09 Search listings (+ UC-10 filters). Handler names follow SD-2. */
export function SearchPage() {
  const categories = useCategories();
  const [criteria, setCriteria] = useState({ q: '', categoryId: '', minPrice: '', maxPrice: '' });
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');
  const set = (k) => (e) => setCriteria({ ...criteria, [k]: e.target.value });

  const submitSearch = async (e) => {
    e?.preventDefault();
    setError('');
    try {
      const r = await api.search(criteria);
      setResults(r.listings);                       // showResults / showNoResults
    } catch (err) {
      if (err instanceof ApiError) { setError(err.errors.minPrice || err.message); setResults(null); } else throw err; // showError
    }
  };
  useEffect(() => { submitSearch(); /* first load: newest listings */ // eslint-disable-next-line
  }, []);

  const clearFilters = () => {
    const empty = { q: '', categoryId: '', minPrice: '', maxPrice: '' };
    setCriteria(empty);
    api.search(empty).then((r) => { setError(''); setResults(r.listings); });
  };

  return (
    <div>
      <form className="filters" onSubmit={submitSearch}>
        <input className="grow" placeholder="Search textbooks, calculators, lamps…" value={criteria.q} onChange={set('q')} aria-label="Search" />
        <select value={criteria.categoryId} onChange={set('categoryId')} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.categoryId} value={c.categoryId}>{c.name}</option>)}
        </select>
        <input className="price" type="number" min="0" placeholder="Min $" value={criteria.minPrice} onChange={set('minPrice')} aria-label="Minimum price" />
        <input className="price" type="number" min="0" placeholder="Max $" value={criteria.maxPrice} onChange={set('maxPrice')} aria-label="Maximum price" />
        <button className="btn primary" type="submit">Search</button>
      </form>
      <Message>{error}</Message>
      {results && results.length === 0 && (
        <div className="empty"><p>No listings match your search.</p><button className="btn" onClick={clearFilters}>Clear filters</button></div>
      )}
      {results && results.length > 0 && <div className="grid">{results.map((l) => <ListingCard key={l.listingId} l={l} />)}</div>}
    </div>
  );
}

/** UC-11 View listing details, with inquiry (UC-13) and report (UC-15) forms. */
export function ListingDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [listing, setListing] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setListing(null); setError('');
    api.listing(id).then((r) => setListing(r.listing)).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <div className="empty"><p>{error}</p><Link className="btn" to="/">Back to search</Link></div>;
  if (!listing) return <p className="muted">Loading…</p>;
  const mine = listing.sellerId === user.userId;

  return (
    <div className="details">
      {listing.imageRef && <img className="hero" src={listing.imageRef} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
      <div>
        <div className="card-top"><h1>{listing.title}</h1><StatusBadge status={listing.status} /></div>
        <p className="price-big">{money(listing.price)}</p>
        <p className="muted">{listing.categoryName} · {listing.condition} · listed {when(listing.createdAt)} by {listing.sellerName}</p>
        <p className="pre">{listing.description}</p>
        {mine ? (
          <div className="row"><Link className="btn" to={`/listings/${listing.listingId}/edit`}>Edit</Link><Link className="btn" to="/my-listings">Manage in My listings</Link></div>
        ) : (
          <>
            <InquiryForm listing={listing} />
            <ReportForm listingId={listing.listingId} />
          </>
        )}
      </div>
    </div>
  );
}

/** UC-04 Create listing / UC-05 Edit listing. Handler names follow SD-1. */
export function ListingFormPage({ mode }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const categories = useCategories();
  const blank = { title: '', description: '', price: '', condition: 'Good', categoryId: '', imageRef: '' };
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => { // openCreateForm() for new listings; load the listing when editing
    if (mode !== 'edit') return;
    api.listing(id).then(({ listing: l }) => setForm({
      title: l.title, description: l.description, price: String(l.price), condition: l.condition,
      categoryId: String(l.categoryId), imageRef: l.imageRef || '',
    })).catch((e) => setError(e.message));
  }, [mode, id]);

  const submitListing = async (e) => {
    e.preventDefault();
    setError(''); setFieldErrors({});
    try {
      const result = mode === 'edit' ? (await api.updateListing(id, form)).listing : await api.createListing(form);
      navigate(`/listings/${result.listingId}`);   // showResult
    } catch (err) {
      if (err instanceof ApiError) { setError(err.message); setFieldErrors(err.errors); } else throw err; // showError
    }
  };

  return (
    <form className="panel narrow" onSubmit={submitListing} noValidate>
      <h1>{mode === 'edit' ? 'Edit listing' : 'Create a listing'}</h1>
      <Message>{error}</Message>
      <Field label="Title" error={fieldErrors.title}><input value={form.title} onChange={set('title')} maxLength={100} /></Field>
      <div className="row">
        <Field label="Category" error={fieldErrors.category}>
          <select value={form.categoryId} onChange={set('categoryId')}>
            <option value="">Choose…</option>
            {categories.map((c) => <option key={c.categoryId} value={c.categoryId}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Condition" error={fieldErrors.condition}>
          <select value={form.condition} onChange={set('condition')}>{CONDITIONS.map((c) => <option key={c}>{c}</option>)}</select>
        </Field>
        <Field label="Price ($)" error={fieldErrors.price}><input type="number" min="0" step="0.01" value={form.price} onChange={set('price')} /></Field>
      </div>
      <Field label="Description" error={fieldErrors.description}><textarea rows="5" value={form.description} onChange={set('description')} maxLength={2000} /></Field>
      <Field label="Image link (optional)" error={fieldErrors.imageRef}><input value={form.imageRef} onChange={set('imageRef')} placeholder="https://…" /></Field>
      <div className="row">
        <button className="btn primary" type="submit">{mode === 'edit' ? 'Save changes' : 'Publish listing'}</button>
        <Link className="btn" to={mode === 'edit' ? `/listings/${id}` : '/'}>Cancel</Link>
      </div>
    </form>
  );
}

/** UC-08 View my listings, with UC-07 status changes and UC-06 removal. Handler names follow SD-3. */
export function MyListingsPage() {
  const [listings, setListings] = useState(null);
  const [error, setError] = useState('');
  const load = () => api.myListings().then((r) => setListings(r.listings)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const changeStatus = async (id, status) => {
    setError('');
    try { await api.changeStatus(id, status); await load(); } // showStatus
    catch (err) { if (err instanceof ApiError) setError(err.message); else throw err; } // showError
  };
  const remove = async (id) => {
    if (!window.confirm('Remove this listing? Buyers will no longer see it.')) return;
    try { await api.removeListing(id); await load(); } catch (err) { if (err instanceof ApiError) setError(err.message); else throw err; }
  };

  if (!listings) return <p className="muted">Loading…</p>;
  return (
    <div>
      <div className="card-top"><h1>My listings</h1><Link className="btn primary" to="/listings/new">New listing</Link></div>
      <Message>{error}</Message>
      {listings.length === 0 && <div className="empty"><p>You haven't listed anything yet.</p><Link className="btn primary" to="/listings/new">Create your first listing</Link></div>}
      <ul className="rows">
        {listings.map((l) => (
          <li key={l.listingId} className="rowitem">
            <div className="grow">
              <Link to={`/listings/${l.listingId}`}><strong>{l.title}</strong></Link>
              <div className="muted">{money(l.price)} · {l.categoryName}</div>
            </div>
            <StatusBadge status={l.status} />
            <div className="actions">
              {l.status === 'Available' && <button className="btn small" onClick={() => changeStatus(l.listingId, 'Reserved')}>Reserve</button>}
              {l.status === 'Reserved' && <button className="btn small" onClick={() => changeStatus(l.listingId, 'Available')}>Release</button>}
              {(l.status === 'Available' || l.status === 'Reserved') && <button className="btn small" onClick={() => changeStatus(l.listingId, 'Sold')}>Mark sold</button>}
              {(l.status === 'Available' || l.status === 'Reserved') && <Link className="btn small" to={`/listings/${l.listingId}/edit`}>Edit</Link>}
              {(l.status === 'Available' || l.status === 'Reserved') && <button className="btn small danger" onClick={() => remove(l.listingId)}>Remove</button>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
