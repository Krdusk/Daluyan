const apiRoot = `${((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').replace(/\/+$/, '')}/api/v1`;
const SESSION_KEY = 'daluyan-session';

export interface AuthSession {
  token: string;
  user: { id: string; email: string; name: string; role: 'customer' | 'admin' };
}

function isAuthSession(value: unknown): value is AuthSession {
  if (!value || typeof value !== 'object' || !('token' in value) || !('user' in value)) return false;
  const session = value as { token?: unknown; user?: unknown };
  if (typeof session.token !== 'string' || !session.user || typeof session.user !== 'object') return false;
  const user = session.user as Record<string, unknown>;
  return typeof user.id === 'string' && typeof user.email === 'string' && typeof user.name === 'string' &&
    (user.role === 'customer' || user.role === 'admin');
}

export function readSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isAuthSession(parsed)) {
      clearSession();
      return null;
    }
    return parsed;
  } catch {
    clearSession();
    return null;
  }
}

export function saveSession(session: AuthSession): void {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  sessionStorage.removeItem(SESSION_KEY);
}

export async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const session = readSession();
  if (session) headers.set('Authorization', `Bearer ${session.token}`);
  const response = await fetch(`${apiRoot}${path}`, { ...init, headers });
  if (!response.ok) {
    let message = `The server responded with status ${response.status}.`;
    try {
      const body: unknown = await response.clone().json();
      if (body && typeof body === 'object' && 'message' in body && typeof body.message === 'string') message = body.message;
    } catch {
      // Keep the HTTP status message when the server does not return JSON.
    }
    throw Object.assign(new Error(message), { status: response.status });
  }
  return response;
}

export const authApi = {
  register: async (name: string, email: string, password: string): Promise<AuthSession> =>
    (await request('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) })).json() as Promise<AuthSession>,
  login: async (email: string, password: string): Promise<AuthSession> =>
    (await request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })).json() as Promise<AuthSession>,
  me: async (): Promise<AuthSession['user']> => (await request('/auth/me')).json() as Promise<AuthSession['user']>,
  requestPasswordReset: async (email: string): Promise<void> => {
    await request('/auth/password-reset', { method: 'POST', body: JSON.stringify({ email }) });
  },
};
