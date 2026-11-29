import React, { createContext, useState, useMemo, useCallback } from 'react';
import api from '../api';

export const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem('fynoraUser');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('jwtToken'));
  const [user, setUser] = useState(() => readStoredUser());

  const login = useCallback(async (username, password) => {
    const res = await api.post('/auth/login', { username, password });
    const data = res.data || {};
    const jwt = data.token || data.jwt;
    if (!jwt) {
      throw new Error('Authentication token was not returned by the server');
    }

    const userInfo = {
      userId: data.userId ?? 1,
      username: data.username || username,
      email: data.email || '',
      role: data.role || 'USER',
    };

    localStorage.setItem('jwtToken', jwt);
    localStorage.setItem('fynoraUser', JSON.stringify(userInfo));
    setToken(jwt);
    setUser(userInfo);
    return userInfo;
  }, []);

  const signup = useCallback(async ({ username, email, password, role = 'USER' }) => {
    const res = await api.post('/auth/signup', { username, email, password, role });
    return res.data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('jwtToken');
    localStorage.removeItem('fynoraUser');
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated: Boolean(token),
      isAdmin: (user?.role || '').toUpperCase() === 'ADMIN',
      login,
      signup,
      logout,
    }),
    [token, user, login, signup, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
