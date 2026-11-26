import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';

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

  // 1. Directorio de Personal / Usuarios (Inicia únicamente con el Superusuario)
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
  ]);

  // 2. Estado de Salas de Estudio (Salas 101 a 106 - Limpias y Disponibles)
  const [salas, setSalas] = useState([
    {
      id: 1,
      numero: 1,
      codigo: 'SALA-A101',
      nombre: 'Sala 101',
      estado: 'LIBRE',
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
      capacidad: 6,
      equipamiento: { pc: true, pizarra: true, sillas: 6 },
      ocupantes_actuales: 0,
      tiempo_restante_min: 0,
      max_tiempo_horas: 2,
      protocolo_segundos: 0,
      rtsp_status: 'OK/Conectado',
      reserva_actual: null,
    },
  ]);

  // 3. Alertas e Incidencias (Sin datos de prueba)
  const [alertas, setAlertas] = useState([]);

  // 4. Lista de Espera Inteligente (Sin datos de prueba)
  const [listaEspera, setListaEspera] = useState([]);

  // 5. Reservas del Sistema (Base de Datos)
  const [reservas, setReservas] = useState([]);

  // 6. Configuración del Sistema
  const [config, setConfig] = useState({
    duracion_min_minutos: 60,
    duracion_max_minutos: 120,
    tolerancia_abandono_minutos: 10,
    detectar_mochilas: true,
    auto_notificar_espera: true,
    umbral_confianza_ia: 0.70,
  });

  // 6. Toasts
  const [toasts, setToasts] = useState([]);

  const addToast = (mensaje, tipo = 'success') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, mensaje, tipo }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  // Cargar datos sincronizados desde el backend
  const sincronizarDatosBackend = useCallback(async () => {
    try {
      // 1. Cargar Salas
      const roomsData = await api.rooms.list();
      if (Array.isArray(roomsData) && roomsData.length > 0) {
        setSalas(roomsData.map((r) => ({
          ...r,
          estado: r.estado_front || (r.estado?.codigo === 'OCUPADA' ? 'OCUPADA' : 'LIBRE'),
        })));
      }

      // 2. Cargar Personal Institucional (Directorio de Personal y Operadores)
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
              rol: u.rol?.nombre || 'OPERADOR',
              departamento: u.departamento,
              telefono: u.telefono,
              estado: u.esta_activo ? 'ACTIVO' : 'INACTIVO',
              fecha_creacion: u.creado_en ? u.creado_en.split('T')[0] : '',
            }))
        );
      }

      // 3. Cargar Lista de Espera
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

      // 4. Cargar Alertas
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

      // 5. Cargar Parámetros de Configuración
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

      // 6. Cargar Reservas Generales desde la Base de Datos
      const reservationsData = await api.reservations.list();
      if (Array.isArray(reservationsData)) {
        setReservas(reservationsData);
      }
    } catch (err) {
      // Backend desconectado o en inicialización; mantiene estado local
      console.warn('Backend aún no disponible o sin conexión. Usando estado local:', err.message);
    }
  }, []);

  // Verificar sesión existente al arrancar
  useEffect(() => {
    const verificarSesion = async () => {
      const token = localStorage.getItem('studyroom_token');
      if (token) {
        try {
          const me = await api.auth.getMe();
          if (me?.usuario) {
            setUsuarioActual({
              id: me.usuario.id,
              codigo_institucional: me.usuario.codigo_institucional,
              nombre_completo: me.usuario.nombre_completo,
              correo: me.usuario.correo,
              rol: me.rol || me.usuario.rol?.nombre || 'ADMINISTRADOR',
              departamento: me.usuario.departamento,
              telefono: me.usuario.telefono,
            });
            setPermisosUsuario(me.permisos || []);
            setIsAuthenticated(true);
            sincronizarDatosBackend();
            return;
          }
        } catch (_) {
          localStorage.removeItem('studyroom_token');
        }
      }
    };
    verificarSesion();
  }, [sincronizarDatosBackend]);

  // Motor de Temporizador en Tiempo Real
  useEffect(() => {
    const interval = setInterval(() => {
      setSalas((prevSalas) => {
        const hayProtocoloActivo = prevSalas.some(
          (sala) => sala.estado === 'PROTOCOLO_LIBERACION' && sala.protocolo_segundos > 0
        );
        // Si no hay ninguna sala en protocolo de liberación, no modificar referencia para evitar re-renders innecesarios
        if (!hayProtocoloActivo) {
          return prevSalas;
        }

        return prevSalas.map((sala) => {
          if (sala.estado === 'PROTOCOLO_LIBERACION' && sala.protocolo_segundos > 0) {
            const nuevosSegundos = sala.protocolo_segundos - 1;
            if (nuevosSegundos === 0) {
              addToast(`¡Sala ${sala.nombre} liberada automáticamente por Visión Artificial! Espacio reasignado a lista de espera.`, 'warning');
              // Llamar al endpoint de liberación si es posible
              api.rooms.release(sala.id, 'ABANDONO_TIEMPO_EXCEDIDO', true).catch(() => {});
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
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Acciones: Autenticación
  const login = async (datosLogin) => {
    try {
      const res = await api.auth.login(datosLogin.identificador, datosLogin.contrasena);
      if (res?.usuario) {
        setUsuarioActual({
          id: res.usuario.id,
          codigo_institucional: res.usuario.codigo_institucional,
          nombre_completo: res.usuario.nombre_completo,
          correo: res.usuario.correo,
          rol: res.usuario.rol?.nombre || 'ADMINISTRADOR',
          departamento: res.usuario.departamento,
          telefono: res.usuario.telefono,
        });
        setPermisosUsuario(res.permisos || []);
        setIsAuthenticated(true);
        addToast(`¡Bienvenido, ${res.usuario.nombre_completo}!`, 'success');
        sincronizarDatosBackend();
        return res;
      }
    } catch (err) {
      console.error('Error de autenticación:', err.message);
      setIsAuthenticated(false);
      const errorMsg = err.message || 'Código institucional / correo o contraseña incorrectos';
      addToast(errorMsg, 'error');
      throw err;
    }
  };

  const logout = () => {
    api.auth.logout();
    setIsAuthenticated(false);
    addToast('Sesión cerrada correctamente.', 'warning');
  };

  // Acciones: Reservar Sala
  const reservarSala = async (salaId, datosReserva) => {
    try {
      const fechaBase = datosReserva.fecha || new Date().toISOString().split('T')[0];
      const horaInicioStr = datosReserva.hora_inicio || '10:00';
      const fechaInicio = new Date(`${fechaBase}T${horaInicioStr.padStart(5, '0')}:00`);
      const duracionMin = Number(datosReserva.duracion) || 60;
      const fechaFin = new Date(fechaInicio.getTime() + duracionMin * 60000);

      await api.reservations.create({
        sala_id: Number(salaId),
        cantidad_integrantes: Number(datosReserva.integrantes) || 1,
        hora_inicio: fechaInicio.toISOString(),
        hora_fin: fechaFin.toISOString(),
        notas: datosReserva.notas || 'Reserva presencial',
        codigo_estudiante: datosReserva.codigo_estudiante?.toUpperCase().trim(),
        nombre_estudiante: datosReserva.nombre_estudiante || datosReserva.codigo_estudiante?.toUpperCase().trim(),
        integrantes_secundarios: datosReserva.integrantes_secundarios || [],
      });
      addToast(`Reserva confirmada en Sala ${salaId} para código ${datosReserva.codigo_estudiante}`, 'success');
      await sincronizarDatosBackend();
    } catch (err) {
      console.error('Error al registrar reserva en el backend:', err);
      addToast(err.message || 'Error al guardar la reserva en la base de datos', 'error');
      throw err;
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
  const cancelarReserva = async (reservaId, motivo = 'Cancelación por operador') => {
    try {
      await api.reservations.cancel(reservaId, motivo);
      addToast(`Reserva cancelada y sala liberada en la base de datos.`, 'success');
      await sincronizarDatosBackend();
    } catch (err) {
      console.error('Error backend cancelando reserva:', err);
      addToast(err.message || 'Error al cancelar reserva en la base de datos', 'error');
      throw err;
    }
  };

  // Acciones: Liberar Sala
  const liberarSala = async (salaId, motivo = 'SALIDA_MANUAL') => {
    try {
      await api.rooms.release(salaId, motivo, true);
      addToast(`Sala ${salaId} liberada y reasignada a lista de espera.`, 'success');
      await sincronizarDatosBackend();
    } catch (err) {
      console.warn('Liberación backend falló, aplicando cambio local:', err.message);
      setSalas((prev) =>
        prev.map((s) =>
          s.id === salaId
            ? { ...s, estado: 'LIBRE', protocolo_segundos: 0, tiempo_restante_min: 0, reserva_actual: null, ocupantes_actuales: 0 }
            : s
        )
      );
      addToast(`Sala ${salaId} liberada y disponible inmediatamente.`, 'success');
    }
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
      };
      await api.users.create({
        codigo_institucional: nuevoUser.codigo_institucional,
        nombre_completo: nuevoUser.nombre_completo,
        correo: nuevoUser.correo,
        password: 'password123',
        rol_id: rolMap[nuevoUser.rol] || 3,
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
      };
      await api.users.update(id, {
        nombre_completo: datosActualizados.nombre_completo,
        correo: datosActualizados.correo,
        departamento: datosActualizados.departamento,
        telefono: datosActualizados.telefono,
        rol_id: datosActualizados.rol ? rolMap[datosActualizados.rol] : undefined,
        esta_activo: datosActualizados.estado ? datosActualizados.estado === 'ACTIVO' : undefined,
      });
      addToast('Datos del personal actualizados con éxito.', 'success');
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
    } catch (_) {}
    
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
    } catch (_) {}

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
        agregarEstudianteASala,
        liberarSala,
        resolverAlerta,
        descartarAlerta,
        simularAbandonoSala,
        simularDeteccionComida,
        simularReservaUniversitaria,
        sincronizarDatosBackend,
        addToast,
        toasts,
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
