import axios from 'axios';
import { notifyRealtimeMutation } from './realtime';

// Base URL apuntando al backend en Vercel (normaliza automáticamente si se pone con o sin /api al final)
const rawEnvUrl = (process.env.NEXT_PUBLIC_API_URL || 'https://back-interntrack.vercel.app/api').trim().replace(/\/+$/, '');
const API_URL = rawEnvUrl.endsWith('/api') ? rawEnvUrl : `${rawEnvUrl}/api`;
const LOCAL_FALLBACK_API_URL = 'http://localhost:3000/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor para inyectar token JWT automáticamente
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Interceptor para manejo de errores de autenticación y fallback automático entre Vercel y Localhost
api.interceptors.response.use(
  (response) => {
    const method = response.config?.method?.toLowerCase();
    if (method && ['post', 'put', 'delete', 'patch'].includes(method)) {
      notifyRealtimeMutation();
    }
    return response;
  },
  async (error) => {
    const config = error.config as any;

    // Si falla la red contra Vercel y estamos corriendo en localhost, reintentar contra http://localhost:3000/api
    if (
      config &&
      !config._retriedFallback &&
      (!error.response || error.response.status >= 502) &&
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
      config.baseURL !== LOCAL_FALLBACK_API_URL
    ) {
      config._retriedFallback = true;
      config.baseURL = LOCAL_FALLBACK_API_URL;
      try {
        return await api.request(config);
      } catch {
        // Si tampoco está encendido el servidor local, continuar con el flujo normal de catch
      }
    }

    if (error.response?.status === 401 && typeof window !== 'undefined') {
      // Token inválido o expirado
      if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/register')) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// ==========================================
// 1. AUTENTICACIÓN (/api/auth)
// ==========================================
export const authApi = {
  login: async (credentials: { email: string; password: string }) => {
    const res = await api.post('/auth/login', credentials);
    if (res.data.token && typeof window !== 'undefined') {
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
    }
    return res.data;
  },

  registerPracticante: async (data: {
    invitation_code: string;
    full_name: string;
    email: string;
    password: string;
    matricula: string;
    university: string;
  }) => {
    const res = await api.post('/auth/register-practicante', data);
    return res.data;
  },

  getMe: async () => {
    const res = await api.get('/auth/me');
    return res.data;
  },

  seedAdmin: async () => {
    const res = await api.post('/auth/seed-admin');
    return res.data;
  },

  logout: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
  },

  getCurrentUser: () => {
    if (typeof window !== 'undefined') {
      const user = localStorage.getItem('user');
      return user ? JSON.parse(user) : null;
    }
    return null;
  },
};

// ==========================================
// 2. USUARIOS (/api/users)
// ==========================================
export const usersApi = {
  getAll: async (params?: { role?: string; area_id?: string; search?: string; is_active?: boolean }) => {
    const res = await api.get('/users', { params });
    return res.data;
  },

  getById: async (id: string) => {
    const res = await api.get(`/users/${id}`);
    return res.data;
  },

  getProgress: async (id: string) => {
    const res = await api.get(`/users/${id}/progress`);
    return res.data;
  },

  create: async (data: {
    full_name: string;
    email: string;
    password: string;
    role: 'ADMIN' | 'PRACTICANTE';
    area_id?: string;
    matricula?: string;
    university?: string;
    total_hours_required?: number;
    avatar_url?: string;
  }) => {
    const res = await api.post('/users', data);
    return res.data;
  },

  update: async (id: string, data: any) => {
    const res = await api.put(`/users/${id}`, data);
    return res.data;
  },

  delete: async (id: string, permanent?: boolean) => {
    const res = await api.delete(`/users/${id}`, { params: { permanent } });
    return res.data;
  },
};

// ==========================================
// 3. ÁREAS DEPARTAMENTALES (/api/department-areas)
// ==========================================
export const areasApi = {
  getAll: async () => {
    const res = await api.get('/department-areas');
    return res.data;
  },

  getById: async (id: string) => {
    const res = await api.get(`/department-areas/${id}`);
    return res.data;
  },

  create: async (data: { name: string; career: string }) => {
    const res = await api.post('/department-areas', data);
    return res.data;
  },

  update: async (id: string, data: { name?: string; career?: string }) => {
    const res = await api.put(`/department-areas/${id}`, data);
    return res.data;
  },

  delete: async (id: string) => {
    const res = await api.delete(`/department-areas/${id}`);
    return res.data;
  },
};

// ==========================================
// 4. CONFIGURACIÓN EMPRESARIAL & QR (/api/company-settings)
// ==========================================
export const settingsApi = {
  get: async () => {
    const res = await api.get('/company-settings');
    return res.data;
  },

  update: async (data: {
    company_name?: string;
    official_check_in?: string;
    tolerance_minutes?: number;
    official_check_out?: string;
    total_hours_required?: number;
    standard_daily_hours?: number;
    work_days_per_week?: number;
    enable_ninety_percent_alert?: boolean;
    company_address?: string;
    latitude?: number;
    longitude?: number;
    enable_geofence?: boolean;
    geofence_radius_meters?: number;
    qr_mode?: 'DINAMICO' | 'ESTATICO';
    qr_static_token?: string;
  }) => {
    const res = await api.put('/company-settings', data);
    return res.data;
  },

  refreshQr: async () => {
    const res = await api.post('/company-settings/refresh-qr');
    return res.data;
  },
};

// ==========================================
// 5. ASISTENCIAS Y GPS (/api/attendance)
// ==========================================
export const attendanceApi = {
  getAll: async (params?: { practicante_id?: string; status?: string; from_date?: string; to_date?: string }) => {
    const res = await api.get('/attendance', { params });
    return res.data;
  },

  getToday: async () => {
    const res = await api.get('/attendance/today');
    return res.data;
  },

  getById: async (id: string) => {
    const res = await api.get(`/attendance/${id}`);
    return res.data;
  },

  checkIn: async (data: { latitude: number; longitude: number; bitacora?: string; qr_token: string }) => {
    const res = await api.post('/attendance/check-in', data);
    return res.data;
  },

  checkOut: async (data: { bitacora?: string }) => {
    const res = await api.post('/attendance/check-out', data);
    return res.data;
  },

  manual: async (data: {
    practicante_id: string;
    date: string;
    check_in: string;
    check_out?: string;
    bitacora?: string;
    hours_calculated?: number;
    status?: string;
  }) => {
    const res = await api.post('/attendance/manual', data);
    return res.data;
  },

  update: async (id: string, data: any) => {
    const res = await api.put(`/attendance/${id}`, data);
    return res.data;
  },

  review: async (id: string, data: { status: 'APROBADO' | 'DESAPROBADO'; hours_calculated?: number }) => {
    const res = await api.put(`/attendance/${id}/review`, data);
    return res.data;
  },

  delete: async (id: string) => {
    const res = await api.delete(`/attendance/${id}`);
    return res.data;
  },
};

// ==========================================
// 6. JUSTIFICANTES (/api/justifications)
// ==========================================
export const justificationsApi = {
  getAll: async (params?: { status?: string; type?: string; practicante_id?: string }) => {
    const res = await api.get('/justifications', { params });
    return res.data;
  },

  getById: async (id: string) => {
    const res = await api.get(`/justifications/${id}`);
    return res.data;
  },

  create: async (data: {
    date: string;
    type: 'RETARDO' | 'FALTA';
    reason: string;
    document_url?: string;
    attendance_record_id?: string;
  }) => {
    const res = await api.post('/justifications', data);
    return res.data;
  },

  update: async (id: string, data: any) => {
    const res = await api.put(`/justifications/${id}`, data);
    return res.data;
  },

  review: async (id: string, data: { status: 'APROBADO' | 'RECHAZADO' }) => {
    const res = await api.put(`/justifications/${id}/review`, data);
    return res.data;
  },

  delete: async (id: string) => {
    const res = await api.delete(`/justifications/${id}`);
    return res.data;
  },
};

// ==========================================
// 7. CÓDIGOS DE INVITACIÓN (/api/invitation-codes)
// ==========================================
export const invitationsApi = {
  validate: async (code: string) => {
    const res = await api.get(`/invitation-codes/validate/${code}`);
    return res.data;
  },

  getAll: async () => {
    const res = await api.get('/invitation-codes');
    return res.data;
  },

  getById: async (id: string) => {
    const res = await api.get(`/invitation-codes/${id}`);
    return res.data;
  },

  create: async (data: { area_id: string; code?: string }) => {
    const res = await api.post('/invitation-codes', data);
    return res.data;
  },

  update: async (id: string, data: { status: 'DISPONIBLE' | 'REVOCADO' }) => {
    const res = await api.put(`/invitation-codes/${id}`, data);
    return res.data;
  },

  delete: async (id: string) => {
    const res = await api.delete(`/invitation-codes/${id}`);
    return res.data;
  },
};

// ==========================================
// 8. ASIGNACIONES DE REPORTES (/api/report-assignments)
// ==========================================
export const assignmentsApi = {
  getAll: async () => {
    const res = await api.get('/report-assignments');
    return res.data;
  },

  getById: async (id: string) => {
    const res = await api.get(`/report-assignments/${id}`);
    return res.data;
  },

  create: async (data: {
    title: string;
    description?: string;
    period_type: 'SEMANAL' | 'QUINCENAL' | 'MENSUAL' | 'FINAL';
    due_date: string;
    target_area_id?: string | null;
  }) => {
    const res = await api.post('/report-assignments', data);
    return res.data;
  },

  update: async (id: string, data: any) => {
    const res = await api.put(`/report-assignments/${id}`, data);
    return res.data;
  },

  delete: async (id: string) => {
    const res = await api.delete(`/report-assignments/${id}`);
    return res.data;
  },
};

// ==========================================
// 9. ENTREGAS DE REPORTES (/api/reports)
// ==========================================
export const reportsApi = {
  getAll: async () => {
    const res = await api.get('/reports');
    return res.data;
  },

  getById: async (id: string) => {
    const res = await api.get(`/reports/${id}`);
    return res.data;
  },

  submit: async (data: {
    assignment_id?: string;
    title: string;
    file_url: string;
    file_size?: string;
  }) => {
    const res = await api.post('/reports', data);
    return res.data;
  },

  update: async (id: string, data: any) => {
    const res = await api.put(`/reports/${id}`, data);
    return res.data;
  },

  review: async (id: string, data: { status: 'REVISADO' }) => {
    const res = await api.put(`/reports/${id}/review`, data);
    return res.data;
  },

  delete: async (id: string) => {
    const res = await api.delete(`/reports/${id}`);
    return res.data;
  },
};

// ==========================================
// 10. DASHBOARD Y ESTADÍSTICAS (/api/dashboard)
// ==========================================
export const dashboardApi = {
  getStats: async () => {
    const res = await api.get('/dashboard/stats');
    return res.data;
  },

  getProgress: async () => {
    const res = await api.get('/dashboard/progress');
    return res.data;
  },
};

// ==========================================
// 11. SUBIDA DE ARCHIVOS REALES (/api/upload)
// ==========================================
export const uploadApi = {
  upload: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post('/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data;
  },
};
