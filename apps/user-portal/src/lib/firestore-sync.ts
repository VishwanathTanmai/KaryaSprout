import { doc, getDoc, setDoc, deleteDoc, Timestamp } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from './firebase';

/**
 * Ensures the signed-in Firebase user has a valid `users/{uid}` document in Cloud Firestore
 * strictly conforming to `firestore.rules` (isValidUser).
 */
export async function syncFirebaseUserDoc(
  user: User,
  primaryRole: 'student' | 'founder' = 'student',
  fullNameOverride?: string
): Promise<void> {
  const email = (user.email || '').trim().toLowerCase();
  if (!email) return;

  const fullName = (fullNameOverride || user.displayName || email.split('@')[0] || 'KaryaSprout User').slice(0, 120);
  const avatarInitials =
    fullName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0].toUpperCase())
      .join('') || 'KS';

  const userRef = doc(db, 'users', user.uid);
  const existing = await getDoc(userRef);
  const now = Timestamp.now();

  if (!existing.exists()) {
    await setDoc(userRef, {
      uid: user.uid,
      email,
      fullName: fullName.length >= 2 ? fullName : 'KS User',
      primaryRole,
      avatarInitials,
      headline: '',
      city: 'Hyderabad',
      emailNotifications: true,
      isSuspended: false,
      createdAt: now,
      updatedAt: now,
    });
  } else {
    const prev = existing.data();
    await setDoc(userRef, {
      uid: prev.uid,
      email,
      fullName: fullName.length >= 2 ? fullName : prev.fullName,
      primaryRole: prev.primaryRole,
      avatarInitials,
      headline: typeof prev.headline === 'string' ? prev.headline : '',
      city: typeof prev.city === 'string' ? prev.city : 'Hyderabad',
      emailNotifications: typeof prev.emailNotifications === 'boolean' ? prev.emailNotifications : true,
      isSuspended: Boolean(prev.isSuspended),
      createdAt: prev.createdAt || now,
      updatedAt: now,
    });
  }
}

/**
 * Syncs student portfolio & privacy settings to `student_profiles/{uid}` in Cloud Firestore.
 */
export async function syncStudentProfileToFirestore(
  uid: string,
  profile: {
    collegeName: string;
    degree: string;
    graduationYear: number;
    skills: string[];
    availability: string;
    bio: string;
    proofCards: Array<{ title: string; url: string; summary: string; tags: string[] }>;
    resumeFilename?: string | null;
    resumePrivacy: 'applied_only' | 'verified_founders' | 'private';
    campusDataSharing: boolean;
  }
): Promise<void> {
  const ref = doc(db, 'student_profiles', uid);
  const payload: Record<string, unknown> = {
    uid,
    collegeName: (profile.collegeName || '').slice(0, 150),
    degree: (profile.degree || 'B.Tech').slice(0, 100),
    graduationYear: Math.min(2035, Math.max(2020, Number(profile.graduationYear) || 2027)),
    skills: (profile.skills || []).slice(0, 25),
    availability: (profile.availability || '').slice(0, 120),
    bio: (profile.bio || '').slice(0, 1000),
    proofCards: (profile.proofCards || []).slice(0, 6),
    resumePrivacy: profile.resumePrivacy || 'applied_only',
    campusDataSharing: Boolean(profile.campusDataSharing),
    updatedAt: Timestamp.now(),
  };
  if (profile.resumeFilename) {
    payload.resumeFilename = profile.resumeFilename.slice(0, 180);
  }
  await setDoc(ref, payload);
}

/**
 * Syncs saved/bookmarked internships to `saved_listings/{uid}_{listingId}` in Cloud Firestore.
 */
export async function syncSavedListingToFirestore(
  uid: string,
  listingId: string,
  saved: boolean
): Promise<void> {
  const ref = doc(db, 'saved_listings', `${uid}_${listingId}`);
  if (saved) {
    await setDoc(ref, {
      uid,
      listingId,
      createdAt: Timestamp.now(),
    });
  } else {
    await deleteDoc(ref);
  }
}

