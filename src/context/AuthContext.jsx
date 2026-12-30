
import { createContext, useContext, useEffect, useState } from 'react';
import api from '../lib/api';

const AuthContext = createContext(null);

const TOKEN_KEY = 'adminToken';
const USER_KEY = 'adminUser';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [staffProfile, setStaffProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore admin session when the page refreshes
  useEffect(() => {
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      const savedUser = localStorage.getItem(USER_KEY);

      if (token && savedUser) {
        const parsedUser = JSON.parse(savedUser);
        setUser(parsedUser);
        setStaffProfile(parsedUser);
      } else {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
      }
    } catch (error) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } finally {
      setLoading(false);
    }
  }, []);

  // Admin login using backend API
  async function login(email, password) {
    try {
      const response = await api.post('/admin/login', {
        email: email.trim(),
        password,
      });

      const result = response.data;

      if (!result.success || !result.token) {
        throw new Error(result.message || 'Login failed.');
      }

      const adminUser = {
        email: email.trim().toLowerCase(),
        role: 'admin',
        full_name: 'KEDAI MOTOR RS Admin',
      };

      localStorage.setItem(TOKEN_KEY, result.token);
      localStorage.setItem(USER_KEY, JSON.stringify(adminUser));

      setUser(adminUser);
      setStaffProfile(adminUser);

      return { user: adminUser };
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        'Unable to sign in. Please try again.';

      throw new Error(message);
    }
  }

  // Admin logout
  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);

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
