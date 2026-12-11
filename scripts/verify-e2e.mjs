import path from 'path';
import dotenv from 'dotenv';
import pg from 'pg';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  deleteUser,
} from 'firebase/auth';
import { getFirestore, doc, setDoc, getDoc, deleteDoc, Timestamp } from 'firebase/firestore';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyDHzJYC0PKBT8vK3akCL8v2JUTdOPLKAd0',
  authDomain: 'karyasprout.firebaseapp.com',
  projectId: 'karyasprout',
  storageBucket: 'karyasprout.firebasestorage.app',
  messagingSenderId: '439495160905',
  appId: '1:439495160905:web:56e0749b5e122bdb75bb98',
};

const pool = new pg.Pool({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'postgres',
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD,
  ssl: process.env.PGSSL !== 'false' ? { rejectUnauthorized: false } : false,
});

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
  console.log(`  [PASS] ${msg}`);
}

async function main() {
  console.log('=== Clean Production E2E (Firebase Auth + Firestore + Supabase Sync + Portals) ===\n');

  // 1. Health check across API Gateway + all 5 microservices
  const healthRes = await fetch('http://localhost:4000/health');
  const health = await healthRes.json();
  assert(healthRes.status === 200 && health.status === 'ok', 'API Gateway & all 5 microservices are healthy');

  // 2. Verify zero mock data in public endpoints & demo-login endpoint removed
  const pubRoles = await (await fetch('http://localhost:4000/v1/internships')).json();
  assert(Array.isArray(pubRoles.items) && pubRoles.items.length === 0, 'Zero mock internships in clean Supabase DB');

  const demoRemoved = await fetch('http://localhost:4000/v1/auth/demo-login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'test@example.com' }),
  });
  assert(demoRemoved.status === 404, 'Legacy /v1/auth/demo-login endpoint completely removed (404)');

  // 3. Real Firebase Auth + Firestore Security Rules + Supabase ks_profiles/ks_auth_identities sync
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const testEmail = `e2e.clean.${Date.now()}@karyasprout.test`;
  const cred = await createUserWithEmailAndPassword(auth, testEmail, 'CleanProd#2026!');
  const user = cred.user;

  let createdProfileId = null;
  try {
    assert(Boolean(user.uid), `Firebase Auth created ephemeral user (${user.uid})`);

    // Firestore Rules block staff self-escalation
    let blocked = false;
    try {
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        email: testEmail,
        fullName: 'Test User',
        primaryRole: 'staff',
        avatarInitials: 'TU',
        headline: '',
        city: 'Hyderabad',
        emailNotifications: true,
        isSuspended: false,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    } catch (e) {
      blocked = String(e?.code || e?.message).includes('permission-denied');
    }
    assert(blocked, 'Firestore Security Rules blocked staff self-escalation');

    // Valid Firestore write
    const now = Timestamp.now();
    await setDoc(doc(db, 'users', user.uid), {
      uid: user.uid,
      email: testEmail,
      fullName: 'Test User',
      primaryRole: 'student',
      avatarInitials: 'TU',
      headline: '',
      city: 'Hyderabad',
      emailNotifications: true,
      isSuspended: false,
      createdAt: now,
      updatedAt: now,
    });
    const snap = await getDoc(doc(db, 'users', user.uid));
    assert(snap.exists(), 'Cloud Firestore users/{uid} write & read succeeded');

    // Exchange real Firebase ID token -> persists into Supabase ks_profiles & ks_auth_identities
    const idToken = await user.getIdToken();
    const exRes = await fetch('http://localhost:4000/v1/auth/firebase', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idToken, role: 'student', fullName: 'Test User' }),
    });
    const exJson = await exRes.json();
    createdProfileId = exJson.actor?.id || null;
    assert(
      exRes.status === 200 && exJson.supabaseSynced === true && Boolean(createdProfileId),
      'Firebase ID Token verified and synced into Supabase ks_profiles & ks_auth_identities'
    );

    const idRows = await pool.query(`SELECT provider, email FROM ks_auth_identities WHERE profile_id = $1`, [
      createdProfileId,
    ]);
    assert(idRows.rows.length === 1 && idRows.rows[0].email === testEmail, 'Verified linked row in Supabase ks_auth_identities');

    // Both Next.js portals respond 200
    const [uRes, aRes] = await Promise.all([fetch('http://localhost:3000'), fetch('http://localhost:3001')]);
    assert(uRes.status === 200 && aRes.status === 200, 'Both User Portal (3000) and Admin Portal (3001) respond 200');
  } finally {
    // Clean up ephemeral test records so BOTH databases remain 100% spotless
    if (createdProfileId) {
      await pool.query(`DELETE FROM ks_profiles WHERE id = $1`, [createdProfileId]);
    }
    await deleteDoc(doc(db, 'users', user.uid)).catch(() => {});
    await deleteUser(user).catch(() => {});
    await pool.end();
  }

  console.log('\nALL CLEAN PRODUCTION CHECKS PASSED (ZERO MOCK DATA LEFT IN DB)!');
  process.exit(0);
}

main().catch((err) => {
  console.error('\nVERIFICATION FAILED:', err);
  process.exit(1);
});
