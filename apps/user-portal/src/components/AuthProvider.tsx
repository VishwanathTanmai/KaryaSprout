'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { onAuthStateChanged, signOut as firebaseSignOut, type User as FirebaseUser } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { API_URL, apiFetch, getStoredToken, setStoredToken } from '@/lib/api';

export interface OutboxEvent {
  id: string;
  channel: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface Actor {
  id: string;
  email: string;
  fullName: string;
  primaryRole: 'student' | 'founder' | 'staff' | 'campus_admin';
  gender?: string;
  avatarId?: string;
  avatarMotion?: string;
  mfaVerified: boolean;
  memberships: Array<{
    organizationId: string;
    organizationName: string;
    organizationSlug: string;
    orgType: string;
    role: string;
  }>;
  staffRole: { scope: string; mfaVerified: boolean } | null;
}

interface AuthContextValue {
  actor: Actor | null;
  firebaseUser: FirebaseUser | null;
  studentProfile: any | null;
  loading: boolean;
  realtimeConnected: boolean;
  lastEvent: OutboxEvent | null;
  loginWithToken: (token: string) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  authModalOpen: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [actor, setActor] = useState<Actor | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [studentProfile, setStudentProfile] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<OutboxEvent | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const lastSyncRef = useRef<string>(new Date().toISOString());

  const refreshMe = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setActor(null);
      setStudentProfile(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ actor: Actor; studentProfile: any }>('/v1/auth/me');
      setActor(data.actor);
      setStudentProfile(data.studentProfile);
    } catch {
      setStoredToken(null);
      setActor(null);
      setStudentProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  // Observe Firebase Auth state changes across reloads
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && !getStoredToken()) {
        try {
          const idToken = await user.getIdToken();
          const res = await apiFetch<{ token: string }>('/v1/auth/firebase', {
            method: 'POST',
            body: JSON.stringify({ idToken, role: 'student' }),
          });
          setStoredToken(res.token);
          await refreshMe();
        } catch {
          // ignore silent background refresh error
        }
      }
    });
    return () => unsub();
  }, [refreshMe]);

  // Live SSE Outbox Subscription + Offline Reconnect Recovery
  useEffect(() => {
    const token = getStoredToken();
    if (!actor || !token) {
      setRealtimeConnected(false);
      return;
    }

    const url = `${API_URL}/v1/events/stream?token=${encodeURIComponent(token)}&since=${encodeURIComponent(
      lastSyncRef.current
    )}`;
    const es = new EventSource(url);

    es.addEventListener('connected', () => {
      setRealtimeConnected(true);
    });

    es.addEventListener('outbox', (ev) => {
      try {
        const parsed = JSON.parse((ev as MessageEvent).data) as OutboxEvent;
        lastSyncRef.current = parsed.createdAt || new Date().toISOString();
        setLastEvent(parsed);
      } catch {
        // ignore parse errors
      }
    });

    es.onerror = () => {
      setRealtimeConnected(false);
    };

    const handleOnline = async () => {
      try {
        const data = await apiFetch<{ events: OutboxEvent[] }>(
          `/v1/events/since?since=${encodeURIComponent(lastSyncRef.current)}`
        );
        if (data.events.length > 0) {
          const latest = data.events[data.events.length - 1];
          lastSyncRef.current = latest.createdAt;
          setLastEvent(latest);
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('online', handleOnline);

    return () => {
      es.close();
      window.removeEventListener('online', handleOnline);
    };
  }, [actor]);

  const loginWithToken = useCallback(
    async (token: string) => {
      setStoredToken(token);
      setLoading(true);
      await refreshMe();
      setAuthModalOpen(false);
    },
    [refreshMe]
  );

  const logout = useCallback(() => {
    firebaseSignOut(auth).catch(() => {});
    setStoredToken(null);
    setActor(null);
    setFirebaseUser(null);
    setStudentProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        actor,
        firebaseUser,
        studentProfile,
        loading,
        realtimeConnected,
        lastEvent,
        loginWithToken,
        logout,
        refreshMe,
        openAuthModal: () => setAuthModalOpen(true),
        closeAuthModal: () => setAuthModalOpen(false),
        authModalOpen,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
