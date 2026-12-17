// All calls to the Express API. Views never use fetch directly.
const TOKEN_KEY = 'unimarket_token';

export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
export const setToken = (t) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } };

export class ApiError extends Error {
  constructor(status, message, errors) { super(message); this.status = status; this.errors = errors || {}; }
}

async function call(method, url, body) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = 'Bearer ' + token;
  let res;
  try {
    res = await fetch('/api' + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || 'Something went wrong.', data.errors);
  return data;
}

const qs = (o) => {
  const p = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => { if (v !== '' && v != null) p.set(k, v); });
  const s = p.toString();
  return s ? '?' + s : '';
};

export const api = {
  register: (d) => call('POST', '/auth/register', d),
  login: (d) => call('POST', '/auth/login', d),
  logout: () => call('POST', '/auth/logout'),
  me: () => call('GET', '/auth/me'),
  requestDeletion: (password) => call('POST', '/account/deletion-request', { password }),
  categories: () => call('GET', '/categories'),
  search: (criteria) => call('GET', '/listings' + qs(criteria)),
  listing: (id) => call('GET', `/listings/${id}`),
  myListings: () => call('GET', '/listings/mine'),
  createListing: (d) => call('POST', '/listings', d),
  updateListing: (id, d) => call('PUT', `/listings/${id}`, d),
  removeListing: (id) => call('DELETE', `/listings/${id}`),
  changeStatus: (id, status) => call('PATCH', `/listings/${id}/status`, { status }),
  sendInquiry: (id, message) => call('POST', `/listings/${id}/inquiries`, { message }),
  received: () => call('GET', '/inquiries/received'),
  reportListing: (id, reason) => call('POST', `/listings/${id}/reports`, { reason }),
  reports: () => call('GET', '/admin/reports'),
  hideListing: (reportId) => call('POST', `/admin/reports/${reportId}/hide`),
  dismissReport: (reportId) => call('POST', `/admin/reports/${reportId}/dismiss`),
};
