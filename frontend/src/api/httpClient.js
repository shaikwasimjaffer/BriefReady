const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

export function buildApiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export function readCookie(name) {
  if (typeof document === 'undefined' || !document.cookie) {
    return null;
  }
  const cookies = document.cookie.split(';');
  for (const part of cookies) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${name}=`)) {
      return decodeURIComponent(trimmed.slice(name.length + 1));
    }
  }
  return null;
}

export async function ensureCsrfToken() {
  let token = readCookie('XSRF-TOKEN');
  if (token) {
    return token;
  }
  try {
    const res = await fetch(buildApiUrl('/api/auth/csrf'), {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.token) {
        return data.token;
      }
    }
  } catch {
    // Ignore preflight network failure; actual request will surface user-friendly message
  }
  return readCookie('XSRF-TOKEN');
}

export async function apiRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const skipCsrf = Boolean(options.skipCsrf);

  const headers = {
    Accept: 'application/json',
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  if (isMutating && !skipCsrf) {
    const xsrf = await ensureCsrfToken();
    if (xsrf) {
      headers['X-XSRF-TOKEN'] = xsrf;
    }
  }

  let response;
  try {
    response = await fetch(buildApiUrl(path), {
      ...options,
      method,
      credentials: options.credentials || 'include',
      headers,
      body: options.body !== undefined && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body,
    });
  } catch {
    throw new Error(
      'Unable to reach the BriefReady backend server. Check that the API is running and accessible.'
    );
  }

  if (options.rawResponse) {
    if (!response.ok) {
      const errPayload = await response.json().catch(() => null);
      throw new Error(extractApiErrorMessage(errPayload, response.status));
    }
    return response;
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(extractApiErrorMessage(payload, response.status));
  }
  return payload;
}

function extractApiErrorMessage(payload, status) {
  const fieldMsg =
    payload?.fieldErrors && payload.fieldErrors.length > 0
      ? payload.fieldErrors.map((f) => `${f.field}: ${f.message}`).join(' ')
      : '';
  return (
    [payload?.message, fieldMsg].filter(Boolean).join(' ') ||
    `Request failed with HTTP ${status}.`
  );
}
