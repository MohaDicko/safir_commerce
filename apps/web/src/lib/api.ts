function getApiBase(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, '');
  }
  if (typeof window !== 'undefined') {
    if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      return '/api';
    }
  }
  return 'http://localhost:4000/api';
}

const API_BASE = getApiBase();

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('safir_token');
}

export function setToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (token) localStorage.setItem('safir_token', token);
  else localStorage.removeItem('safir_token');
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    if (res.status === 401 && typeof window !== 'undefined' && !path.startsWith('/auth/login')) {
      setToken(null);
      window.dispatchEvent(new CustomEvent('safir:unauthorized'));
    }
    let message = `Erreur HTTP ${res.status}`;
    try {
      const err = await res.json();
      message = err.message || message;
    } catch {
      // ignore
    }
    throw new Error(Array.isArray(message) ? message.join(', ') : message);
  }

  return res.json();
}

export function formatXof(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR')} FCFA`;
}

export const ORDER_STATUS_META: Record<
  string,
  { label: string; color: string }
> = {
  PENDING_FINANCIAL_APPROVAL: {
    label: 'Approbation Financière',
    color: 'bg-amber-100 text-amber-800 border-amber-300',
  },
  APPROVED: {
    label: 'Approuvée',
    color: 'bg-sky-100 text-sky-800 border-sky-300',
  },
  PICKUP_ISSUED: {
    label: 'Bon d\'Enlèvement Émis',
    color: 'bg-indigo-100 text-indigo-800 border-indigo-300',
  },
  AT_GATE: {
    label: 'En Guérite',
    color: 'bg-purple-100 text-purple-800 border-purple-300',
  },
  LOADED_PGI_POSTED: {
    label: 'Chargée & Facturée SAP',
    color: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  },
  REJECTED: {
    label: 'Rejetée',
    color: 'bg-rose-100 text-rose-800 border-rose-300',
  },
};
