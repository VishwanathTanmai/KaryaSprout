const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function resolveRuntimeUrl(rawUrl: string): string {
  if (typeof window === 'undefined') return rawUrl;
  try {
    const target = new URL(rawUrl);
    const pageHost = window.location.hostname;
    if (LOCAL_HOSTS.has(target.hostname) && pageHost && !LOCAL_HOSTS.has(pageHost)) {
      target.hostname = pageHost;
      return target.toString().replace(/\/$/, '');
    }
  } catch {
    // ignore malformed URLs
  }
  return rawUrl;
}

export const API_URL = resolveRuntimeUrl(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000');
export const USER_PORTAL_URL = resolveRuntimeUrl(process.env.NEXT_PUBLIC_USER_PORTAL_URL || 'http://localhost:3000');

export function getAdminToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('ks_admin_token');
}

export function setAdminToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) localStorage.setItem('ks_admin_token', token);
  else localStorage.removeItem('ks_admin_token');
}

export async function adminFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAdminToken();
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.authorization = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, { ...options, headers, cache: 'no-store' });
  const text = await res.text();
  let json: any = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { message: text };
  }

  if (!res.ok) {
    const msg = json?.error?.message || json?.message || `Request failed (${res.status})`;
    const err = new Error(msg) as Error & { status?: number; code?: string };
    err.status = res.status;
    err.code = json?.error?.code;
    throw err;
  }
  return json as T;
}

export function formatINR(paise: number, suffix = ''): string {
  if (!paise || paise <= 0) return '₹0';
  return `₹${Math.round(paise / 100).toLocaleString('en-IN')}${suffix}`;
}

export function formatIST(iso?: string | null): string {
  if (!iso) return '—';
  return (
    new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso)) + ' IST'
  );
}

