'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { onAuthStateChanged, signOut as firebaseSignOut, type User as FirebaseUser } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { API_URL, adminFetch, getAdminToken, setAdminToken } from '@/lib/api';

export interface OutboxEvent {
  id: string;
  channel: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface AdminActor {
  id: string;
  email: string;
  fullName: string;
  primaryRole: 'student' | 'founder' | 'staff' | 'campus_admin';
  gender?: string;
  avatarId?: string | null;
  avatarMotion?: string | null;
  mfaVerified: boolean;
  memberships: Array<{
    organizationId: string;
    organizationName: string;
    organizationSlug: string;
    orgType: 'startup' | 'college';
    role: string;
    permissions: string[];
  }>;
  staffRole: { scope: string; mfaVerified: boolean } | null;
}

interface AdminAuthContextValue {
  actor: AdminActor | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  realtimeConnected: boolean;
  lastEvent: OutboxEvent | null;
  loginWithToken: (token: string) => Promise<AdminActor | null>;
  logout: () => void;
  refreshMe: () => Promise<AdminActor | null>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [actor, setActor] = useState<AdminActor | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<OutboxEvent | null>(null);
  const lastSyncRef = useRef<string>(new Date().toISOString());

  const refreshMe = useCallback(async () => {
    const token = getAdminToken();
    if (!token) {
      setActor(null);
      setLoading(false);
      return null;
    }
    try {
      const data = await adminFetch<{ actor: AdminActor }>('/v1/auth/me');
      setActor(data.actor);
      return data.actor;
    } catch {
      setAdminToken(null);
      setActor(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && !getAdminToken()) {
        try {
          const idToken = await user.getIdToken();
          const res = await adminFetch<{ token: string }>('/v1/auth/firebase', {
            method: 'POST',
            body: JSON.stringify({ idToken, role: 'founder' }),
          });
          setAdminToken(res.token);
          await refreshMe();
        } catch {
          // ignore silent background refresh
        }
      }
    });
    return () => unsub();
  }, [refreshMe]);

  useEffect(() => {
    const token = getAdminToken();
    if (!actor || !token) {
      setRealtimeConnected(false);
      return;
    }
    const url = `${API_URL}/v1/events/stream?token=${encodeURIComponent(token)}&since=${encodeURIComponent(
      lastSyncRef.current
    )}`;
    const es = new EventSource(url);
    es.addEventListener('connected', () => setRealtimeConnected(true));
    es.addEventListener('outbox', (ev) => {
      try {
        const parsed = JSON.parse((ev as MessageEvent).data) as OutboxEvent;
        lastSyncRef.current = parsed.createdAt || new Date().toISOString();
        setLastEvent(parsed);
      } catch {
        // ignore
      }
    });
    es.onerror = () => setRealtimeConnected(false);
    return () => es.close();
  }, [actor]);

  const loginWithToken = useCallback(
    async (token: string) => {
      setAdminToken(token);
      setLoading(true);
      return await refreshMe();
    },
    [refreshMe]
  );

  const logout = useCallback(() => {
    firebaseSignOut(auth).catch(() => {});
    setAdminToken(null);
    setActor(null);
    setFirebaseUser(null);
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{ actor, firebaseUser, loading, realtimeConnected, lastEvent, loginWithToken, logout, refreshMe }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return ctx;
}
