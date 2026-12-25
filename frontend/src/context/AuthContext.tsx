import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, UserRole } from '../types';
import { apiRequest } from '../api/client';

interface AuthState {
  token: string | null;
  user: User | null;
  shopName: string | null;
  shopId: string | null;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  updateShopName: (name: string) => void;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('shopsmart_token'));
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('shopsmart_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [shopName, setShopName] = useState<string | null>(() => localStorage.getItem('shopsmart_shop_name'));
  const [shopId, setShopId] = useState<string | null>(() => localStorage.getItem('shopsmart_shop_id'));

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setShopName(null);
    setShopId(null);
    localStorage.removeItem('shopsmart_token');
    localStorage.removeItem('shopsmart_user');
    localStorage.removeItem('shopsmart_shop_name');
    localStorage.removeItem('shopsmart_shop_id');
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };
    window.addEventListener('shopsmart:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('shopsmart:unauthorized', handleUnauthorized);
  }, [logout]);

  const updateShopName = useCallback((name: string) => {
    setShopName(name);
    localStorage.setItem('shopsmart_shop_name', name);
  }, []);

  useEffect(() => {
    if (!token || !user || user.role === 'SuperAdmin') return;
    apiRequest<{ shopName: string }>('/shops/current')
      .then((shop) => {
        if (shop?.shopName) {
          updateShopName(shop.shopName);
        }
      })
      .catch(() => {});
  }, [token, user?.id, user?.role, updateShopName]);

  const login = async (username: string, password: string) => {
    const res = await apiRequest<{
      token: string;
      userId: string;
      name: string;
      username: string;
      role: UserRole;
      shopId?: string;
      shopName?: string;
    }>('/auth/login', {
      method: 'POST',
      body: { username, password },
    });

    const userObj: User = {
      id: res.userId,
      shopId: res.shopId,
      name: res.name,
      username: res.username,
      role: res.role,
      isActive: true,
      createdAt: new Date().toISOString(),
    };

    setToken(res.token);
    setUser(userObj);
    setShopName(res.shopName || null);
    setShopId(res.shopId || null);

    localStorage.setItem('shopsmart_token', res.token);
    localStorage.setItem('shopsmart_user', JSON.stringify(userObj));
    if (res.shopName) localStorage.setItem('shopsmart_shop_name', res.shopName);
    if (res.shopId) localStorage.setItem('shopsmart_shop_id', res.shopId);
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        shopName,
        shopId,
        isAuthenticated: !!token && !!user,
        login,
        logout,
        updateShopName,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

