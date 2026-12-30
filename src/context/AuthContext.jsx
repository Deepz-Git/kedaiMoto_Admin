import { createContext, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  clearAuthSession,
  getAuthToken,
  getStoredAdminUser,
  setAuthSession,
} from '../lib/apiClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [staffProfile, setStaffProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getAuthToken();
    const storedUser = getStoredAdminUser();
    if (token && storedUser) {
      setUser(storedUser);
      setStaffProfile(storedUser);
    }
    setLoading(false);
  }, []);

  async function login(email, password) {
    const res = await apiRequest('/api/admin/login', {
      method: 'POST',
      body: { email: email.trim(), password },
    });

    const token = res?.token || res?.accessToken || res?.data?.token || res?.data?.accessToken;
    if (!token) {
      throw new Error(res?.message || 'Login succeeded but no JWT token was returned by the server.');
    }

    const adminUser = res?.admin ||
      res?.user ||
      res?.data?.admin ||
      res?.data?.user || {
        email: email.trim(),
        full_name: 'Admin',
        role: 'admin',
      };

    const profile = {
      ...adminUser,
      email: adminUser.email || email.trim(),
      full_name: adminUser.name || adminUser.full_name || 'KEDAI MOTOR RS Admin',
      role: adminUser.role || 'admin',
    };

    setAuthSession(token, profile);
    setUser(profile);
    setStaffProfile(profile);
    return { user: profile, profile };
  }

  async function logout() {
    clearAuthSession();
    setUser(null);
    setStaffProfile(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        staffProfile,
        loading,
        isAuthenticated: Boolean(user && getAuthToken()),
        isDemoMode: false,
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
