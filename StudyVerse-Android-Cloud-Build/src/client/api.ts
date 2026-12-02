const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

function resolveApiUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return API_BASE_URL ? `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}` : url;
}

// Memory-held Bearer tokens (never persisted in localStorage/sessionStorage per security policy)
let studentToken: string | null = null;
let adminToken: string | null = null;

export function setStudentToken(token: string | null): void {
  studentToken = token;
}

export function getStudentToken(): string | null {
  return studentToken;
}

export function setAdminToken(token: string | null): void {
  adminToken = token;
}

export function getAdminToken(): string | null {
  return adminToken;
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit & { authKind?: 'student' | 'admin' | 'none' } = {}
): Promise<T> {
  const { authKind = 'student', headers, ...rest } = options;
  const reqHeaders = new Headers(headers);
  if (!reqHeaders.has('Content-Type') && rest.body) {
    reqHeaders.set('Content-Type', 'application/json');
  }
  if (authKind === 'student' && studentToken) {
    reqHeaders.set('Authorization', `Bearer ${studentToken}`);
  } else if (authKind === 'admin' && adminToken) {
    reqHeaders.set('Authorization', `Bearer ${adminToken}`);
  }

  const res = await fetch(resolveApiUrl(url), {
    ...rest,
    headers: reqHeaders,
  });

  const text = await res.text();
  let json: unknown = {};
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = { error: text };
    }
  }

  if (!res.ok) {
    const errMsg =
      typeof json === 'object' && json !== null && 'error' in json
        ? String((json as { error: unknown }).error)
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }

  return json as T;
}
