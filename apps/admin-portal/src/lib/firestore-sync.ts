import { doc, getDoc, setDoc, Timestamp } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from './firebase';

/**
 * Ensures the signed-in Firebase founder/partner user has a valid `users/{uid}` document
 * in Cloud Firestore conforming to `firestore.rules`.
 */
export async function syncAdminPortalUserDoc(
  user: User,
  primaryRole: 'founder' | 'student' = 'founder',
  fullNameOverride?: string
): Promise<void> {
  const email = (user.email || '').trim().toLowerCase();
  if (!email) return;

  const fullName = (fullNameOverride || user.displayName || email.split('@')[0] || 'Founder').slice(0, 120);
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
      fullName: fullName.length >= 2 ? fullName : 'Founder',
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

