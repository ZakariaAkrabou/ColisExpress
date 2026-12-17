import { storage } from '../../services/storage';
import { api } from '../../services/api';

export type UserRole = 'admin' | 'ramasseur';

export interface CurrentUser {
  id: string;
  role: UserRole;
  name?: string;
  email?: string;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Small base64url decoder (no dependency on atob / Buffer). */
const decodeBase64Url = (input: string): string => {
  const str = input.replace(/-/g, '+').replace(/_/g, '/');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of str) {
    if (ch === '=') break;
    const idx = B64.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 6) | idx;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >> bits) & 0xff);
    }
  }
  // UTF-8 decode
  return decodeURIComponent(bytes.map((b) => '%' + b.toString(16).padStart(2, '0')).join(''));
};

/** Reads { id, role } from the stored login token (JWT payload). */
export const getTokenUser = async (): Promise<{ id: string; role: UserRole } | null> => {
  const token = await storage.getToken();
  if (!token) return null;
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    const data = JSON.parse(decodeBase64Url(payload));
    if (!data?.id) return null;
    return { id: String(data.id), role: data.role === 'admin' ? 'admin' : 'ramasseur' };
  } catch {
    return null;
  }
};

/**
 * Logged-in user's own info from GET /auth/me (works for admin and ramasseur).
 * Falls back to { id, role } from the token if the request fails.
 */
export const getCurrentUser = async (): Promise<CurrentUser | null> => {
  const tokenUser = await getTokenUser();
  if (!tokenUser) return null;

  try {
    const response = await api.get<{ data: CurrentUser }>('/auth/me');
    const me = response.data.data;
    return {
      id: me.id,
      role: me.role === 'admin' ? 'admin' : 'ramasseur',
      name: me.name,
      email: me.email,
    };
  } catch {
    return tokenUser;
  }
};
