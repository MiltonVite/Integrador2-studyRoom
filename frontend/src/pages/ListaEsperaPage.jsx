import React, { useState, useMemo } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Users,
  Clock,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Zap,
  Trash2,
  Calendar,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { listaEsperaSchema } from '../schemas/reservaSchema';
import {
  getLocalDateString,
  getTomorrowDateString,
  addDaysToDate,
  getValidCampusHour,
  extractMinutes,
  verificarEstudianteTieneReservaEnFecha,
} from '../utils/dateUtils';
import { INTERVALOS_15_MIN } from '../components/ModalNuevaReserva';
import { api } from '../services/api';

export const ListaEsperaPage = () => {
  const {
    listaEspera,
    salas,
    reservas,
    reservarSala,
    autoAsignarListaEspera,
    sincronizarDatosBackend,
    addToast,
    addNotificacion,
  } = useApp();

  const hoyStr = getLocalDateString();
  const mananaStr = getTomorrowDateString();
  const [fechaFiltro, setFechaFiltro] = useState(hoyStr);

  // Dos modalidades: 'INMEDIATA' (como la de ahora) o 'HORA_PROGRAMADA' (con hora límite/específica y cancelación)
  const [modalidad, setModalidad] = useState('INMEDIATA');
  const [horaProgramada, setHoraProgramada] = useState(getValidCampusHour());
  const [duracionMinutos, setDuracionMinutos] = useState(60);

  const esHoy = fechaFiltro === hoyStr;
  const esManana = fechaFiltro === mananaStr;

  const handlePrevDay = () => setFechaFiltro(addDaysToDate(fechaFiltro, -1));
  const handleNextDay = () => setFechaFiltro(addDaysToDate(fechaFiltro, 1));
  const handleSetToday = () => setFechaFiltro(hoyStr);
  const handleSetTomorrow = () => setFechaFiltro(mananaStr);

  // Salas libres y ocupadas actualmente en campus (ahora mismo)
  const salasLibres = useMemo(
    () => salas.filter((s) => s.estado === 'LIBRE' && s.habilitada !== false),
    [salas]
  );
  const salasOcupadas = useMemo(
    () => salas.filter((s) => s.estado !== 'LIBRE' || s.habilitada === false),
    [salas]
  );
  const todasSalasOcupadas = salasLibres.length === 0;

  // Salas libres para el horario específico programado
  const salasLibresEnHora = useMemo(() => {
    if (modalidad !== 'HORA_PROGRAMADA') return salasLibres;

    const [h, m] = (horaProgramada || '08:30').split(':').map(Number);
    const targetStart = (isNaN(h) ? 8 : h) * 60 + (isNaN(m) ? 30 : m);
    const targetEnd = targetStart + (duracionMinutos || 60);

    return salas.filter((s) => {
      if (s.habilitada === false || s.estado === 'DESHABILITADA' || s.estado === 'MANTENIMIENTO') return false;
      // Buscar reservas que choquen con ese horario en la fecha seleccionada
      const reservaSolapada = (reservas || []).find((r) => {
        if (Number(r.sala_id) !== Number(s.id)) return false;
        const estadoCod = r.estado?.codigo || (typeof r.estado === 'string' ? r.estado : '');
        if (estadoCod === 'CANCELADA') return false;

        const rFecha = r.fecha || getLocalDateString(r.hora_inicio);
        if (rFecha !== fechaFiltro) return false;

        const rStart = extractMinutes(r.hora_inicio);
        let rEnd = extractMinutes(r.hora_fin);
        if (rStart === null) return false;
        if (rEnd === null || rEnd <= rStart) rEnd = rStart + 60;

        return targetStart < rEnd && targetEnd > rStart;
      });

      return !reservaSolapada;
    });
  }, [modalidad, horaProgramada, duracionMinutos, salas, reservas, fechaFiltro, salasLibres]);

  // Estudiantes actualmente esperando
  const estudiantesEnCola = useMemo(() => listaEspera.filter((item) => item.estado === 'EN_ESPERA'), [listaEspera]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isValid, isSubmitting },
  } = useForm({
    resolver: zodResolver(listaEsperaSchema),
    mode: 'onChange',
    defaultValues: {
      codigo: '',
      nombre: '',
      integrantesExtra: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'integrantesExtra',
  });

  const watchedCodigo = watch('codigo');
  const watchedIntegrantes = watch('integrantesExtra') || [];
  const totalPersonas = 1 + (watchedIntegrantes.filter((i) => i.codigo?.trim()).length);

  const handleCodigoChange = (e) => {
    const val = e.target.value.toUpperCase();
    setValue('codigo', val, { shouldValidate: true });
  };

  const handleAgregarCompanero = () => {
    if (1 + fields.length < 6) {
      append({ codigo: '' });
    }
  };

  // Asignar manualmente la primera sala libre al alumno seleccionado
  const handleAsignarSalaInmediata = async (item) => {
    const salaLibre = salas.find((s) => s.estado === 'LIBRE' && s.habilitada !== false);
    if (!salaLibre) {
      addToast('No hay salas disponibles en este momento para asignar.', 'error');
      return;
    }
    try {
      await api.waitingList.assign(item.id, salaLibre.id, 60);
      addNotificacion({
        tipo: 'ASIGNACION_ESPERA',
        titulo: '⚡ Sala Asignada desde Lista de Espera',
        descripcion: `¡Espacio asignado con éxito a ${item.nombre} (${item.codigo}) en ${salaLibre.nombre}!`,
        enlaceTab: 'reservas',
      });
      sincronizarDatosBackend();
    } catch (_) {
      reservarSala(salaLibre.id, {
        codigo_estudiante: item.codigo,
        nombre_estudiante: item.nombre,
        fecha: fechaFiltro,
        hora_inicio: getValidCampusHour(),
        integrantes: item.integrantes,
        duracion: 60,
        origen: 'LISTA_ESPERA_AUTO',
        notas: item.notas || 'Asignación automática desde cola de espera tras liberación de sala',
      });
      addNotificacion({
        tipo: 'ASIGNACION_ESPERA',
        titulo: '⚡ Sala Asignada desde Lista de Espera',
        descripcion: `¡Espacio asignado con éxito a ${item.nombre} (${item.codigo}) en ${salaLibre.nombre}!`,
        enlaceTab: 'reservas',
      });
    }
  };

  // Disparar reasignación automática para el primer alumno en cola
  const handleAutoAsignarPrimero = async () => {
    const salaLibre = salas.find((s) => s.estado === 'LIBRE' && s.habilitada !== false);
    if (!salaLibre) {
      addToast('No hay salas libres actualmente para auto-asignar.', 'warning');
      return;
    }
    const asignado = await autoAsignarListaEspera(salaLibre.id);
    if (!asignado && estudiantesEnCola.length > 0) {
      handleAsignarSalaInmediata(estudiantesEnCola[0]);
    }
  };

  // Enviar formulario: Registra los códigos de todos los alumnos que van a entrar
  const onSubmit = async (data) => {
    const codigoLimpio = data.codigo.trim().toUpperCase();
    const nombreLimpio = data.nombre?.trim() || codigoLimpio;
    const acompanantesCodigos = (data.integrantesExtra || [])
      .map((i) => i.codigo?.trim().toUpperCase())
      .filter((cod) => cod && cod !== '');
    const aforoTotal = 1 + acompanantesCodigos.length;
    const todosCodigos = [codigoLimpio, ...acompanantesCodigos];

    // Validar política del campus: Máximo 1 reserva por día por estudiante
    const checkTitular = verificarEstudianteTieneReservaEnFecha(codigoLimpio, fechaFiltro, reservas);
    if (checkTitular.tieneReserva) {
      const salaStr = checkTitular.reservaExistente?.sala_nombre || 'otra sala';
      addToast(
        `El estudiante ${codigoLimpio} ya tiene una reserva para ${fechaFiltro} en ${salaStr}. Límite institucional: 1 reserva por día por estudiante.`,
        'error'
      );
      return;
    }

    for (const comp of acompanantesCodigos) {
      if (comp === codigoLimpio) {
        addToast(`El código ${comp} está duplicado como titular y acompañante.`, 'error');
        return;
      }
      const checkComp = verificarEstudianteTieneReservaEnFecha(comp, fechaFiltro, reservas);
      if (checkComp.tieneReserva) {
        addToast(
          `El acompañante ${comp} ya tiene una reserva para el día ${fechaFiltro}. Límite: 1 reserva por día por estudiante.`,
          'error'
        );
        return;
      }
    }

    // 2. FORMA 1: ASIGNACIÓN INMEDIATA (Como ahora: si hay libre se asigna ya, si no entra a cola)
    if (modalidad === 'INMEDIATA') {
      const salaLibreInmediata = salas.find((s) => s.estado === 'LIBRE' && s.habilitada !== false);
      if (salaLibreInmediata) {
        await reservarSala(salaLibreInmediata.id, {
          codigo_estudiante: codigoLimpio,
          nombre_estudiante: nombreLimpio,
          fecha: fechaFiltro,
          hora_inicio: getValidCampusHour(),
          integrantes: aforoTotal,
          integrantesExtra: acompanantesCodigos.map((c) => ({ codigo: c })),
          duracion: 60,
          origen: 'LISTA_ESPERA_AUTO',
          notas: `Asignación automática (${aforoTotal} alumnos: ${todosCodigos.join(', ')})`,
        });
        addNotificacion({
          tipo: 'ASIGNACION_ESPERA',
          titulo: '⚡ Asignación Inmediata de Sala',
          descripcion: `¡Sala ${salaLibreInmediata.nombre} asignada a ${codigoLimpio} y su grupo (${aforoTotal} alumnos: ${todosCodigos.join(', ')})!`,
          enlaceTab: 'reservas',
        });
        reset({ codigo: '', nombre: '', integrantesExtra: [] });
        return;
      }

      // Si todas las salas están ocupadas, se ingresa a la lista de espera con todos los integrantes
      try {
        await api.waitingList.create({
          codigo_estudiante: codigoLimpio,
          nombre_estudiante: nombreLimpio,
          cantidad_integrantes: aforoTotal,
          puntuacion_prioridad: listaEspera.length + 1,
          notas: `Integrantes: ${todosCodigos.join(', ')}`,
        });
        addToast(
          `🔴 Todas las salas están ocupadas. Alumno ${codigoLimpio} y su grupo (${aforoTotal} alumnos: ${todosCodigos.join(', ')}) en Lista de Espera (#${listaEspera.length + 1}).`,
          'info'
        );
        sincronizarDatosBackend();
      } catch (_) {
        addToast(
          `Alumno ${codigoLimpio} y su grupo (${aforoTotal} alumnos) en cola de espera (#${listaEspera.length + 1}).`,
          'info'
        );
      }
      reset({ codigo: '', nombre: '', integrantesExtra: [] });
      return;
    }

    // 3. FORMA 2: HORA PROGRAMADA (Si no encuentra sala libre a esa hora, genera notificación y cancela la reserva)
    if (modalidad === 'HORA_PROGRAMADA') {
      if (salasLibresEnHora.length === 0) {
        // NO se encontró sala libre a esa hora -> Notificación y cancelación
        const descCancelacion = `No se encontró sala libre disponible a las ${horaProgramada} el día ${fechaFiltro} para el alumno ${codigoLimpio} (${aforoTotal} personas). La reserva ha sido cancelada.`;

        addNotificacion({
          tipo: 'ALERTA',
          titulo: `❌ Solicitud Cancelada (${horaProgramada})`,
          descripcion: descCancelacion,
          enlaceTab: 'reservas',
        });

        addToast(
          `No se encontró sala libre a las ${horaProgramada} el día ${fechaFiltro}. La reserva ha sido cancelada.`,
          'error'
        );
        reset({ codigo: '', nombre: '', integrantesExtra: [] });
        return;
      }

      // SÍ se encontró sala libre a esa hora -> Se asigna para ese horario
      const salaAsignada = salasLibresEnHora[0];
      await reservarSala(salaAsignada.id, {
        codigo_estudiante: codigoLimpio,
        nombre_estudiante: nombreLimpio,
        fecha: fechaFiltro,
        hora_inicio: horaProgramada,
        duracion: duracionMinutos,
        integrantes: aforoTotal,
        integrantesExtra: acompanantesCodigos.map((c) => ({ codigo: c })),
        origen: 'LISTA_ESPERA_AUTO',
        notas: `Asignación programada a las ${horaProgramada} (${aforoTotal} alumnos: ${todosCodigos.join(', ')})`,
      });

      addNotificacion({
        tipo: 'ASIGNACION_ESPERA',
        titulo: `⚡ Sala Asignada para las ${horaProgramada}`,
        descripcion: `¡Sala ${salaAsignada.nombre} asignada con éxito a ${codigoLimpio} para las ${horaProgramada} el día ${fechaFiltro}!`,
        enlaceTab: 'reservas',
      });

      reset({ codigo: '', nombre: '', integrantesExtra: [] });
    }
  };

  return (
    <div className="page-view">
      {/* Header con Título y Navegación de Fechas */}
      <div className="view-header">
        <div className="view-title-wrap">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h1>Lista de Espera y Asignación Automática</h1>
            {todasSalasOcupadas ? (
              <span style={{ fontSize: '11px', fontWeight: 800, backgroundColor: '#fee2e2', color: '#991b1b', padding: '3px 8px', borderRadius: '12px', border: '1px solid #fecaca' }}>
                COLA ACTIVADA (100% OCUPADO)
              </span>
            ) : (
              <span style={{ fontSize: '11px', fontWeight: 800, backgroundColor: '#dcfce7', color: '#15803d', padding: '3px 8px', borderRadius: '12px', border: '1px solid #bbf7d0' }}>
                {salasLibres.length} SALAS DISPONIBLES
              </span>
            )}
          </div>
          <p style={{ fontSize: '14px', color: '#1e293b', fontWeight: 600, margin: 0 }}>
            Supervisión de cola de postulantes con registro de códigos de alumnos y reasignación automática
          </p>
        </div>

        {/* Barra de Fechas */}
        <div className="view-actions-row" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', backgroundColor: '#ffffff', border: '1.5px solid #94a3b8', borderRadius: '24px', padding: '2px 4px' }}>
            <button
              onClick={handlePrevDay}
              title="Día anterior"
              style={{ background: 'none', border: 'none', padding: '6px 8px', cursor: 'pointer', color: '#0f172a', display: 'flex', alignItems: 'center' }}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={handleSetToday}
              style={{
                background: esHoy ? '#091a36' : 'transparent',
                color: esHoy ? '#ffffff' : '#0f172a',
                border: 'none',
                borderRadius: '16px',
                padding: '5px 12px',
                fontSize: '12.5px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Hoy
            </button>
            <button
              onClick={handleSetTomorrow}
              style={{
                background: esManana ? '#7c3aed' : 'transparent',
                color: esManana ? '#ffffff' : '#0f172a',
                border: 'none',
                borderRadius: '16px',
                padding: '5px 12px',
                fontSize: '12.5px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Mañana
            </button>
            <button
              onClick={handleNextDay}
              title="Día siguiente"
              style={{ background: 'none', border: 'none', padding: '6px 8px', cursor: 'pointer', color: '#0f172a', display: 'flex', alignItems: 'center' }}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="date-pill" style={{ display: 'flex', alignItems: 'center', gap: '8px', border: '1.5px solid #94a3b8', backgroundColor: '#ffffff' }}>
            <CalendarIcon size={16} color="#0f172a" />
            <input
              type="date"
              value={fechaFiltro}
              onChange={(e) => setFechaFiltro(e.target.value)}
              title="Filtrar por fecha"
              style={{
                border: 'none',
                background: 'transparent',
                fontSize: '13px',
                fontWeight: 700,
                color: '#0f172a',
                cursor: 'pointer',
                outline: 'none',
              }}
            />
          </div>
        </div>
      </div>

      {/* Banner de Estado Inteligente de la Cola */}
      {todasSalasOcupadas ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            backgroundColor: '#fef2f2',
            border: '2px solid #ef4444',
            borderRadius: '12px',
            padding: '16px 20px',
            marginBottom: '18px',
            boxShadow: '0 2px 8px rgba(239, 68, 68, 0.12)',
          }}
        >
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '50%',
              backgroundColor: '#fee2e2',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#c8102e',
              flexShrink: 0,
            }}
          >
            <AlertCircle size={24} />
          </div>
          <div>
            <strong style={{ fontSize: '15px', color: '#991b1b', display: 'block', fontWeight: 800 }}>
              🔴 LISTA DE ESPERA ACTIVADA — Todas las Salas Ocupadas ({salas.length} de {salas.length})
            </strong>
            <span style={{ fontSize: '13px', color: '#1e293b', fontWeight: 600 }}>
              En este momento todas las salas de estudio presenciales están reservadas. El grupo registrado en la cola recibirá asignación automática inmediata tan pronto se libere un espacio.
            </span>
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#ecfdf5',
            border: '1.5px solid #10b981',
            borderRadius: '12px',
            padding: '14px 20px',
            marginBottom: '18px',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                backgroundColor: '#d1fae5',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#059669',
                flexShrink: 0,
              }}
            >
              <CheckCircle2 size={22} />
            </div>
            <div>
              <strong style={{ fontSize: '14.5px', color: '#065f46', display: 'block', fontWeight: 800 }}>
                🟢 SALAS LIBRES DISPONIBLES ({salasLibres.length} de {salas.length} disponibles)
              </strong>
              <span style={{ fontSize: '13px', color: '#1e293b', fontWeight: 600 }}>
                {estudiantesEnCola.length > 0
                  ? `Hay ${estudiantesEnCola.length} grupo(s) esperando. Puedes pulsar el botón para asignarles sala de inmediato.`
                  : `Hay salas libres disponibles en el campus. Si registras un grupo aquí, se le asignará una sala inmediatamente.`}
              </span>
            </div>
          </div>

          {estudiantesEnCola.length > 0 && (
            <button
              onClick={handleAutoAsignarPrimero}
              style={{
                backgroundColor: '#059669',
                color: '#ffffff',
                border: 'none',
                padding: '9px 18px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 3px 8px rgba(5, 150, 105, 0.3)',
                transition: 'all 0.15s ease',
              }}
            >
              <Zap size={16} />
              <span>⚡ Asignar Sala al Siguiente Grupo</span>
            </button>
          )}
        </div>
      )}

      {/* Grid Principal: Tabla + Panel de Registro */}
      <div className="dashboard-layout" style={{ gridTemplateColumns: '1fr 380px' }}>
        {/* Tabla de Fila de Espera */}
        <div className="panel-card" style={{ padding: '0', overflow: 'hidden', border: '1.5px solid #cbd5e1' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1.5px solid #cbd5e1', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <strong style={{ fontSize: '15px', color: '#0f172a', fontWeight: 800 }}>
                Cola de Postulantes Activa ({estudiantesEnCola.length})
              </strong>
              <span style={{ fontSize: '12.5px', color: '#1e293b', fontWeight: 600, display: 'block' }}>
                Ordenados por algoritmo de prioridad y tiempo en espera
              </span>
            </div>
          </div>

          <table className="audit-table">
            <thead>
              <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '1.5px solid #cbd5e1' }}>
                <th style={{ color: '#0f172a', fontWeight: 800, fontSize: '12px' }}>PRIORIDAD</th>
                <th style={{ color: '#0f172a', fontWeight: 800, fontSize: '12px' }}>TITULAR (UTP)</th>
                <th style={{ color: '#0f172a', fontWeight: 800, fontSize: '12px' }}>ALUMNOS QUE INGRESAN</th>
                <th style={{ color: '#0f172a', fontWeight: 800, fontSize: '12px' }}>TIEMPO EN COLA</th>
                <th style={{ color: '#0f172a', fontWeight: 800, fontSize: '12px' }}>ACCIÓN</th>
              </tr>
            </thead>
            <tbody>
              {estudiantesEnCola.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '42px 20px', color: '#1e293b', fontWeight: 600, fontSize: '14px' }}>
                    {todasSalasOcupadas
                      ? 'No hay estudiantes en cola en este momento. Registra un alumno a la derecha para ponerlo en lista de espera.'
                      : 'Actualmente hay salas disponibles en el campus. No hay postulantes pendientes de asignación.'}
                  </td>
                </tr>
              ) : (
                estudiantesEnCola.map((item, idx) => (
                  <tr key={item.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td>
                      <div className="waitlist-avatar" style={{ margin: '0 auto', fontWeight: 800 }}>
                        #{idx + 1}
                      </div>
                    </td>
                    <td>
                      <strong style={{ display: 'block', color: '#0f172a', fontSize: '13.5px', fontWeight: 800 }}>
                        {item.codigo}
                      </strong>
                      <span style={{ fontSize: '12px', color: '#1e293b', fontWeight: 700 }}>
                        {item.nombre !== item.codigo ? item.nombre : 'Alumno UTP'}
                      </span>
                    </td>
                    <td>
                      <strong style={{ display: 'block', color: '#0f172a', fontSize: '13px', fontWeight: 800 }}>
                        👥 {item.integrantes || 1} Alumno(s)
                      </strong>
                      {item.notas && (
                        <span style={{ fontSize: '11.5px', color: '#1e293b', fontWeight: 600 }}>
                          {item.notas}
                        </span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#b45309', fontWeight: 700, fontSize: '12.5px' }}>
                        <Clock size={15} />
                        <span>{item.tiempo_espera_min || 1} min</span>
                      </div>
                    </td>
                    <td>
                      <button
                        className="btn-utp-primary"
                        style={{ fontSize: '12px', padding: '7px 14px', fontWeight: 800 }}
                        onClick={() => handleAsignarSalaInmediata(item)}
                        disabled={salasLibres.length === 0}
                        title={salasLibres.length === 0 ? 'No hay salas libres actualmente' : 'Asignar primera sala libre disponible'}
                      >
                        ⚡ Asignar Sala
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Panel Lateral: Formulario de Registro de Postulantes con Códigos */}
        <div className="panel-card" style={{ height: 'fit-content', border: '1.5px solid #cbd5e1' }}>
          <div className="panel-header" style={{ borderBottom: '1.5px solid #e2e8f0', paddingBottom: '12px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <UserPlus size={18} color="#c8102e" /> Registro de Alumnos
            </h3>
          </div>

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '14px' }}
          >
            {/* SELECTOR DE MODALIDAD (2 FORMAS DE ASIGNACIÓN) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a', marginBottom: 0 }}>
                Modo de Asignación <span style={{ color: '#c8102e' }}>*</span>
              </label>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '6px',
                  backgroundColor: '#f1f5f9',
                  padding: '4px',
                  borderRadius: '10px',
                  border: '1.5px solid #cbd5e1',
                }}
              >
                <button
                  type="button"
                  onClick={() => setModalidad('INMEDIATA')}
                  style={{
                    padding: '8px 6px',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    borderRadius: '7px',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    backgroundColor: modalidad === 'INMEDIATA' ? '#c8102e' : 'transparent',
                    color: modalidad === 'INMEDIATA' ? '#ffffff' : '#334155',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                  }}
                >
                  <Zap size={13} />
                  <span>Sala Libre Ahora</span>
                </button>

                <button
                  type="button"
                  onClick={() => setModalidad('HORA_PROGRAMADA')}
                  style={{
                    padding: '8px 6px',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    borderRadius: '7px',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    backgroundColor: modalidad === 'HORA_PROGRAMADA' ? '#091a36' : 'transparent',
                    color: modalidad === 'HORA_PROGRAMADA' ? '#ffffff' : '#334155',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                  }}
                >
                  <Clock size={13} />
                  <span>Hora Específica</span>
                </button>
              </div>
            </div>

            {/* Parámetros de Hora Programada */}
            {modalidad === 'HORA_PROGRAMADA' && (
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: '10px' }}>
                  <div>
                    <label className="form-label" style={{ fontSize: '11.5px', fontWeight: 800, color: '#0f172a' }}>
                      Hora Requerida <span style={{ color: '#c8102e' }}>*</span>
                    </label>
                    <select
                      className="form-select"
                      value={horaProgramada}
                      onChange={(e) => setHoraProgramada(e.target.value)}
                      style={{ fontSize: '12.5px', fontWeight: 700 }}
                    >
                      {INTERVALOS_15_MIN.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="form-label" style={{ fontSize: '11.5px', fontWeight: 800, color: '#0f172a' }}>
                      Duración
                    </label>
                    <select
                      className="form-select"
                      value={duracionMinutos}
                      onChange={(e) => setDuracionMinutos(Number(e.target.value))}
                      style={{ fontSize: '12.5px', fontWeight: 700 }}
                    >
                      <option value={60}>1 Hora</option>
                      <option value={120}>2 Horas</option>
                    </select>
                  </div>
                </div>

                <div style={{ fontSize: '11.5px', color: '#475569', fontWeight: 600 }}>
                  📅 Para la fecha activa: <strong>{fechaFiltro}</strong>
                </div>
              </div>
            )}

            {/* 1. Código del Alumno Titular */}
            <div className="form-group">
              <label className="form-label" style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a' }}>
                Código del Alumno Titular (UTP) <span style={{ color: '#c8102e' }}>*</span>
              </label>
              <input
                type="text"
                className={`form-input ${errors.codigo ? 'input-error' : ''}`}
                placeholder="Ej: U202110456"
                maxLength={12}
                value={watchedCodigo}
                onChange={handleCodigoChange}
                style={{ fontWeight: 700, fontSize: '13.5px' }}
              />
              {errors.codigo ? (
                <span className="form-error-text" style={{ fontSize: '11.5px', fontWeight: 700 }}>
                  <AlertCircle size={13} /> {errors.codigo.message}
                </span>
              ) : (
                <span className="form-helper-text" style={{ fontSize: '11.5px', color: '#1e293b', fontWeight: 600 }}>
                  Formato: U + dígitos numéricos (ej: U202110456)
                </span>
              )}
            </div>

            {/* 2. Alumnos que entrarán a la sala (Códigos de integrantes) */}
            <div style={{ borderTop: '1.5px solid #e2e8f0', paddingTop: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <div>
                  <label className="form-label" style={{ marginBottom: 0, fontSize: '12.5px', fontWeight: 800, color: '#0f172a' }}>
                    Alumnos que entrarán a la sala ({totalPersonas} personas)
                  </label>
                  <span style={{ fontSize: '11px', color: '#1e293b', fontWeight: 600, display: 'block' }}>
                    Titular: <strong>{watchedCodigo || 'Por ingresar'}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleAgregarCompanero}
                  disabled={1 + fields.length >= 6}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    color: 1 + fields.length >= 6 ? '#94a3b8' : '#c8102e',
                    background: 'none',
                    border: 'none',
                    cursor: 1 + fields.length >= 6 ? 'not-allowed' : 'pointer',
                  }}
                >
                  <UserPlus size={14} /> + Agregar Alumno
                </button>
              </div>

              {/* Lista de Acompañantes con sus códigos */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {fields.map((field, index) => {
                  const errorCampo = errors.integrantesExtra?.[index]?.codigo;
                  return (
                    <div key={field.id} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <input
                          type="text"
                          className={`form-input ${errorCampo ? 'input-error' : ''}`}
                          placeholder={`Código Alumno #${index + 2} (ej: U20211046)`}
                          maxLength={12}
                          style={{ flex: 1, height: '36px', fontSize: '12.5px', fontWeight: 700 }}
                          {...register(`integrantesExtra.${index}.codigo`)}
                          onChange={(e) => {
                            e.target.value = e.target.value.toUpperCase();
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => remove(index)}
                          style={{
                            width: '36px',
                            height: '36px',
                            border: '1.5px solid #fee2e2',
                            backgroundColor: '#fff1f2',
                            color: '#e11d48',
                            borderRadius: '8px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                          }}
                          title="Eliminar alumno"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      {errorCampo && (
                        <span className="form-error-text" style={{ fontSize: '11px', fontWeight: 700 }}>
                          <AlertCircle size={12} /> {errorCampo.message}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Aviso de Estado según Modalidad */}
            {modalidad === 'INMEDIATA' ? (
              <div
                style={{
                  padding: '12px',
                  backgroundColor: todasSalasOcupadas ? '#fef2f2' : '#ecfdf5',
                  border: `1.5px solid ${todasSalasOcupadas ? '#fecaca' : '#a7f3d0'}`,
                  borderRadius: '8px',
                  fontSize: '12.5px',
                  color: todasSalasOcupadas ? '#991b1b' : '#065f46',
                  fontWeight: 600,
                  lineHeight: 1.4,
                }}
              >
                {todasSalasOcupadas ? (
                  <span>
                    ℹ️ Todas las salas están ocupadas hoy. Al pulsar el botón, el grupo entrará a la cola y se le <strong>asignará automáticamente</strong> una sala en cuanto se desocupe un espacio.
                  </span>
                ) : (
                  <span>
                    ⚡ Hay <strong>{salasLibres.length} sala(s) disponible(s)</strong> ahora mismo. Al pulsar el botón, el sistema le asignará una sala inmediatamente con todos sus integrantes.
                  </span>
                )}
              </div>
            ) : (
              <div
                style={{
                  padding: '12px',
                  backgroundColor: salasLibresEnHora.length > 0 ? '#ecfdf5' : '#fef2f2',
                  border: `1.5px solid ${salasLibresEnHora.length > 0 ? '#a7f3d0' : '#fecaca'}`,
                  borderRadius: '8px',
                  fontSize: '12.5px',
                  color: salasLibresEnHora.length > 0 ? '#065f46' : '#991b1b',
                  fontWeight: 600,
                  lineHeight: 1.4,
                }}
              >
                {salasLibresEnHora.length > 0 ? (
                  <span>
                    ⚡ Hay <strong>{salasLibresEnHora.length} sala(s) libre(s)</strong> para las <strong>{horaProgramada}</strong> el {fechaFiltro}. Al pulsar el botón, se le asignará una sala para esa hora.
                  </span>
                ) : (
                  <span>
                    ❌ <strong>No hay salas libres disponibles</strong> a las <strong>{horaProgramada}</strong> el {fechaFiltro}. Al pulsar el botón, el sistema emitirá la <strong>notificación de no disponibilidad</strong> y cancelará la solicitud.
                  </span>
                )}
              </div>
            )}

            <button
              type="submit"
              className="btn-utp-primary"
              disabled={!isValid || isSubmitting}
              style={{
                marginTop: '4px',
                justifyContent: 'center',
                padding: '11px',
                fontSize: '13.5px',
                fontWeight: 800,
                backgroundColor:
                  modalidad === 'HORA_PROGRAMADA' && salasLibresEnHora.length === 0
                    ? '#dc2626'
                    : undefined,
              }}
            >
              {modalidad === 'INMEDIATA' ? (
                <>
                  <UserPlus size={16} />
                  <span>{todasSalasOcupadas ? 'Ingresar a Cola de Espera' : 'Asignar Sala Inmediata'}</span>
                </>
              ) : (
                <>
                  {salasLibresEnHora.length > 0 ? <Calendar size={16} /> : <AlertCircle size={16} />}
                  <span>
                    {salasLibresEnHora.length > 0
                      ? `Asignar Sala para las ${horaProgramada}`
                      : `Comprobar y Cancelar Solicitud`}
                  </span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
