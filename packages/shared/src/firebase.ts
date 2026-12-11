import jwt from 'jsonwebtoken';
import { AppError } from './errors';

const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'karyasprout';
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: Record<string, string> | null = null;
let certsExpiresAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < certsExpiresAt) {
    return cachedCerts;
  }
  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new AppError(503, 'FIREBASE_CERTS_UNAVAILABLE', 'Unable to fetch Firebase signing certificates.');
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const match = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = match ? Number(match[1]) : 3600;
  cachedCerts = (await res.json()) as Record<string, string>;
  certsExpiresAt = Date.now() + maxAgeSec * 1000;
  return cachedCerts;
}

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  name?: string;
  picture?: string;
  emailVerified: boolean;
  signInProvider: string;
}

/**
 * Cryptographically verifies a Firebase Authentication ID token (RS256)
 * against Google's official public X.509 keys for project `karyasprout`.
 */
export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseToken> {
  const decodedHeader = jwt.decode(idToken, { complete: true }) as {
    header?: { kid?: string; alg?: string };
  } | null;

  if (!decodedHeader?.header?.kid || decodedHeader.header.alg !== 'RS256') {
    throw new AppError(401, 'INVALID_FIREBASE_TOKEN', 'Malformed Firebase ID token header.');
  }

  const certs = await getFirebasePublicCerts();
  const cert = certs[decodedHeader.header.kid];
  if (!cert) {
    // Force refresh once in case keys rotated
    cachedCerts = null;
    const freshCerts = await getFirebasePublicCerts();
    if (!freshCerts[decodedHeader.header.kid]) {
      throw new AppError(401, 'UNKNOWN_FIREBASE_KEY', 'Firebase signing key not recognized.');
    }
  }

  const publicKey = (await getFirebasePublicCerts())[decodedHeader.header.kid];
  let payload: any;
  try {
    payload = jwt.verify(idToken, publicKey, {
      algorithms: ['RS256'],
      audience: FIREBASE_PROJECT_ID,
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
    });
  } catch (err: any) {
    throw new AppError(401, 'FIREBASE_TOKEN_INVALID', err?.message || 'Invalid or expired Firebase ID token.');
  }

  if (!payload?.sub || !payload?.email) {
    throw new AppError(400, 'FIREBASE_EMAIL_REQUIRED', 'Firebase account must include a valid email address.');
  }

  return {
    uid: String(payload.sub),
    email: String(payload.email).toLowerCase(),
    name: typeof payload.name === 'string' ? payload.name : undefined,
    picture: typeof payload.picture === 'string' ? payload.picture : undefined,
    emailVerified: Boolean(payload.email_verified),
    signInProvider: payload?.firebase?.sign_in_provider || 'password',
  };
}

