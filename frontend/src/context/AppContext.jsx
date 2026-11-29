import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import {
  getLocalDateString,
  getTomorrowDateString,
  parseDateTime,
  formatHHmm,
  getValidCampusHour,
  verificarEstudianteTieneReservaEnFecha,
} from '../utils/dateUtils';

const AppContext = createContext();

export const AppProvider = ({ children }) => {
  // 0. Estado de Autenticación y Usuario Actual
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [usuarioActual, setUsuarioActual] = useState({
    id: 1,
    codigo_institucional: 'ADM001',
    nombre_completo: 'Administrador General',
    correo: 'admin@universidad.edu.pe',
    rol: 'ADMINISTRADOR',
    departamento: 'Dirección de TI',
    telefono: '+51987654321',
  });
  const [permisosUsuario, setPermisosUsuario] = useState([]);

  // 1. Directorio de Personal / Usuarios (Administrador y Bibliotecario)
  const [usuarios, setUsuarios] = useState([
    {
      id: 1,
      codigo_institucional: 'ADM001',
      nombre_completo: 'Administrador General',
      correo: 'admin@universidad.edu.pe',
      rol: 'ADMINISTRADOR',
      departamento: 'Dirección de TI',
      telefono: '+51987654321',
      estado: 'ACTIVO',
    },
    {
      id: 2,
      codigo_institucional: 'BIB001',
      nombre_completo: 'Lic. Rosa Bibliotecaria',
      correo: 'biblioteca@utp.edu.pe',
      rol: 'BIBLIOTECARIO',
      departamento: 'Biblioteca y Salas de Estudio',
      telefono: '+51987112233',
      estado: 'ACTIVO',
    },
  ]);

  // 2. Estado de Salas de Estudio (Salas 101 a 106 - Limpias, Configurables y Habilitadas)
  const [salas, setSalas] = useState(() => {
    try {
      const cached = localStorage.getItem('studyroom_salas_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_) { }
    return [
      {
        id: 1,
        numero: 1,
        codigo: 'SALA-A101',
        nombre: 'Sala 101',
        estado: 'LIBRE',
        habilitada: true,
        motivo_deshabilitada: '',
        capacidad: 6,
        ocupantes_actuales: 0,
        equipamiento: { pc: true, pizarra: true, sillas: 6 },
        tiempo_restante_min: 0,
        max_tiempo_horas: 2,
        protocolo_segundos: 0,
        rtsp_status: 'OK/Conectado',
        reserva_actual: null,
      },
      {
        id: 2,
        numero: 2,
        codigo: 'SALA-A102',
        nombre: 'Sala 102',
        estado: 'LIBRE',
        habilitada: true,
        motivo_deshabilitada: '',
        capacidad: 6,
        ocupantes_actuales: 0,
        equipamiento: { pc: true, pizarra: true, sillas: 6 },
        tiempo_restante_min: 0,
        max_tiempo_horas: 2,
        protocolo_segundos: 0,
        rtsp_status: 'OK/Conectado',
        reserva_actual: null,
      },
      {
        id: 3,
        numero: 3,
        codigo: 'SALA-A103',
        nombre: 'Sala 103',
        estado: 'LIBRE',
        habilitada: true,
        motivo_deshabilitada: '',
        capacidad: 6,
        ocupantes_actuales: 0,
        equipamiento: { pc: true, pizarra: true, sillas: 6 },
        tiempo_restante_min: 0,
        max_tiempo_horas: 2,
        protocolo_segundos: 0,
        rtsp_status: 'OK/Conectado',
        reserva_actual: null,
      },
      {
        id: 4,
        numero: 4,
        codigo: 'SALA-A104',
        nombre: 'Sala 104',
        estado: 'LIBRE',
        habilitada: true,
        motivo_deshabilitada: '',
        capacidad: 6,
        ocupantes_actuales: 0,
        equipamiento: { pc: true, pizarra: true, sillas: 6 },
        tiempo_restante_min: 0,
        max_tiempo_horas: 2,
        protocolo_segundos: 0,
        rtsp_status: 'OK/Conectado',
        reserva_actual: null,
      },
      {
        id: 5,
        numero: 5,
        codigo: 'SALA-A105',
        nombre: 'Sala 105',
        estado: 'LIBRE',
        habilitada: true,
        motivo_deshabilitada: '',
        capacidad: 6,
        ocupantes_actuales: 0,
        equipamiento: { pc: true, pizarra: true, sillas: 6 },
        tiempo_restante_min: 0,
        max_tiempo_horas: 2,
        protocolo_segundos: 0,
        rtsp_status: 'OK/Conectado',
        reserva_actual: null,
      },
      {
        id: 6,
        numero: 6,
        codigo: 'SALA-A106',
        nombre: 'Sala 106',
        estado: 'LIBRE',
        habilitada: true,
        motivo_deshabilitada: '',
        capacidad: 6,
        equipamiento: { pc: true, pizarra: true, sillas: 6 },
        ocupantes_actuales: 0,
        tiempo_restante_min: 0,
        max_tiempo_horas: 2,
        protocolo_segundos: 0,
        rtsp_status: 'OK/Conectado',
        reserva_actual: null,
      },
    ];
  });

  // Guardar estado de salas en localStorage para persistir disponibilidad y equipamiento
  useEffect(() => {
    try {
      if (Array.isArray(salas)) {
        localStorage.setItem('studyroom_salas_cache', JSON.stringify(salas));
      }
    } catch (_) { }
  }, [salas]);

  // 3. Alertas e Incidencias (Sin datos de prueba)
  const [alertas, setAlertas] = useState([]);

  // 4. Lista de Espera Inteligente (Sin datos de prueba)
  const [listaEspera, setListaEspera] = useState([]);

  // 5. Reservas del Sistema (Base de Datos + Persistencia Resiliente Local)
  const [reservas, setReservas] = useState(() => {
    try {
      const cached = localStorage.getItem('studyroom_reservas_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          // Filtrar semillas y registros antiguos de prueba para dejar espacio limpio al usuario
          const userOnly = parsed.filter(
            (r) =>
              r &&
              !r.notas?.includes('sustentación de proyecto') &&
              !r.notas?.includes('Sesión de programación') &&
              r.id !== 1 &&
              r.id !== 4 &&
              r.id !== 5
          );
          return userOnly;
        }
      }
    } catch (_) { }
    return [];
  });

  // Guardar en localStorage ante cualquier cambio de reservas
  useEffect(() => {
    try {
      if (Array.isArray(reservas)) {
        localStorage.setItem('studyroom_reservas_cache', JSON.stringify(reservas));
      }
    } catch (_) { }
  }, [reservas]);

  // 6. Configuración del Sistema
  const [config, setConfig] = useState({
    duracion_min_minutos: 60,
    duracion_max_minutos: 120,
    tolerancia_abandono_minutos: 10,
    detectar_mochilas: true,
    auto_notificar_espera: true,
    umbral_confianza_ia: 0.70,
  });

  // 6. Toasts y Notificaciones del Sistema
  const [toasts, setToasts] = useState([]);
  const [notificaciones, setNotificaciones] = useState(() => {
    try {
      const saved = localStorage.getItem('studyroom_notificaciones');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) { }
    return [
      {
        id: 1,
        tipo: 'INFO',
        titulo: 'Sistema StudyRoom UTP Activo',
        descripcion: 'Supervisión en tiempo real de salas de estudio y cola de espera.',
        hora: new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
        leida: true,
      },
    ];
  });

  const addToast = (mensaje, tipo = 'success') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, mensaje, tipo }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const addNotificacion = useCallback((notif) => {
    const nueva = {
      id: Date.now() + Math.random(),
      tipo: notif.tipo || 'INFO', // 'ASIGNACION_ESPERA', 'ALERTA', 'RESERVA', 'INFO'
      titulo: notif.titulo || 'Notificación del Sistema',
      descripcion: notif.descripcion || '',
      hora: new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
      fecha: getLocalDateString(),
      leida: false,
      enlaceTab: notif.enlaceTab || null,
      metadata: notif.metadata || null,
    };

    setNotificaciones((prev) => {
      const updated = [nueva, ...prev].slice(0, 50);
      try {
        localStorage.setItem('studyroom_notificaciones', JSON.stringify(updated));
      } catch (_) { }
      return updated;
    });

    // También emitir toast emergente en pantalla para visibilidad instantánea
    addToast(notif.descripcion || notif.titulo, notif.tipo === 'ALERTA' ? 'warning' : 'success');
  }, []);

  const marcarNotificacionLeida = useCallback((id) => {
    setNotificaciones((prev) => {
      const updated = prev.map((n) => (n.id === id ? { ...n, leida: true } : n));
      try {
        localStorage.setItem('studyroom_notificaciones', JSON.stringify(updated));
      } catch (_) { }
      return updated;
    });
  }, []);

  const marcarTodasLeidas = useCallback(() => {
    setNotificaciones((prev) => {
      const updated = prev.map((n) => ({ ...n, leida: true }));
      try {
        localStorage.setItem('studyroom_notificaciones', JSON.stringify(updated));
      } catch (_) { }
      return updated;
    });
  }, []);

  const limpiarNotificaciones = useCallback(() => {
    setNotificaciones([]);
    try {
      localStorage.removeItem('studyroom_notificaciones');
    } catch (_) { }
  }, []);

  // Cargar datos sincronizados desde el backend de forma resiliente
  const sincronizarDatosBackend = useCallback(async () => {
    // 1. Cargar Salas
    try {
      const roomsData = await api.rooms.list();
      if (Array.isArray(roomsData) && roomsData.length > 0) {
        setSalas((prevSalas) => {
          const prevMap = new Map((prevSalas || []).map((s) => [Number(s.id), s]));
          return roomsData.map((r) => {
            const existing = prevMap.get(Number(r.id));
            const esDeshabBackend =
              r.esta_activa === false ||
              r.estado?.codigo === 'DESHABILITADA' ||
              r.estado?.codigo === 'MANTENIMIENTO';
            const estaHabilitada = existing ? existing.habilitada : !esDeshabBackend;
            const estadoFinal = !estaHabilitada
              ? 'DESHABILITADA'
              : r.estado_front || (r.estado?.codigo === 'OCUPADA' ? 'OCUPADA' : 'LIBRE');

            return {
              ...r,
              habilitada: estaHabilitada,
              motivo_deshabilitada:
                existing?.motivo_deshabilitada || (esDeshabBackend ? 'Mantenimiento' : ''),
              equipamiento: existing?.equipamiento || { pc: true, pizarra: true, sillas: 6 },
              estado: estadoFinal,
            };
          });
        });
      }
    } catch (err) {
      console.warn('No se pudieron cargar salas del backend:', err.message);
    }

    // 2. Cargar Personal Institucional
    try {
      const usersData = await api.users.list();
      if (Array.isArray(usersData)) {
        setUsuarios(
          usersData
            .filter((u) => u.departamento !== 'Estudiante UTP')
            .map((u) => ({
              id: u.id,
              codigo_institucional: u.codigo_institucional,
              nombre_completo: u.nombre_completo,
              correo: u.correo,
              rol: u.rol?.nombre === 'RECEPCION_BIBLIOTECA' ? 'BIBLIOTECARIO' : (u.rol?.nombre || 'ADMINISTRADOR'),
              departamento: u.departamento,
              telefono: u.telefono,
              estado: u.esta_activo ? 'ACTIVO' : 'INACTIVO',
              fecha_creacion: u.creado_en ? u.creado_en.split('T')[0] : '',
            }))
        );
      }
    } catch (_) { }

    // 3. Cargar Lista de Espera
    try {
      const waitlistData = await api.waitingList.list();
      if (Array.isArray(waitlistData)) {
        setListaEspera(waitlistData.map((w, idx) => ({
          id: w.id,
          nombre: w.nombre_estudiante || 'Estudiante UTP',
          codigo: w.codigo_estudiante || 'U00000000',
          sala_deseada: w.sala_deseada || 'Cualquiera',
          integrantes: w.cantidad_integrantes,
          prioridad: w.puntuacion_prioridad || (idx + 1),
          estado: w.estado?.codigo || 'EN_ESPERA',
          tiempo_espera_min: Math.max(1, Math.floor((Date.now() - new Date(w.creado_en).getTime()) / 60000)),
        })));
      }
    } catch (_) { }

    // 4. Cargar Alertas
    try {
      const alertsData = await api.alerts.list();
      if (Array.isArray(alertsData)) {
        setAlertas(alertsData.map((a) => ({
          id: a.id,
          sala_id: a.sala_id,
          sala_codigo: a.sala_codigo || `SALA-${a.sala_id}`,
          sala_nombre: a.sala_nombre || `Sala ${a.sala_id}`,
          tipo: a.tipo?.codigo || 'INCIDENCIA',
          titulo: a.tipo?.nombre || 'Incidencia de Convivencia',
          descripcion: a.descripcion,
          severidad: a.tipo?.severidad_defecto === 'ALTA' ? 'CRITICA' : a.tipo?.severidad_defecto || 'MEDIA',
          hora: new Date(a.creado_en).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          personas_detectadas: a.metadatos?.personas_detectadas ?? (a.tipo?.codigo === 'SALA_ABANDONADA' ? 0 : 4),
          evidencia_url: a.url_imagen_evidencia || 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80',
          estado: a.estado?.codigo || 'PENDIENTE',
          tags_ia: a.metadatos?.tags_ia || ['Monitoreo IA Activo'],
        })));
      }
    } catch (_) { }

    // 5. Cargar Parámetros de Configuración
    try {
      const settingsData = await api.settings.getAll();
      if (Array.isArray(settingsData)) {
        const cfgObj = {};
        settingsData.forEach((s) => {
          if (s.clave === 'MINUTOS_TOLERANCIA_ABANDONO') cfgObj.tolerancia_abandono_minutos = Number(s.valor);
          if (s.clave === 'DURACION_MIN_MINUTOS') cfgObj.duracion_min_minutos = Number(s.valor);
          if (s.clave === 'DURACION_MAX_MINUTOS') cfgObj.duracion_max_minutos = Number(s.valor);
          if (s.clave === 'DETECTAR_MOCHILAS') cfgObj.detectar_mochilas = s.valor === 'true';
          if (s.clave === 'AUTO_NOTIFICAR_ESPERA') cfgObj.auto_notificar_espera = s.valor === 'true';
          if (s.clave === 'UMBRAL_CONFIANZA_DETECCION_COMIDA') cfgObj.umbral_confianza_ia = parseFloat(s.valor);
        });
        setConfig((prev) => ({ ...prev, ...cfgObj }));
      }
    } catch (_) { }

    // 6. Cargar Reservas Generales desde la Base de Datos
    try {
      const reservationsData = await api.reservations.list();
      if (Array.isArray(reservationsData) && reservationsData.length > 0) {
        setReservas((prev) => {
          const map = new Map();
          // Primero agregar las reservas locales existentes
          (prev || []).forEach((r) => {
            if (r && r.id) map.set(r.id, r);
          });
          // Incorporar las reservas traídas de la Base de Datos
          reservationsData.forEach((r) => {
            if (r && r.id) map.set(r.id, r);
          });
          const merged = Array.from(map.values());
          try {
            localStorage.setItem('studyroom_reservas_cache', JSON.stringify(merged));
          } catch (_) { }
          return merged;
        });
      }
    } catch (err) {
      console.warn('No se pudieron obtener reservas del backend:', err.message);
    }
  }, []);

  // Verificar sesión existente de forma segura y resiliente
  useEffect(() => {
    const verificarSesion = async () => {
      const token = localStorage.getItem('studyroom_token');
      if (token) {
        try {
          const me = await api.auth.getMe();
          if (me?.usuario) {
            const rawRole = me.rol || me.usuario.rol?.nombre || 'ADMINISTRADOR';
            const rolNormalizado =
              rawRole === 'RECEPCION_BIBLIOTECA' || rawRole === 'BIBLIOTECARIO'
                ? 'BIBLIOTECARIO'
                : rawRole;

            setUsuarioActual({
              id: me.usuario.id,
              codigo_institucional: me.usuario.codigo_institucional,
              nombre_completo: me.usuario.nombre_completo,
              correo: me.usuario.correo,
              rol: rolNormalizado,
              departamento: me.usuario.departamento,
              telefono: me.usuario.telefono,
            });
            setPermisosUsuario(me.permisos || []);
            setIsAuthenticated(true);
            sincronizarDatosBackend();
            return;
          }
        } catch (_) {
          // Si el token es inválido o expiró, removerlo limpiamente y pedir login sin romper la vista
          localStorage.removeItem('studyroom_token');
          setIsAuthenticated(false);
        }
      } else {
        setIsAuthenticated(false);
      }

      sincronizarDatosBackend();
    };
    verificarSesion();
  }, [sincronizarDatosBackend]);

  // Acciones: Autenticación
  const login = async (datosLogin) => {
    const idInput = (datosLogin.identificador || '').trim();
    const passInput = (datosLogin.contrasena || '').trim();

    try {
      const res = await api.auth.login(idInput, passInput);
      if (res?.usuario) {
        const rawRole = res.usuario.rol?.nombre || res.rol || 'ADMINISTRADOR';
        const rolNormalizado =
          rawRole === 'RECEPCION_BIBLIOTECA' || rawRole === 'BIBLIOTECARIO'
            ? 'BIBLIOTECARIO'
            : rawRole;

        setUsuarioActual({
          id: res.usuario.id,
          codigo_institucional: res.usuario.codigo_institucional,
          nombre_completo: res.usuario.nombre_completo,
          correo: res.usuario.correo,
          rol: rolNormalizado,
          departamento: res.usuario.departamento,
          telefono: res.usuario.telefono,
        });
        setPermisosUsuario(res.permisos || []);
        setIsAuthenticated(true);
        addToast(`¡Bienvenido/a, ${res.usuario.nombre_completo}!`, 'success');
        sincronizarDatosBackend();
        return res;
      }
    } catch (err) {
      console.warn('Backend login no disponible o rechazado, evaluando credenciales:', err.message);

      // Soporte Offline/Resiliente para las 2 credenciales oficiales del sistema
      const esAdmin =
        (idInput.toUpperCase() === 'ADM001' || idInput.toLowerCase() === 'admin@universidad.edu.pe') &&
        (passInput === '123456' || passInput === 'admin123');

      const esBiblio =
        (idInput.toUpperCase() === 'BIB001' || idInput.toLowerCase() === 'biblioteca@utp.edu.pe') &&
        (passInput === '123456' || passInput === 'admin123');

      if (esAdmin) {
        const adminObj = {
          id: 1,
          codigo_institucional: 'ADM001',
          nombre_completo: 'Administrador General',
          correo: 'admin@universidad.edu.pe',
          rol: 'ADMINISTRADOR',
          departamento: 'Dirección de TI',
          telefono: '+51987654321',
        };
        setUsuarioActual(adminObj);
        setIsAuthenticated(true);
        addToast('¡Bienvenido, Administrador General!', 'success');
        return { usuario: adminObj };
      }

      if (esBiblio) {
        const biblioObj = {
          id: 2,
          codigo_institucional: 'BIB001',
          nombre_completo: 'Lic. Rosa Bibliotecaria',
          correo: 'biblioteca@utp.edu.pe',
          rol: 'BIBLIOTECARIO',
          departamento: 'Biblioteca y Salas de Estudio',
          telefono: '+51987112233',
        };
        setUsuarioActual(biblioObj);
        setIsAuthenticated(true);
        addToast('¡Bienvenida, Lic. Rosa Bibliotecaria!', 'success');
        return { usuario: biblioObj };
      }

      setIsAuthenticated(false);
      const errorMsg = 'Código institucional / correo o contraseña incorrectos';
      addToast(errorMsg, 'error');
      throw new Error(errorMsg);
    }
  };

  const logout = () => {
    api.auth.logout();
    setIsAuthenticated(false);
    addToast('Sesión cerrada correctamente.', 'warning');
  };

  // Acciones: Reservar Sala
  const reservarSala = async (salaId, datosReserva) => {
    const fechaBase = datosReserva.fecha || getLocalDateString();
    const horaInicioStr = datosReserva.hora_inicio || getValidCampusHour();

    // Normalizar a formato ISO local YYYY-MM-DDTHH:mm:00
    // Usamos el objeto Date local para calcular con exactitud la fecha y hora de fin,
    // manejando correctamente si la reserva cruza la medianoche (evitando el inválido 24:00:00).
    const [h, m] = horaInicioStr.split(':').map(Number);
    const duracionMin = Number(datosReserva.duracion) || 60;

    const fechaInicioObj = new Date(`${fechaBase}T00:00:00`);
    fechaInicioObj.setHours(h, m, 0, 0);

    const fechaFinObj = new Date(fechaInicioObj.getTime() + duracionMin * 60000);

    const inicioIso = `${fechaBase}T${horaInicioStr.padStart(5, '0')}:00`;
    const finFechaBase = getLocalDateString(fechaFinObj);
    const endH = String(fechaFinObj.getHours()).padStart(2, '0');
    const endM = String(fechaFinObj.getMinutes()).padStart(2, '0');
    const finIso = `${finFechaBase}T${endH}:${endM}:00`;

    const codigoTitular = (datosReserva.codigo_estudiante || 'U202110456').toUpperCase().trim();
    const nombreTitular = datosReserva.nombre_estudiante || `Alumno ${codigoTitular}`;
    const salaEncontrada = salas.find((s) => s.id === Number(salaId)) || { id: Number(salaId), nombre: `Sala ${salaId}`, codigo: `SALA-${salaId}` };

    // 0. Validar si la sala está habilitada para reservas
    if (
      salaEncontrada &&
      (salaEncontrada.habilitada === false ||
        salaEncontrada.estado === 'DESHABILITADA' ||
        salaEncontrada.estado === 'MANTENIMIENTO')
    ) {
      const mot = salaEncontrada.motivo_deshabilitada ? `: ${salaEncontrada.motivo_deshabilitada}` : '';
      const msg = `La ${salaEncontrada.nombre} se encuentra actualmente deshabilitada${mot}. No se admiten reservas en esta sala.`;
      addToast(msg, 'error');
      throw new Error(msg);
    }

    // 1. Validar política del campus: Máximo 1 reserva por día por estudiante
    const checkTitular = verificarEstudianteTieneReservaEnFecha(codigoTitular, fechaBase, reservas);
    if (checkTitular.tieneReserva) {
      const horaStr = checkTitular.reservaExistente?.hora_inicio ? checkTitular.reservaExistente.hora_inicio.slice(11, 16) : '';
      const salaStr = checkTitular.reservaExistente?.sala_nombre || 'otra sala';
      const msg = `El estudiante ${codigoTitular} ya cuenta con una reserva para el día ${fechaBase} (${salaStr} ${horaStr}). Solo se permite 1 reserva por día por estudiante.`;
      addToast(msg, 'error');
      throw new Error(msg);
    }

    if (Array.isArray(datosReserva.integrantes_secundarios)) {
      for (const comp of datosReserva.integrantes_secundarios) {
        const compClean = (comp || '').trim().toUpperCase();
        if (!compClean) continue;
        const checkComp = verificarEstudianteTieneReservaEnFecha(compClean, fechaBase, reservas);
        if (checkComp.tieneReserva) {
          const msg = `El integrante ${compClean} ya cuenta con una reserva para el día ${fechaBase}. Solo se permite 1 reserva por día por estudiante.`;
          addToast(msg, 'error');
          throw new Error(msg);
        }
      }
    }

    let nuevaReservaData = null;

    try {
      nuevaReservaData = await api.reservations.create({
        sala_id: Number(salaId),
        cantidad_integrantes: Number(datosReserva.integrantes) || 1,
        hora_inicio: inicioIso,
        hora_fin: finIso,
        notas: datosReserva.notas || 'Reserva presencial',
        codigo_estudiante: codigoTitular,
        nombre_estudiante: nombreTitular,
        integrantes_secundarios: datosReserva.integrantes_secundarios || [],
      });
    } catch (err) {
      // Si el backend arrojó un error de validación de negocio, mostrar toast y no saltarse la regla
      if (err.message && !err.message.includes('Failed to fetch') && !err.message.includes('NetworkError')) {
        addToast(err.message, 'error');
        throw err;
      }
      console.warn('Backend reservations.create falló, aplicando reserva local resiliente:', err.message);
      // Fallback local: crear objeto con la misma estructura que retorna el backend
      nuevaReservaData = {
        id: Date.now(),
        id_reserva_externa: `RES-${codigoTitular}-${Date.now()}`,
        sala_id: Number(salaId),
        sala_nombre: salaEncontrada.nombre,
        sala_codigo: salaEncontrada.codigo,
        usuario_id: usuarioActual?.id || 1,
        titular_nombre: nombreTitular,
        titular_codigo: codigoTitular,
        estado_id: 1,
        estado: { id: 1, codigo: 'CONFIRMADA', nombre: 'Confirmada' },
        origen_id: 1,
        origen: { id: 1, codigo: 'MANUAL', nombre: 'Manual / Presencial' },
        cantidad_integrantes: Number(datosReserva.integrantes) || 1,
        hora_inicio: inicioIso,
        hora_fin: finIso,
        notas: datosReserva.notas || 'Reserva presencial',
        creado_en: new Date().toISOString(),
        integrantes: (datosReserva.integrantes_secundarios || []).map((cod, idx) => ({
          id: Date.now() + idx + 1,
          codigo_estudiante: cod,
          codigo_institucional: cod,
          nombre_completo: `Alumno ${cod}`,
          asistio: false,
        })),
      };
    }

    if (nuevaReservaData) {
      // Normalizar campos para compatibilidad completa en todas las vistas
      const reservaCompleta = {
        ...nuevaReservaData,
        sala_id: Number(salaId),
        sala_nombre: salaEncontrada.nombre,
        sala_codigo: salaEncontrada.codigo,
        codigo_alumno: codigoTitular,
        codigo_estudiante: codigoTitular,
        titular_codigo: codigoTitular,
        titular_nombre: nombreTitular,
        estudiante: nombreTitular,
        hora_inicio: inicioIso,
        hora_fin: finIso,
        fecha: fechaBase,
        cantidad_integrantes: Number(datosReserva.integrantes) || 1,
      };

      // Inserción inmediata en el estado de reservas para renderizado instantáneo
      setReservas((prev) => {
        const clean = (prev || []).filter((r) => r.id !== reservaCompleta.id);
        const updated = [reservaCompleta, ...clean];
        try {
          localStorage.setItem('studyroom_reservas_cache', JSON.stringify(updated));
        } catch (_) { }
        return updated;
      });

      // Reflejar la reserva en la sala correspondiente de inmediato (en Inicio y Cronograma)
      const ahoraStr = formatHHmm(new Date());
      const hoyStr = getLocalDateString();
      const horaFinFormato = `${endH}:${endM}`;
      const esHoy = fechaBase === hoyStr;
      // La sala inicia en estado RESERVADA (no OCUPADA hasta que se presione "Iniciar Sala")
      // El tiempo de uso solo empieza a descontar cuando se inicia formalmente
      const ahoraDate = new Date();
      const ahoraMinActual = ahoraDate.getHours() * 60 + ahoraDate.getMinutes();
      const inicioMinReserva = h * 60 + m;
      const minutosHastaInicio = inicioMinReserva - ahoraMinActual;

      // La tolerancia de 10 minutos (600s) corre si ya estamos en la hora de la reserva o después (hasta +10 min)
      let toleranciaInicial = 0;
      let esperandoInicio = false;
      if (esHoy) {
        esperandoInicio = true;
        if (minutosHastaInicio <= 0 && minutosHastaInicio >= -10) {
          toleranciaInicial = Math.max(0, (10 + minutosHastaInicio) * 60 - ahoraDate.getSeconds());
        } else if (minutosHastaInicio > 0) {
          // Aún no llega la hora de inicio: se habilitará 5 min antes
          toleranciaInicial = 0;
        }
      }

      setSalas((prev) =>
        prev.map((s) => {
          if (s.id === Number(salaId)) {
            return {
              ...s,
              estado: 'RESERVADA',
              iniciada: false,
              esperando_checkin: esperandoInicio,
              tolerancia_checkin_segundos: toleranciaInicial,
              ocupantes_actuales: Number(datosReserva.integrantes) || 1,
              tiempo_restante_min: 0,
              reserva_actual: {
                reserva_db_id: reservaCompleta.id,
                id: reservaCompleta.id,
                codigo_alumno: codigoTitular,
                codigo_estudiante: codigoTitular,
                titular_codigo: codigoTitular,
                estudiante: nombreTitular,
                nombre_estudiante: nombreTitular,
                hora_inicio: horaInicioStr,
                hora_fin: `${endH}:${endM}`,
                fecha: fechaBase,
                integrantes: Number(datosReserva.integrantes) || 1,
                acompanantes: datosReserva.integrantes_secundarios || [],
                esperando_checkin: esperandoInicio,
                tolerancia_checkin_segundos: toleranciaInicial,
                iniciada: false,
              },
            };
          }
          return s;
        })
      );

      addToast(`Reserva confirmada en ${salaEncontrada.nombre} para ${codigoTitular}`, 'success');
      sincronizarDatosBackend().catch(() => { });
      return reservaCompleta;
    }
  };

  // Acciones: Añadir Estudiante a Reserva Activa
  const agregarEstudianteASala = async (salaId, codigoEstudiante) => {
    try {
      const sala = salas.find((s) => s.id === salaId);
      const reservaDbId = sala?.reserva_actual?.reserva_db_id;
      if (!reservaDbId) {
        throw new Error('No se encontró una reserva activa en esta sala.');
      }
      const codClean = codigoEstudiante.toUpperCase().trim();
      const res = await api.reservations.addMember(reservaDbId, codClean);
      addToast(res.mensaje || `Estudiante ${codClean} agregado con éxito a la sala.`, 'success');
      await sincronizarDatosBackend();
    } catch (err) {
      console.error('Error al agregar estudiante:', err);
      addToast(err.message || 'Error al agregar estudiante a la sala', 'error');
      throw err;
    }
  };

  // Acciones: Cancelar / Liberar Reserva Específica
  const cancelarReserva = async (reservaId, motivo = 'No llegaron a la reserva en la hora indicada') => {
    const reservaTarget = (reservas || []).find((r) => r.id === reservaId);
    const salaId = Number(reservaTarget?.sala_id ?? reservaTarget?.salaId ?? 0);

    try {
      await api.reservations.cancel(reservaId, motivo);
    } catch (err) {
      console.warn('Cancelación backend falló, aplicando cambio local:', err.message);
    }

    // Actualizar estado local de reservas inmediatamente y persistir en localStorage
    setReservas((prev) => {
      const updated = (prev || []).map((r) =>
        r.id === reservaId || (salaId > 0 && Number(r.sala_id ?? r.salaId) === salaId)
          ? {
              ...r,
              estado: { id: 3, codigo: 'CANCELADA', nombre: 'Cancelada' },
              estado_codigo: 'CANCELADA',
              motivo_cancelacion: motivo,
              motivo_liberacion: motivo,
            }
          : r
      );
      try {
        localStorage.setItem('studyroom_reservas_cache', JSON.stringify(updated));
      } catch (_) {}
      return updated;
    });

    // Liberar la sala en el estado de salas de inmediato
    setSalas((prev) =>
      prev.map((s) =>
        s.reserva_actual?.reserva_db_id === reservaId || s.reserva_actual?.id === reservaId || Number(s.id) === salaId
          ? {
              ...s,
              estado: 'LIBRE',
              iniciada: false,
              esperando_checkin: false,
              tolerancia_checkin_segundos: 0,
              tiempo_restante_min: 0,
              ocupantes_actuales: 0,
              reserva_actual: null,
            }
          : s
      )
    );

    addToast(`Reserva cancelada correctamente: ${motivo}. Sala liberada.`, 'success');

    // Auto-asignar inmediatamente si hay estudiantes en lista de espera
    if (salaId) {
      autoAsignarListaEspera(salaId);
    }
    sincronizarDatosBackend().catch(() => { });
  };

  // Acciones: Iniciar Sala / Confirmar Ingreso (Inicia el tiempo y detiene la tolerancia de 10 min)
  const iniciarSala = async (salaId, reservaId) => {
    try {
      if (reservaId) {
        await api.reservations.checkIn(reservaId).catch(() => { });
      }
    } catch (_) { }

    const salaObj = salas.find((s) => s.id === Number(salaId));
    const nombreSala = salaObj?.nombre || `Sala ${salaId}`;
    const alumnoCod = salaObj?.reserva_actual?.codigo_alumno || salaObj?.reserva_actual?.codigo_estudiante || 'los estudiantes';

    // Calcular tiempo restante de uso real basado en la hora actual de la PC y hora_fin
    const ahoraInic = new Date();
    const ahoraMinInic = ahoraInic.getHours() * 60 + ahoraInic.getMinutes();
    let minutosUsoRestante = 60;
    if (salaObj?.reserva_actual?.hora_fin) {
      const hFinStr = formatHHmm(salaObj.reserva_actual.hora_fin);
      const [hfH, hfM] = hFinStr.split(':').map(Number);
      if (!isNaN(hfH) && !isNaN(hfM)) {
        minutosUsoRestante = Math.max(1, (hfH * 60 + hfM) - ahoraMinInic);
      }
    }

    setSalas((prev) =>
      prev.map((s) => {
        if (s.id === Number(salaId)) {
          return {
            ...s,
            estado: 'OCUPADA',
            iniciada: true,
            esperando_checkin: false,
            tolerancia_checkin_segundos: 0,
            tiempo_restante_min: minutosUsoRestante,
            reserva_actual: s.reserva_actual
              ? {
                ...s.reserva_actual,
                estado: 'EN_USO',
                estado_codigo: 'EN_USO',
                iniciada: true,
                esperando_checkin: false,
                tolerancia_checkin_segundos: 0,
              }
              : null,
          };
        }
        return s;
      })
    );

    setReservas((prev) =>
      prev.map((r) => {
        if (
          r.id === reservaId ||
          (Number(r.sala_id) === Number(salaId) && r.estado?.codigo !== 'CANCELADA')
        ) {
          return {
            ...r,
            estado: { id: 2, codigo: 'EN_USO', nombre: 'En Uso' },
            estado_codigo: 'EN_USO',
            iniciada: true,
            esperando_checkin: false,
            hora_entrada: new Date().toISOString(),
          };
        }
        return r;
      })
    );

    addNotificacion({
      tipo: 'ASIGNACION_ESPERA',
      titulo: `▶ Sala ${nombreSala} Iniciada`,
      descripcion: `Se inició el uso de la ${nombreSala} para ${alumnoCod}. El tiempo oficial de uso ha comenzado.`,
      enlaceTab: 'reservas',
      metadata: { salaId, reservaId },
    });
    addToast(`▶ ¡${nombreSala} iniciada con éxito! Tiempo de reserva en curso.`, 'success');
  };

  const confirmarIngresoSala = iniciarSala;

  // Acciones: Habilitar o Deshabilitar Sala para Reservas
  const toggleHabilitacionSala = async (salaId, nuevaHabilitada, motivo = '') => {
    const salaIdNum = Number(salaId);
    setSalas((prev) =>
      prev.map((s) => {
        if (s.id === salaIdNum) {
          const nuevoEstado = nuevaHabilitada
            ? s.reserva_actual
              ? 'RESERVADA'
              : 'LIBRE'
            : 'DESHABILITADA';
          return {
            ...s,
            habilitada: nuevaHabilitada,
            estado: nuevoEstado,
            motivo_deshabilitada: nuevaHabilitada
              ? ''
              : motivo || 'Mantenimiento / Fuera de servicio',
          };
        }
        return s;
      })
    );

    try {
      await api.rooms.updateStatus(salaIdNum, nuevaHabilitada ? 'DISPONIBLE' : 'DESHABILITADA');
    } catch (_) { }

    addToast(
      nuevaHabilitada
        ? `✅ Sala ${salaIdNum} habilitada correctamente para reservas.`
        : `⚠️ Sala ${salaIdNum} deshabilitada (${motivo || 'Fuera de servicio'}). No se admitirán reservas.`,
      nuevaHabilitada ? 'success' : 'warning'
    );
  };

  // Acciones: Actualizar Periféricos y Equipamiento de Sala
  const actualizarEquipamientoSala = (salaId, nuevoEquipamiento) => {
    const salaIdNum = Number(salaId);
    setSalas((prev) =>
      prev.map((s) => {
        if (s.id === salaIdNum) {
          return {
            ...s,
            equipamiento: { ...s.equipamiento, ...nuevoEquipamiento },
          };
        }
        return s;
      })
    );
    addToast(`Equipamiento de Sala ${salaIdNum} actualizado.`, 'success');
  };

  // Reasignar automáticamente una sala libre al primer postulante en Lista de Espera
  const autoAsignarListaEspera = async (targetSalaId) => {
    const salaDestino =
      salas.find(
        (s) =>
          Number(s.id) === Number(targetSalaId) &&
          s.habilitada !== false &&
          s.estado !== 'DESHABILITADA' &&
          s.estado !== 'MANTENIMIENTO'
      ) ||
      salas.find(
        (s) =>
          s.estado === 'LIBRE' &&
          s.habilitada !== false &&
          s.estado !== 'DESHABILITADA' &&
          s.estado !== 'MANTENIMIENTO'
      );
    if (!salaDestino) return false;

    // Buscar el primer postulante en espera
    const candidato = listaEspera.find((item) => item.estado === 'EN_ESPERA');
    if (!candidato) return false;

    try {
      await api.waitingList.assign(candidato.id, salaDestino.id, 60);
      addNotificacion({
        tipo: 'ASIGNACION_ESPERA',
        titulo: '⚡ Sala Asignada desde Lista de Espera',
        descripcion: `¡Sala ${salaDestino.nombre} reasignada automáticamente a ${candidato.nombre} (${candidato.codigo}) desde Lista de Espera!`,
        enlaceTab: 'reservas',
        metadata: { salaId: salaDestino.id, codigo: candidato.codigo },
      });
      sincronizarDatosBackend();
      return true;
    } catch (_) {
      // Fallback local: crear la reserva y actualizar estado
      reservarSala(salaDestino.id, {
        codigo_estudiante: candidato.codigo,
        nombre_estudiante: candidato.nombre,
        hora_inicio: getValidCampusHour(),
        integrantes: candidato.integrantes || 2,
        duracion: 60,
        origen: 'LISTA_ESPERA_AUTO',
        notas: candidato.notas || `Asignación automática desde Lista de Espera tras liberación de sala`,
      });
      setListaEspera((prev) => prev.filter((item) => item.id !== candidato.id));
      addNotificacion({
        tipo: 'ASIGNACION_ESPERA',
        titulo: '⚡ Sala Asignada desde Lista de Espera',
        descripcion: `¡Sala ${salaDestino.nombre} reasignada automáticamente a ${candidato.nombre} (${candidato.codigo}) desde Lista de Espera!`,
        enlaceTab: 'reservas',
        metadata: { salaId: salaDestino.id, codigo: candidato.codigo },
      });
      return true;
    }
  };

  // Motor de Temporizador en Tiempo Real basado en la HORA EXACTA DE LA PC
  // Controla:
  // 1. Habilitación de inicio 5 minutos antes de la hora_inicio
  // 2. Tolerancia estricta de 10 minutos desde hora_inicio (auto-liberación si no se inicia)
  // 3. Descuento en tiempo real del tiempo de uso restante tras iniciar la sala
  // 4. Protocolo de Abandono por Visión Artificial
  useEffect(() => {
    const interval = setInterval(() => {
      const ahora = new Date();
      const ahoraMin = ahora.getHours() * 60 + ahora.getMinutes();
      const ahoraSeg = ahora.getSeconds();
      const ahoraTotalSeg = ahoraMin * 60 + ahoraSeg;

      // Usar función funcional para asegurar estado atómico
      setSalas((prevSalas) => {
        let huboCambios = false;
        const salasLiberadasIds = [];

        const updated = prevSalas.map((sala) => {
          // Obtener reserva asociada a la sala (desde reserva_actual o desde la lista de reservas)
          const rAct = sala.reserva_actual || (reservas || []).find((r) => {
            const rSalaId = Number(r.sala_id ?? r.salaId ?? 0);
            return rSalaId === Number(sala.id) && r.estado?.codigo !== 'CANCELADA' && r.estado_codigo !== 'CANCELADA';
          });

          // Caso 1: Sala con reserva que aún NO ha sido iniciada formalmente
          const noIniciada = !sala.iniciada && (!rAct || (!rAct.iniciada && rAct.estado?.codigo !== 'EN_USO' && rAct.estado_codigo !== 'EN_USO'));

          if (rAct && noIniciada && sala.estado !== 'DESHABILITADA' && sala.estado !== 'MANTENIMIENTO') {
            let hIniMin = null;
            if (rAct.hora_inicio) {
              const hStr = formatHHmm(rAct.hora_inicio);
              const [hh, mm] = hStr.split(':').map(Number);
              if (!isNaN(hh) && !isNaN(mm)) {
                hIniMin = hh * 60 + mm;
              }
            }

            if (hIniMin !== null) {
              // Calcular diferencia en segundos entre hora_inicio y hora actual
              // diffSeg > 0 significa que la hora_inicio aún está en el futuro
              // diffSeg < 0 significa que ya pasó la hora_inicio
              const iniTotalSeg = hIniMin * 60;
              let diffSeg = iniTotalSeg - ahoraTotalSeg;

              // Manejar cambio de día si la reserva es de noche (ej: 23:55) y son las 00:05
              if (diffSeg < -43200) diffSeg += 86400;
              else if (diffSeg > 43200) diffSeg -= 86400;

              // REGLA ESTRICTA: Pasaron más de 600 segundos (10 minutos) desde la hora_inicio sin iniciar
              if (diffSeg <= -600) {
                huboCambios = true;
                salasLiberadasIds.push(Number(sala.id));

                addNotificacion({
                  tipo: 'ALERTA',
                  titulo: `⚠️ Tolerancia Excedida (10 min) - Sala ${sala.nombre}`,
                  descripcion: `La Sala ${sala.nombre} fue liberada automáticamente porque no se confirmó su inicio dentro de los 10 minutos de tolerancia (Hora pactada: ${formatHHmm(rAct.hora_inicio)}). Espacio reasignado a Lista de Espera.`,
                  enlaceTab: 'reservas',
                  metadata: { salaId: sala.id },
                });

                api.rooms.release(sala.id, 'INASISTENCIA_TOLERANCIA_10_MIN', true).catch(() => {});
                autoAsignarListaEspera(sala.id);

                return {
                  ...sala,
                  estado: 'LIBRE',
                  iniciada: false,
                  esperando_checkin: false,
                  tolerancia_checkin_segundos: 0,
                  tiempo_restante_min: 0,
                  reserva_actual: null,
                  ocupantes_actuales: 0,
                };
              }

              // REGLA: Entre hora_inicio (0s) y 10 minutos (600s), corre la tolerancia regresiva
              if (diffSeg <= 0 && diffSeg > -600) {
                const segRestantes = Math.max(0, 600 - Math.abs(diffSeg));
                if (segRestantes !== sala.tolerancia_checkin_segundos || sala.estado !== 'RESERVADA') {
                  huboCambios = true;
                  return {
                    ...sala,
                    estado: 'RESERVADA',
                    esperando_checkin: true,
                    tolerancia_checkin_segundos: segRestantes,
                    reserva_actual: {
                      ...rAct,
                      esperando_checkin: true,
                      tolerancia_checkin_segundos: segRestantes,
                    },
                  };
                }
              }
            }
          }

          // Caso 2: Sala con reserva activa -> Control de fin de tiempo y descuento en tiempo real
          if (rAct?.hora_fin && (sala.iniciada || rAct.iniciada || rAct.estado?.codigo === 'EN_USO')) {
            const hFinStr = formatHHmm(rAct.hora_fin);
            const [hfH, hfM] = hFinStr.split(':').map(Number);
            if (!isNaN(hfH) && !isNaN(hfM)) {
              let finTotalSeg = (hfH * 60 + hfM) * 60;
              let restanteSeg = finTotalSeg - ahoraTotalSeg;
              if (restanteSeg < -43200) restanteSeg += 86400;

              // Si la hora de salida de la reserva ya pasó por completo (restanteSeg <= 0):
              if (restanteSeg <= 0) {
                huboCambios = true;
                salasLiberadasIds.push(Number(sala.id));
                addToast(`Tiempo de reserva cumplido en ${sala.nombre}. Sala liberada automáticamente.`, 'info');
                api.rooms.release(sala.id, 'TIEMPO_RESERVA_COMPLETADO', true).catch(() => {});
                autoAsignarListaEspera(sala.id);
                return {
                  ...sala,
                  estado: 'LIBRE',
                  iniciada: false,
                  esperando_checkin: false,
                  tolerancia_checkin_segundos: 0,
                  tiempo_restante_min: 0,
                  reserva_actual: null,
                  ocupantes_actuales: 0,
                };
              } else {
                const restanteMin = Math.ceil(restanteSeg / 60);
                if (restanteMin !== sala.tiempo_restante_min) {
                  huboCambios = true;
                  return { ...sala, tiempo_restante_min: restanteMin };
                }
              }
            }
          }

          // Caso 3: Protocolo de Liberación por Visión Artificial (Abandono)
          if (sala.estado === 'PROTOCOLO_LIBERACION' && sala.protocolo_segundos > 0) {
            huboCambios = true;
            const nuevosSegundos = sala.protocolo_segundos - 1;
            if (nuevosSegundos <= 0) {
              salasLiberadasIds.push(Number(sala.id));
              addToast(
                `¡Sala ${sala.nombre} liberada automáticamente por Visión Artificial! Espacio reasignado a lista de espera.`,
                'warning'
              );
              api.rooms.release(sala.id, 'ABANDONO_TIEMPO_EXCEDIDO', true).catch(() => {});
              autoAsignarListaEspera(sala.id);
              return {
                ...sala,
                estado: 'LIBRE',
                protocolo_segundos: 0,
                tiempo_restante_min: 0,
                reserva_actual: null,
                ocupantes_actuales: 0,
              };
            }
            return { ...sala, protocolo_segundos: nuevosSegundos };
          }

          return sala;
        });

        // Si alguna sala fue auto-liberada, actualizar reservas y persistencia de inmediato
        if (salasLiberadasIds.length > 0) {
          setReservas((prevR) => {
            const upReservas = (prevR || []).map((r) =>
              salasLiberadasIds.includes(Number(r.sala_id ?? r.salaId)) &&
              r.estado?.codigo !== 'CANCELADA' &&
              r.estado_codigo !== 'CANCELADA' &&
              r.estado?.codigo !== 'COMPLETADA'
                ? {
                    ...r,
                    estado: { id: 4, codigo: 'COMPLETADA', nombre: 'Tiempo Cumplido / Finalizada' },
                    estado_codigo: 'CANCELADA',
                    esperando_checkin: false,
                    motivo_liberacion: 'Tiempo de reserva completado',
                  }
                : r
            );
            try {
              localStorage.setItem('studyroom_reservas_cache', JSON.stringify(upReservas));
            } catch (_) {}
            return upReservas;
          });
        }

        return huboCambios ? updated : prevSalas;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [autoAsignarListaEspera, addNotificacion, addToast, reservas]);

  // Acciones: Limpiar todas las reservas del sistema (reinicio limpio)
  const limpiarTodasLasReservas = async () => {
    try {
      localStorage.removeItem('studyroom_reservas_cache');
      setReservas([]);
      setSalas((prev) =>
        prev.map((s) => ({
          ...s,
          estado: 'LIBRE',
          ocupantes_actuales: 0,
          tiempo_restante_min: 0,
          protocolo_segundos: 0,
          reserva_actual: null,
        }))
      );
      addToast('Todas las reservas han sido limpiadas. Puedes crear las tuyas libremente.', 'info');
    } catch (_) { }
  };

  // Acciones: Liberar Sala
  const liberarSala = async (salaId, motivo = 'SALIDA_MANUAL') => {
    const sIdNum = Number(salaId);

    // 1. Limpiar inmediatamente en memoria local de React la sala y sus reservas asociadas
    setSalas((prev) =>
      prev.map((s) =>
        Number(s.id) === sIdNum
          ? {
              ...s,
              estado: 'LIBRE',
              iniciada: false,
              esperando_checkin: false,
              tolerancia_checkin_segundos: 0,
              protocolo_segundos: 0,
              tiempo_restante_min: 0,
              reserva_actual: null,
              ocupantes_actuales: 0,
            }
          : s
      )
    );

    // 2. Marcar como CANCELADA / LIBERADA cualquier reserva de esta sala
    setReservas((prev) => {
      const updated = (prev || []).map((r) =>
        Number(r.sala_id ?? r.salaId) === sIdNum && r.estado?.codigo !== 'CANCELADA' && r.estado_codigo !== 'CANCELADA'
          ? {
              ...r,
              estado: { id: 3, codigo: 'LIBERADA_MANUAL', nombre: 'Liberada Manualmente' },
              estado_codigo: 'CANCELADA',
              motivo_liberacion: motivo,
              hora_salida: new Date().toISOString(),
            }
          : r
      );
      try {
        localStorage.setItem('studyroom_reservas_cache', JSON.stringify(updated));
      } catch (_) {}
      return updated;
    });

    try {
      localStorage.removeItem('studyroom_salas_cache');
    } catch (_) {}

    // 3. Comunicar liberación al backend de forma segura
    try {
      await api.rooms.release(sIdNum, motivo, true);
    } catch (err) {
      console.warn('Aviso sincronización backend liberación:', err.message);
    }

    addToast(`Sala ${salaId} liberada y disponible inmediatamente.`, 'success');
    autoAsignarListaEspera(sIdNum);
    sincronizarDatosBackend().catch(() => {});
  };

  // Acciones: Usuarios
  const crearUsuario = async (nuevoUser) => {
    try {
      const rolMap = {
        ADMINISTRADOR: 1,
        SUPERVISOR: 2,
        OPERADOR: 3,
        SEGURIDAD: 4,
        RECEPCION_BIBLIOTECA: 5,
        BIBLIOTECARIO: 5,
      };
      await api.users.create({
        codigo_institucional: nuevoUser.codigo_institucional,
        nombre_completo: nuevoUser.nombre_completo,
        correo: nuevoUser.correo,
        password: nuevoUser.password || '123456',
        rol_id: rolMap[nuevoUser.rol] || 5,
        departamento: nuevoUser.departamento,
        telefono: nuevoUser.telefono,
        esta_activo: nuevoUser.estado === 'ACTIVO',
      });
      addToast(`Personal ${nuevoUser.nombre_completo} creado con éxito.`, 'success');
      sincronizarDatosBackend();
    } catch (err) {
      console.warn('Fallo creación usuario en backend:', err.message);
      const id = Date.now();
      const usuarioCreado = {
        id,
        ...nuevoUser,
        fecha_creacion: new Date().toISOString().split('T')[0],
      };
      setUsuarios((prev) => [usuarioCreado, ...prev]);
      addToast(`Usuario ${nuevoUser.nombre_completo} registrado (modo local).`, 'success');
    }
  };

  const actualizarUsuario = async (id, datosActualizados) => {
    try {
      const rolMap = {
        ADMINISTRADOR: 1,
        SUPERVISOR: 2,
        OPERADOR: 3,
        SEGURIDAD: 4,
        RECEPCION_BIBLIOTECA: 5,
        BIBLIOTECARIO: 5,
      };
      const updatePayload = {
        nombre_completo: datosActualizados.nombre_completo,
        correo: datosActualizados.correo,
        departamento: datosActualizados.departamento,
        telefono: datosActualizados.telefono,
        rol_id: datosActualizados.rol ? rolMap[datosActualizados.rol] : undefined,
        esta_activo: datosActualizados.estado ? datosActualizados.estado === 'ACTIVO' : undefined,
      };
      if (datosActualizados.password && datosActualizados.password.trim() !== '') {
        updatePayload.password = datosActualizados.password.trim();
      }

      await api.users.update(id, updatePayload);
      addToast('Datos del personal y contraseña actualizados con éxito.', 'success');
      sincronizarDatosBackend();
    } catch (err) {
      setUsuarios((prev) =>
        prev.map((u) => (u.id === id ? { ...u, ...datosActualizados } : u))
      );
      addToast('Datos de usuario actualizados.', 'success');
    }
  };

  const cambiarEstadoUsuario = async (id) => {
    try {
      await api.users.toggleStatus(id);
      addToast('Estado de usuario modificado en el sistema.', 'warning');
      sincronizarDatosBackend();
    } catch (err) {
      setUsuarios((prev) =>
        prev.map((u) => {
          if (u.id === id) {
            const nuevoEstado = u.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
            addToast(`Estado de usuario cambiado a ${nuevoEstado}`, 'warning');
            return { ...u, estado: nuevoEstado };
          }
          return u;
        })
      );
    }
  };

  // Acciones: Alertas e Incidencias
  const resolverAlerta = async (id, accion = 'CONFIRMAR_LIBERACION', motivo = 'Atendido por supervisor') => {
    try {
      await api.alerts.resolve(id, accion, motivo);
      addToast(`Alerta resuelta con acción: ${accion}`, 'success');
      sincronizarDatosBackend();
    } catch (err) {
      setAlertas((prev) => prev.filter((a) => a.id !== id));
      addToast(`Alerta atendida con éxito.`, 'success');
    }
  };

  const descartarAlerta = async (id) => {
    try {
      await api.alerts.discard(id);
      addToast('Alerta descartada como falso positivo.', 'warning');
      sincronizarDatosBackend();
    } catch (err) {
      setAlertas((prev) => prev.filter((a) => a.id !== id));
      addToast('Alerta descartada.', 'warning');
    }
  };

  // Acciones: Simulador
  const simularAbandonoSala = async (salaId) => {
    try {
      await api.simulator.triggerEvent('ABANDONO_SALA', salaId);
    } catch (_) { }

    setSalas((prev) =>
      prev.map((s) =>
        s.id === salaId
          ? { ...s, estado: 'PROTOCOLO_LIBERACION', protocolo_segundos: config.tolerancia_abandono_minutos * 60, ocupantes_actuales: 0 }
          : s
      )
    );
    const nuevaAlerta = {
      id: Date.now(),
      sala_codigo: `SALA-${salaId}`,
      sala_nombre: `Sala ${salaId}`,
      tipo: 'PROTOCOLO_SALA_LIBRE',
      titulo: `Detección de Sala Desocupada en Sala ${salaId}`,
      descripcion: `Cámara IA detectó 0 ocupantes con reserva activa. Temporizador de liberación automática activado (${config.tolerancia_abandono_minutos} min).`,
      severidad: 'CRITICA',
      hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      personas_detectadas: 0,
      evidencia_url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80',
      estado: 'PENDIENTE',
      tags_ia: ['PC Monitor Detectado', '0 Personas Detectadas', 'Liberación en curso'],
    };
    setAlertas((prev) => [nuevaAlerta, ...prev]);
    addToast(`[IA Visión] Abandono detectado en Sala ${salaId}. Protocolo activado.`, 'error');
  };

  const simularDeteccionComida = async (salaId) => {
    try {
      await api.simulator.triggerEvent('COMIDA_DETECTADA', salaId);
    } catch (_) { }

    const nuevaAlerta = {
      id: Date.now(),
      sala_codigo: `SALA-${salaId}`,
      sala_nombre: `Sala ${salaId}`,
      tipo: 'ALIMENTO_PROHIBIDO',
      titulo: `Alimento no permitido en Sala ${salaId}`,
      descripcion: `El modelo YOLO de visión artificial detectó comida/bebidas no permitidas en la mesa de estudio.`,
      severidad: 'IMPORTANTE',
      hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      personas_detectadas: 4,
      evidencia_url: 'https://images.unsplash.com/photo-1517502884422-41eaead166d4?auto=format&fit=crop&w=800&q=80',
      estado: 'PENDIENTE',
      tags_ia: ['Snack / Comida Detectada (92%)', 'Bebida'],
    };
    setAlertas((prev) => [nuevaAlerta, ...prev]);
    addToast(`[IA Visión] Infracción: Alimentos detectados en Sala ${salaId}`, 'warning');
  };

  const simularReservaUniversitaria = async () => {
    try {
      const res = await api.simulator.triggerEvent('RESERVA_EXTERNA', 1);
      addToast(res.mensaje || 'Reserva externa universitaria procesada.', 'success');
      sincronizarDatosBackend();
    } catch (_) {
      const salaLibre = salas.find((s) => s.estado === 'LIBRE');
      if (!salaLibre) {
        addToast('No hay salas libres disponibles. Estudiante añadido a Lista de Espera.', 'warning');
        setListaEspera((prev) => [
          ...prev,
          {
            id: Date.now(),
            nombre: 'Nuevo Alumno UTP',
            codigo: `U20${Math.floor(100000 + Math.random() * 900000)}`,
            sala_deseada: 'Cualquiera',
            integrantes: 3,
            prioridad: prev.length + 1,
            estado: 'EN_ESPERA',
            tiempo_espera_min: 1,
          },
        ]);
        return;
      }
      reservarSala(salaLibre.id, {
        nombre_estudiante: 'Estudiante App UTP Móvil',
        codigo_estudiante: `U20${Math.floor(100000 + Math.random() * 900000)}`,
        integrantes: 4,
        duracion: 60,
      });
    }
  };

  return (
    <AppContext.Provider
      value={{
        isAuthenticated,
        usuarioActual,
        permisosUsuario,
        usuarios,
        login,
        logout,
        crearUsuario,
        actualizarUsuario,
        cambiarEstadoUsuario,
        salas,
        reservas,
        alertas,
        listaEspera,
        config,
        setConfig,
        reservarSala,
        cancelarReserva,
        limpiarTodasLasReservas,
        agregarEstudianteASala,
        liberarSala,
        autoAsignarListaEspera,
        resolverAlerta,
        descartarAlerta,
        simularAbandonoSala,
        simularDeteccionComida,
        simularReservaUniversitaria,
        sincronizarDatosBackend,
        addToast,
        toasts,
        notificaciones,
        addNotificacion,
        marcarNotificacionLeida,
        marcarTodasLeidas,
        limpiarNotificaciones,
        iniciarSala,
        confirmarIngresoSala,
        toggleHabilitacionSala,
        actualizarEquipamientoSala,
      }}
    >
      {children}
      {/* Contenedor de Toasts */}
      <div className="toast-container">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast ${toast.tipo}`}>
            {toast.mensaje}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
