const API_BASE = '/api';

export function getAuthToken() {
  return sessionStorage.getItem('gate_cs_token') || localStorage.getItem('gate_cs_token') || '';
}

export function setAuthToken(token, persist = true) {
  if (!token) {
    sessionStorage.removeItem('gate_cs_token');
    localStorage.removeItem('gate_cs_token');
    return;
  }
  if (persist) {
    localStorage.setItem('gate_cs_token', token);
  } else {
    sessionStorage.setItem('gate_cs_token', token);
  }
}

export async function apiFetch(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && !path.startsWith('/auth/')) {
    setAuthToken(null);
    window.dispatchEvent(new CustomEvent('gate-auth-expired'));
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
