import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import { AccountPage, LoginPage, RegisterPage } from './views/AccountView.jsx';
import { ListingDetailsPage, ListingFormPage, MyListingsPage, SearchPage } from './views/ListingView.jsx';
import { InboxPage } from './views/InquiryView.jsx';
import { ReportsPage } from './views/ModerationView.jsx';

/** Pages other than login and register need a logged-in user (assumption: university audience only). */
function Protected({ children, adminOnly = false }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <p className="muted">Loading…</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (adminOnly && user.role !== 'administrator') return <div className="empty"><p>That page is for administrators.</p></div>;
  return children;
}

export default function App() {
  const { user, logout } = useAuth();
  return (
    <>
      <header className="topbar">
        <NavLink to="/" className="brand">UniMarket</NavLink>
        <nav>
          {user && user.role === 'student' && (
            <>
              <NavLink to="/" end>Browse</NavLink>
              <NavLink to="/my-listings">My listings</NavLink>
              <NavLink to="/inbox">Inbox</NavLink>
              <NavLink to="/listings/new" className="btn small primary">Sell something</NavLink>
            </>
          )}
          {user && user.role === 'administrator' && (
            <>
              <NavLink to="/" end>Browse</NavLink>
              <NavLink to="/admin/reports">Reports</NavLink>
            </>
          )}
          {user ? (
            <>
              <NavLink to="/account">{user.name}</NavLink>
              <button className="linkbtn" onClick={logout}>Log out</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <NavLink to="/register" className="btn small primary">Register</NavLink>
            </>
          )}
        </nav>
      </header>
      <main className="container">
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<Protected><SearchPage /></Protected>} />
          <Route path="/listings/new" element={<Protected><ListingFormPage mode="create" /></Protected>} />
          <Route path="/listings/:id" element={<Protected><ListingDetailsPage /></Protected>} />
          <Route path="/listings/:id/edit" element={<Protected><ListingFormPage mode="edit" /></Protected>} />
          <Route path="/my-listings" element={<Protected><MyListingsPage /></Protected>} />
          <Route path="/inbox" element={<Protected><InboxPage /></Protected>} />
          <Route path="/account" element={<Protected><AccountPage /></Protected>} />
          <Route path="/admin/reports" element={<Protected adminOnly><ReportsPage /></Protected>} />
          <Route path="*" element={<div className="empty"><p>Page not found.</p></div>} />
        </Routes>
      </main>
    </>
  );
}
