import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi, tenantApi, configApi } from '../services/api';
import { FIXED_CONFIG } from '../utils/constants';

const AuthContext = createContext(null);

const DEMO_USER = Object.freeze({
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Demo Evaluator',
  email: 'demo@campusdrive.local',
  avatarColor: '#1d36d8',
  isDemo: true,
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('cd_user');
      return saved ? JSON.parse(saved) : DEMO_USER;
    } catch {
      return DEMO_USER;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('cd_token'));
  const [loading, setLoading] = useState(true);
  const [tenants, setTenants] = useState([]);
  const [activeTenantId, setActiveTenantId] = useState(() =>
    localStorage.getItem('cd_active_tenant')
  );
  const [appConfig, setAppConfig] = useState({ ...FIXED_CONFIG, demoMode: true });

  const activeTenant = tenants.find((t) => t.id === activeTenantId) || tenants[0] || null;

  const selectTenant = useCallback((id) => {
    setActiveTenantId(id);
    if (id) localStorage.setItem('cd_active_tenant', id);
    else localStorage.removeItem('cd_active_tenant');
  }, []);

  const refreshTenants = useCallback(async () => {
    const data = await tenantApi.list();
    const list = data.tenants || [];
    setTenants(list);
    setActiveTenantId((prev) => {
      if (prev && list.some((t) => t.id === prev)) return prev;
      const fallback = list[0]?.id || null;
      if (fallback) localStorage.setItem('cd_active_tenant', fallback);
      else localStorage.removeItem('cd_active_tenant');
      return fallback;
    });
    return list;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('cd_token');
    localStorage.removeItem('cd_user');
    localStorage.removeItem('cd_active_tenant');
    setToken(null);
    setUser(DEMO_USER);
  }, []);

  useEffect(() => {
    configApi
      .get()
      .then((cfg) => setAppConfig((prev) => ({ ...prev, ...cfg })))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const [{ user: me }, tenantData] = await Promise.all([
          authApi.me(),
          tenantApi.list(),
        ]);
        if (!active) return;
        const resolvedUser = me || DEMO_USER;
        setUser(resolvedUser);
        localStorage.setItem('cd_user', JSON.stringify(resolvedUser));
        const list = tenantData.tenants || [];
        setTenants(list);
        const savedTenant = localStorage.getItem('cd_active_tenant');
        const nextId =
          savedTenant && list.some((t) => t.id === savedTenant)
            ? savedTenant
            : list[0]?.id || null;
        setActiveTenantId(nextId);
        if (nextId) localStorage.setItem('cd_active_tenant', nextId);
      } catch {
        if (active) {
          localStorage.removeItem('cd_token');
          setToken(null);
          setUser(DEMO_USER);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, [token]);

  const login = useCallback(async (credentials) => {
    const data = await authApi.login(credentials);
    localStorage.setItem('cd_token', data.token);
    localStorage.setItem('cd_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    const tenantData = await tenantApi.list();
    const list = tenantData.tenants || [];
    setTenants(list);
    if (list[0]) {
      setActiveTenantId(list[0].id);
      localStorage.setItem('cd_active_tenant', list[0].id);
    }
    return data;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await authApi.register(payload);
    localStorage.setItem('cd_token', data.token);
    localStorage.setItem('cd_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    setTenants([]);
    setActiveTenantId(null);
    return data;
  }, []);

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser);
    localStorage.setItem('cd_user', JSON.stringify(nextUser));
  }, []);

  const updateTenantQuota = useCallback((tenantId, quota) => {
    if (!quota) return;
    setTenants((prev) =>
      prev.map((t) =>
        t.id === tenantId
          ? {
              ...t,
              usedBytes: quota.usedBytes,
              remainingBytes: quota.remainingBytes,
              usagePercent: quota.usagePercent,
              quotaBytes: quota.quotaBytes,
            }
          : t
      )
    );
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        tenants,
        activeTenant,
        activeTenantId: activeTenant?.id || null,
        appConfig,
        isAuthenticated: true,
        isDemoMode: Boolean(user?.isDemo ?? appConfig?.demoMode ?? true),
        login,
        register,
        logout,
        selectTenant,
        refreshTenants,
        updateUser,
        updateTenantQuota,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
