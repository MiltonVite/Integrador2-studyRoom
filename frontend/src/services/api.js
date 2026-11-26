/**
 * SERVICIO CENTRALIZADO DE API REST
 * Conexión completa entre Frontend React (UTP) y Backend FastAPI
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem('studyroom_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorDetail = `Error HTTP ${response.status}`;
    try {
      const errJson = await response.json();
      if (errJson.detail) {
        errorDetail = typeof errJson.detail === 'string' ? errJson.detail : JSON.stringify(errJson.detail);
      }
    } catch (_) {}
    throw new Error(errorDetail);
  }

  // Handle empty responses
  const text = await response.text();
  return text ? JSON.parse(text) : {};
}

export const api = {
  // 1. AUTENTICACIÓN
  auth: {
    login: async (identificador, contrasena) => {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identificador, contrasena }),
      });
      if (data.access_token) {
        localStorage.setItem('studyroom_token', data.access_token);
      }
      return data;
    },
    getMe: async () => {
      return apiFetch('/auth/me');
    },
    logout: () => {
      localStorage.removeItem('studyroom_token');
    },
  },

  // 2. SALAS & INFRAESTRUCTURA
  rooms: {
    list: async () => apiFetch('/rooms'),
    get: async (id) => apiFetch(`/rooms/${id}`),
    catalogs: async () => apiFetch('/rooms/catalogs'),
    release: async (id, motivo = 'SALIDA_MANUAL', asignarEspera = true) => {
      return apiFetch(`/rooms/${id}/release`, {
        method: 'POST',
        body: JSON.stringify({ motivo, asignar_espera: asignarEspera }),
      });
    },
    updateStatus: async (id, estadoCodigo) => {
      return apiFetch(`/rooms/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ estado_codigo: estadoCodigo }),
      });
    },
  },

  // 3. RESERVAS
  reservations: {
    list: async (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return apiFetch(`/reservations${query ? `?${query}` : ''}`);
    },
    create: async (resData) => {
      return apiFetch('/reservations', {
        method: 'POST',
        body: JSON.stringify(resData),
      });
    },
    get: async (id) => apiFetch(`/reservations/${id}`),
    checkIn: async (id) => apiFetch(`/reservations/${id}/check-in`, { method: 'POST' }),
    finish: async (id) => apiFetch(`/reservations/${id}/finish`, { method: 'POST' }),
    cancel: async (id, motivo = 'Cancelación voluntaria') => {
      return apiFetch(`/reservations/${id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ motivo }),
      });
    },
    addMember: async (id, codigoEstudiante) => {
      return apiFetch(`/reservations/${id}/members`, {
        method: 'POST',
        body: JSON.stringify({ codigo_estudiante: codigoEstudiante }),
      });
    },
  },

  // 4. LISTA DE ESPERA
  waitingList: {
    list: async (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return apiFetch(`/waiting-list${query ? `?${query}` : ''}`);
    },
    create: async (data) => {
      return apiFetch('/waiting-list', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    assign: async (id, salaId, duracionMinutos = 60) => {
      return apiFetch(`/waiting-list/${id}/assign`, {
        method: 'POST',
        body: JSON.stringify({ sala_id: salaId, duracion_minutos: duracionMinutos }),
      });
    },
    cancel: async (id) => {
      return apiFetch(`/waiting-list/${id}/cancel`, { method: 'POST' });
    },
  },

  // 5. USUARIOS & DIRECTIORIO
  users: {
    list: async (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return apiFetch(`/users${query ? `?${query}` : ''}`);
    },
    create: async (userData) => {
      return apiFetch('/users', {
        method: 'POST',
        body: JSON.stringify(userData),
      });
    },
    get: async (id) => apiFetch(`/users/${id}`),
    update: async (id, userData) => {
      return apiFetch(`/users/${id}`, {
        method: 'PUT',
        body: JSON.stringify(userData),
      });
    },
    toggleStatus: async (id) => {
      return apiFetch(`/users/${id}/toggle-status`, { method: 'PATCH' });
    },
    delete: async (id) => {
      return apiFetch(`/users/${id}`, { method: 'DELETE' });
    },
    roles: async () => apiFetch('/users/roles/all'),
  },

  // 6. ALERTAS E INCIDENCIAS
  alerts: {
    list: async (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return apiFetch(`/alerts${query ? `?${query}` : ''}`);
    },
    create: async (alertData) => {
      return apiFetch('/alerts', {
        method: 'POST',
        body: JSON.stringify(alertData),
      });
    },
    resolve: async (id, accion = 'CONFIRMAR_LIBERACION', motivo = 'Atendido por supervisor') => {
      return apiFetch(`/alerts/${id}/resolve`, {
        method: 'PATCH',
        body: JSON.stringify({ accion, motivo }),
      });
    },
    discard: async (id) => {
      return apiFetch(`/alerts/${id}/discard`, { method: 'PATCH' });
    },
  },

  // 7. CONFIGURACIÓN Y REGLAS
  settings: {
    getAll: async () => apiFetch('/settings'),
    update: async (configs) => {
      return apiFetch('/settings', {
        method: 'PUT',
        body: JSON.stringify({ configs }),
      });
    },
  },

  // 8. DASHBOARD & MÉTRICAS
  dashboard: {
    getMetrics: async () => apiFetch('/dashboard/metrics'),
  },

  // 9. SIMULADOR & INTEGRACIONES
  simulator: {
    triggerEvent: async (tipoEvento, salaId = 5, datos = {}) => {
      return apiFetch('/integrations/simulator/event', {
        method: 'POST',
        body: JSON.stringify({ tipo_evento: tipoEvento, sala_id: salaId, datos }),
      });
    },
  },
};

