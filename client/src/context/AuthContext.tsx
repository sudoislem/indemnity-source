import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { api } from '../lib/api';
import { signOut as firebaseSignOut } from '../lib/firebase';
import type { UserProfile, UserRole } from '../types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  role: UserRole | null;
  emailVerified: boolean;
  loading: boolean;
  refreshProfile: (forceToken?: boolean) => Promise<any>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (firebaseUser: User | null, forceToken = false) => {
    if (!firebaseUser) {
      setProfile(null);
      setEmailVerified(false);
      return null;
    }
    try {
      if (forceToken) {
        await firebaseUser.getIdToken(true);
      }
      const data = await api.get('/api/auth/me');
      setProfile(data.profile as UserProfile);
      setEmailVerified(data.emailVerified === true);
      return data;
    } catch (error: any) {
      if (error.code === 'PROFILE_NOT_FOUND') {
        setProfile(null);
      }
      setEmailVerified(false);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) {
        return;
      }
      setLoading(true);
      setUser(firebaseUser);
      if (firebaseUser) {
        await loadProfile(firebaseUser, false);
      } else {
        setProfile(null);
        setEmailVerified(false);
      }
      if (active) {
        setLoading(false);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadProfile]);

  const refreshProfile = useCallback(async (forceToken = true) => {
    const current = auth.currentUser;
    if (!current) {
      setProfile(null);
      setEmailVerified(false);
      return null;
    }
    setUser(current);
    return loadProfile(current, forceToken);
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    await firebaseSignOut();
    setProfile(null);
    setEmailVerified(false);
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    profile,
    role: (profile?.role as UserRole | undefined) || null,
    emailVerified,
    loading,
    refreshProfile,
    signOut
  }), [user, profile, emailVerified, loading, refreshProfile, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
