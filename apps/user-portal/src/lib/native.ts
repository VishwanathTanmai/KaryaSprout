/**
 * Native (Android app) helpers.
 *
 * The KaryaSprout Android app is a Capacitor shell that loads this user portal.
 * Inside the app the page is served from the emulator/device host (e.g. 10.0.2.2:3000),
 * so hosts baked in at build time (localhost) must be rewritten at runtime, Google
 * Sign-In must go through the native Google account picker (Google blocks OAuth
 * popups inside WebViews), and Firebase email-action continue URLs must use an
 * authorized web domain.
 */

type CapacitorGlobal = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  nativePromise?: (plugin: string, method: string, options?: Record<string, unknown>) => Promise<any>;
  Plugins?: Record<string, any>;
};

function getCapacitor(): CapacitorGlobal | null {
  if (typeof window === 'undefined') return null;
  return ((window as any).Capacitor as CapacitorGlobal) || null;
}

export function isNativeApp(): boolean {
  const cap = getCapacitor();
  try {
    return !!cap?.isNativePlatform?.();
  } catch {
    return false;
  }
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Rewrites a localhost URL so it points at the host currently serving the page.
 * On desktop (page served from localhost) the URL is returned unchanged.
 */
export function resolveRuntimeUrl(rawUrl: string): string {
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

/**
 * Origin used for Firebase email continue URLs (verification, reset, email-link).
 * Firebase only accepts authorized domains, so the app always uses the public
 * portal URL instead of the emulator host.
 */
export function authContinueOrigin(): string {
  if (typeof window === 'undefined') return process.env.NEXT_PUBLIC_USER_PORTAL_URL || 'http://localhost:3000';
  if (isNativeApp()) {
    return (process.env.NEXT_PUBLIC_USER_PORTAL_URL || 'http://localhost:3000').replace(/\/$/, '');
  }
  return window.location.origin;
}

/**
 * Opens the native Google account picker and returns a Google ID token
 * that can be exchanged with Firebase via signInWithCredential.
 */
export async function nativeGoogleIdToken(): Promise<string> {
  const cap = getCapacitor();
  if (!cap) throw new Error('Native app bridge unavailable.');

  const opts = { skipNativeAuth: true, useCredentialManager: false };
  const plugin = cap.Plugins?.FirebaseAuthentication;
  const invoke = async (options: Record<string, unknown>) => {
    if (plugin?.signInWithGoogle) {
      return await plugin.signInWithGoogle(options);
    }
    if (cap.nativePromise) {
      return await cap.nativePromise('FirebaseAuthentication', 'signInWithGoogle', options);
    }
    throw new Error('Google Sign-In is not available in this app build.');
  };

  let result: any;
  try {
    result = await invoke(opts);
  } catch (err: any) {
    // Fallback to Credential Manager if legacy Play Services picker fails on a device
    if (err?.message && /cancel/i.test(String(err.message))) throw err;
    result = await invoke({ skipNativeAuth: true, useCredentialManager: true });
  }

  const idToken: string | undefined = result?.credential?.idToken;
  if (!idToken) throw new Error('Google Sign-In was cancelled.');
  return idToken;
}

/**
 * Opens an external URL (such as the Founder/Admin Partner Portal) in the
 * device's system browser (Chrome) when running inside the Android app,
 * instead of loading it inside the candidate app WebView.
 */
export function openInSystemBrowser(url: string, e?: { preventDefault: () => void }): void {
  if (typeof window === 'undefined') return;
  if (!isNativeApp()) return;
  e?.preventDefault();
  try {
    const parsed = new URL(url);
    const scheme = parsed.protocol.replace(':', '');
    const intentUrl = `intent://${parsed.host}${parsed.pathname}${parsed.search}${parsed.hash}#Intent;scheme=${scheme};action=android.intent.action.VIEW;end`;
    window.location.href = intentUrl;
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

