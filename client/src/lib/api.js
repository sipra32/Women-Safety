const TOKEN_KEY = 'safeher_auth_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`/api${path}`, {
    ...options,
    headers,
  });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => request('/health'),
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/auth/me'),

  getProfile: () => request('/profile'),
  updateProfile: (payload) => request('/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  getContacts: () => request('/contacts'),
  addContact: (payload) => request('/contacts', { method: 'POST', body: JSON.stringify(payload) }),
  deleteContact: (id) => request(`/contacts/${id}`, { method: 'DELETE' }),

  getAlerts: (status) => request(`/alerts${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  triggerSos: (payload) => request('/alerts', { method: 'POST', body: JSON.stringify(payload) }),
  pushAlertLocation: (id, payload) =>
    request(`/alerts/${id}/location`, { method: 'POST', body: JSON.stringify(payload) }),
  acceptAlert: (id) => request(`/alerts/${id}/accept`, { method: 'POST' }),
  declineAlert: (id, reason) =>
    request(`/alerts/${id}/decline`, { method: 'POST', body: JSON.stringify({ reason }) }),
  updateAlertStatus: (id, payload) =>
    request(`/alerts/${id}/status`, { method: 'PATCH', body: JSON.stringify(payload) }),
  trackByToken: (shareToken) => request(`/alerts/track/${encodeURIComponent(shareToken)}`),

  getVolunteerMe: () => request('/volunteers/me'),
  updateVolunteerMe: (payload) =>
    request('/volunteers/me', { method: 'PATCH', body: JSON.stringify(payload) }),
  getNearbyResponders: (lat, lng) =>
    request(`/volunteers/nearby?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`),

  searchLocations: (q) => request(`/location/search?q=${encodeURIComponent(q)}`),
  reverseGeocode: (lat, lng) =>
    request(`/location/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`),
  updateCurrentLocation: (payload) =>
    request('/location/current', { method: 'PATCH', body: JSON.stringify(payload) }),

  getResources: (lat, lng, all = false, city = '', state = '') =>
    request(
      `/resources?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}${all ? '&all=true' : ''}${
        city ? `&city=${encodeURIComponent(city)}` : ''
      }${state ? `&state=${encodeURIComponent(state)}` : ''}`
    ),
  createResource: (payload) => request('/resources', { method: 'POST', body: JSON.stringify(payload) }),
  updateResource: (id, payload) =>
    request(`/resources/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteResource: (id) => request(`/resources/${id}`, { method: 'DELETE' }),

  getAdminKpis: () => request('/admin/kpis'),
  getAdminUsers: () => request('/admin/users'),
  updateUserStatus: (id, status) =>
    request(`/admin/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  getAdminVolunteers: () => request('/admin/volunteers'),
  verifyVolunteer: (id, verificationStatus) =>
    request(`/admin/volunteers/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verificationStatus }),
    }),
  exportReportJson: () => request('/admin/reports/export?format=json'),
};

export function subscribeEvents({ token, shareToken, onEvent }) {
  const query = token
    ? `token=${encodeURIComponent(token)}`
    : `shareToken=${encodeURIComponent(shareToken)}`;
  const source = new EventSource(`/api/events/stream?${query}`);

  const eventNames = ['connected', 'alert:created', 'alert:updated', 'alert:location', 'volunteer:verified', 'resource:updated'];
  for (const name of eventNames) {
    source.addEventListener(name, (e) => {
      try {
        onEvent(name, JSON.parse(e.data));
      } catch {
        // ignore malformed ping
      }
    });
  }

  return () => source.close();
}
