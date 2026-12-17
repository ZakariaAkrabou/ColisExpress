// With no VITE_API_URL, call the backend on the same machine the site is opened from
// (localhost on the PC, the PC's LAN IP from a phone), so a changing IP doesn't break tracking.
const defaultApiUrl =
  typeof window !== 'undefined'
    ? `${window.location.protocol}//${window.location.hostname}:5000/api`
    : 'http://localhost:5000/api';
const rawApiUrl = import.meta.env.VITE_API_URL || defaultApiUrl;

export const API_URL = rawApiUrl.replace(/\/$/, '');
export const SERVER_BASE_URL = API_URL.replace(/\/api$/, '');

const REQUEST_TIMEOUT_MS = 10_000;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const resolveAssetUrl = (path?: string): string => {
  if (!path) {
    return 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=900&q=80';
  }
  if (
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('data:')
  ) {
    return path;
  }
  return `${SERVER_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
};

export async function apiGet<T>(endpoint: string): Promise<T> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
    // Fail fast instead of hanging when the server can't be reached
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new ApiError(response.status, `API request failed with status ${response.status}`);
  }

  return (await response.json()) as T;
}
