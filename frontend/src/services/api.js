import axios from 'axios';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cd_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      const path = window.location.pathname;
      if (path !== '/login' && path !== '/register') {
        localStorage.removeItem('cd_token');
        localStorage.removeItem('cd_user');
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  register: (payload) => api.post('/api/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/api/auth/login', payload).then((r) => r.data),
  me: () => api.get('/api/auth/me').then((r) => r.data),
  updateMe: (payload) => api.patch('/api/auth/me', payload).then((r) => r.data),
};

export const configApi = {
  get: () => api.get('/api/config').then((r) => r.data),
  health: () => api.get('/health').then((r) => r.data),
};

export const tenantApi = {
  list: () => api.get('/api/tenants').then((r) => r.data),
  create: (payload) => api.post('/api/tenants', payload).then((r) => r.data),
  get: (id) => api.get(`/api/tenants/${id}`).then((r) => r.data),
  update: (id, payload) => api.patch(`/api/tenants/${id}`, payload).then((r) => r.data),
  delete: (id) => api.delete(`/api/tenants/${id}`).then((r) => r.data),
  join: (code) => api.post('/api/tenants/join', { code }).then((r) => r.data),
  members: (id) => api.get(`/api/tenants/${id}/members`).then((r) => r.data),
  removeMember: (id, userId) => api.delete(`/api/tenants/${id}/members/${userId}`).then((r) => r.data),
  updateMemberRole: (id, userId, role) =>
    api.patch(`/api/tenants/${id}/members/${userId}`, { role }).then((r) => r.data),
  invitations: (id) => api.get(`/api/tenants/${id}/invitations`).then((r) => r.data),
  createInvitation: (id, payload = {}) =>
    api.post(`/api/tenants/${id}/invitations`, payload).then((r) => r.data),
  revokeInvitation: (id, inviteId) =>
    api.delete(`/api/tenants/${id}/invitations/${inviteId}`).then((r) => r.data),
  usage: (id) => api.get(`/api/tenants/${id}/usage`).then((r) => r.data),
  activity: (id, params = {}) =>
    api.get(`/api/tenants/${id}/activity`, { params }).then((r) => r.data),
  analytics: (id) => api.get(`/api/tenants/${id}/analytics`).then((r) => r.data),
  shares: (id) => api.get(`/api/tenants/${id}/shares`).then((r) => r.data),
};

export const fileApi = {
  list: (params) => api.get('/api/files', { params }).then((r) => r.data),
  get: (id) => api.get(`/api/files/${id}`).then((r) => r.data),
  upload: (tenantId, file, onUploadProgress) => {
    const formData = new FormData();
    formData.append('tenantId', tenantId);
    formData.append('file', file);
    return api
      .post('/api/files', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress,
        timeout: 60000,
      })
      .then((r) => r.data);
  },
  download: (id, params = {}) =>
    api.get(`/api/files/${id}/download`, { params }).then((r) => r.data),
  delete: (id) => api.delete(`/api/files/${id}`).then((r) => r.data),
  versions: (id) => api.get(`/api/files/${id}/versions`).then((r) => r.data),
  restore: (id, versionId) =>
    api.post(`/api/files/${id}/restore/${versionId}`).then((r) => r.data),
  share: (id) => api.post(`/api/files/${id}/share`).then((r) => r.data),
  revokeShare: (shareId) => api.delete(`/api/shares/${shareId}`).then((r) => r.data),
};
