import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api, ApiError } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { Field, Message } from '../components/Common.jsx';

/** UC-01 Register */
export function RegisterPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', universityId: '', programme: '' });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  if (user) return <Navigate to="/" replace />;

  const submitRegistration = async (e) => {
    e.preventDefault();
    setError(''); setFieldErrors({});
    try {
      await api.register(form);
      await login(form.email, form.password);
      navigate('/');
    } catch (err) {
      if (err instanceof ApiError) { setError(err.message); setFieldErrors(err.errors); } else throw err;
    }
  };

  return (
    <form className="panel narrow" onSubmit={submitRegistration} noValidate>
      <h1>Create your account</h1>
      <Message>{error}</Message>
      <Field label="Full name" error={fieldErrors.name}><input value={form.name} onChange={set('name')} autoComplete="name" /></Field>
      <Field label="University email" error={fieldErrors.email}><input type="email" value={form.email} onChange={set('email')} autoComplete="email" /></Field>
      <Field label="Password (8+ characters, a letter and a number)" error={fieldErrors.password}><input type="password" value={form.password} onChange={set('password')} autoComplete="new-password" /></Field>
      <div className="row">
        <Field label="University ID (optional)"><input value={form.universityId} onChange={set('universityId')} /></Field>
        <Field label="Programme (optional)"><input value={form.programme} onChange={set('programme')} /></Field>
      </div>
      <button className="btn primary" type="submit">Register</button>
      <p className="muted">Already registered? <Link to="/login">Log in</Link></p>
    </form>
  );
}

/** UC-02 Log in */
export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  if (user) return <Navigate to="/" replace />;

  const submitLogin = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await login(form.email, form.password);
      navigate('/');
    } catch (err) {
      if (err instanceof ApiError) setError(err.message); else throw err;
    }
  };

  return (
    <form className="panel narrow" onSubmit={submitLogin}>
      <h1>Log in</h1>
      <Message>{error}</Message>
      <Field label="Email"><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" /></Field>
      <Field label="Password"><input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="current-password" /></Field>
      <button className="btn primary" type="submit">Log in</button>
      <p className="muted">New here? <Link to="/register">Create an account</Link></p>
    </form>
  );
}

/** UC-03 Request account deletion */
export function AccountPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  const submitDeletionRequest = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.requestDeletion(password);
      await logout();
      navigate('/login');
    } catch (err) {
      if (err instanceof ApiError) setError(err.errors.password || err.message); else throw err;
    }
  };

  return (
    <div className="panel narrow">
      <h1>My account</h1>
      <p><strong>{user.name}</strong><br /><span className="muted">{user.email}</span></p>
      {user.role === 'student' && (
        <>
          <h2>Delete my account</h2>
          <p className="muted">We hide all your listings and log you out. An administrator then deletes your personal data.</p>
          {!confirming ? (
            <button className="btn danger" onClick={() => setConfirming(true)}>Request deletion</button>
          ) : (
            <form onSubmit={submitDeletionRequest}>
              <Message>{error}</Message>
              <Field label="Confirm with your password"><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></Field>
              <div className="row">
                <button className="btn danger" type="submit">Yes, delete my account</button>
                <button className="btn" type="button" onClick={() => setConfirming(false)}>Cancel</button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
