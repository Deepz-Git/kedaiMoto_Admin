import { createContext, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const AuthContext = createContext(null);

const DEMO_STORAGE_KEY = 'kedai_motor_rs_demo_user';
const DEMO_ADMIN = {
  id: 'demo-admin-001',
  email: 'admin@kedaimotorrs.my',
  full_name: 'KEDAI MOTOR RS Admin',
  role: 'admin',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [staffProfile, setStaffProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function initAuth() {
      if (!isSupabaseConfigured || !supabase) {
        try {
          const saved = localStorage.getItem(DEMO_STORAGE_KEY);
          if (saved && active) {
            const parsed = JSON.parse(saved);
            setUser(parsed);
            setStaffProfile(parsed);
          }
        } catch {
          localStorage.removeItem(DEMO_STORAGE_KEY);
        } finally {
          if (active) setLoading(false);
        }
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.user && active) {
        const profile = await fetchStaffProfile(session.user.id);
        if (profile) {
          setUser(session.user);
          setStaffProfile(profile);
        } else {
          await supabase.auth.signOut();
        }
      }
      if (active) setLoading(false);
    }

    initAuth();

    if (isSupabaseConfigured && supabase) {
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(async (_event, session) => {
        if (!session?.user) {
          setUser(null);
          setStaffProfile(null);
          return;
        }
        const profile = await fetchStaffProfile(session.user.id);
        if (profile) {
          setUser(session.user);
          setStaffProfile(profile);
        } else {
          setUser(null);
          setStaffProfile(null);
        }
      });
      return () => {
        active = false;
        subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, []);

  async function fetchStaffProfile(userId) {
    const { data, error } = await supabase
      .from('staff_users')
      .select('id, email, full_name, role, is_active')
      .eq('id', userId)
      .eq('is_active', true)
      .maybeSingle();

    if (error || !data) return null;
    return data;
  }

  async function login(email, password) {
    if (!isSupabaseConfigured || !supabase) {
      // Demo mode login when .env is not yet connected to Supabase
      if (email.trim().toLowerCase() === DEMO_ADMIN.email && password === 'admin123') {
        localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(DEMO_ADMIN));
        setUser(DEMO_ADMIN);
        setStaffProfile(DEMO_ADMIN);
        return { user: DEMO_ADMIN };
      }
      throw new Error('Invalid demo credentials. Use admin@kedaimotorrs.my / admin123.');
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      throw new Error(error.message || 'Login failed. Please check your credentials.');
    }

    const profile = await fetchStaffProfile(data.user.id);
    if (!profile) {
      await supabase.auth.signOut();
      throw new Error('Access denied. This account is not registered as active Admin staff.');
    }

    setUser(data.user);
    setStaffProfile(profile);
    return { user: data.user, profile };
  }

  async function logout() {
    if (!isSupabaseConfigured || !supabase) {
      localStorage.removeItem(DEMO_STORAGE_KEY);
      setUser(null);
      setStaffProfile(null);
      return;
    }
    await supabase.auth.signOut();
    setUser(null);
    setStaffProfile(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        staffProfile,
        loading,
        isAuthenticated: Boolean(user && staffProfile),
        isDemoMode: !isSupabaseConfigured,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
