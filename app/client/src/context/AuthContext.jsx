import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cartCount, setCartCount] = useState(0);
  const [health, setHealth] = useState(null);

  const refreshHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      setHealth(data);
    } catch {
      setHealth({ ok: false, mysql: { connected: false }, mongodb: { connected: false } });
    }
  }, []);

  const refreshCartCount = useCallback(async () => {
    if (!localStorage.getItem('qc_token')) {
      setCartCount(0);
      return;
    }
    try {
      const cart = await apiRequest('/shop/cart');
      setCartCount(cart.items.reduce((sum, i) => sum + Number(i.quantity), 0));
    } catch {
      setCartCount(0);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('qc_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiRequest('/auth/me');
      setUser(me);
      await refreshCartCount();
    } catch {
      localStorage.removeItem('qc_token');
      setUser(null);
      setCartCount(0);
    } finally {
      setLoading(false);
    }
  }, [refreshCartCount]);

  useEffect(() => {
    refreshUser();
    refreshHealth();
  }, [refreshUser, refreshHealth]);

  const loginWithToken = async (token, userData) => {
    localStorage.setItem('qc_token', token);
    setUser(userData);
    await refreshCartCount();
  };

  const logout = () => {
    localStorage.removeItem('qc_token');
    setUser(null);
    setCartCount(0);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        cartCount,
        health,
        loginWithToken,
        logout,
        refreshUser,
        refreshCartCount,
        refreshHealth
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
