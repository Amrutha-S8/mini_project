/**
 * Admin token for changes (registering members, settings, manual override).
 *
 * The backend requires `Authorization: Bearer <SHS_ADMIN_TOKEN>` for every change, even from this laptop,
 * so another web page cannot make changes through your browser. The token is kept in sessionStorage
 * only (cleared when the tab closes) and is never written into the page or the URL.
 */

const KEY = "shs-admin-token";

export function getAdminToken(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return memoryToken;
  }
}

let memoryToken: string | null = null;

export function setAdminToken(token: string | null) {
  memoryToken = token;
  try {
    if (token) sessionStorage.setItem(KEY, token);
    else sessionStorage.removeItem(KEY);
  } catch {
    /* storage unavailable: memory only */
  }
}

/* ---- prompt: the page mounts <AdminTokenDialog/>, which answers these requests ---- */

export interface TokenRequest {
  reason: "missing" | "rejected";
  resolve: (token: string | null) => void;
}

let pending: TokenRequest | null = null;
const listeners = new Set<(r: TokenRequest | null) => void>();

export function onTokenRequest(fn: (r: TokenRequest | null) => void): () => void {
  listeners.add(fn);
  fn(pending);
  return () => listeners.delete(fn);
}

/** Ask the user for the token. Resolves null if they cancel (or no dialog is mounted). */
export function requestAdminToken(reason: TokenRequest["reason"]): Promise<string | null> {
  if (listeners.size === 0) return Promise.resolve(null);
  return new Promise((resolve) => {
    pending?.resolve(null);
    pending = {
      reason,
      resolve: (t) => {
        pending = null;
        listeners.forEach((l) => l(null));
        if (t) setAdminToken(t);
        resolve(t);
      },
    };
    listeners.forEach((l) => l(pending));
  });
}
