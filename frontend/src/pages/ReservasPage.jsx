import React, { useState, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  UserCheck,
  Plus,
  CheckCircle2,
  DoorOpen,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Info,
  Play,
  Lock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ModalNuevaReserva } from '../components/ModalNuevaReserva';
import { ModalConfirmacion } from '../components/ModalConfirmacion';
import { tienePermiso, PERMISOS } from '../utils/permisos';
import { getLocalDateString, getTomorrowDateString, addDaysToDate, formatHHmm, checkSlotOverlap } from '../utils/dateUtils';

export const ReservasPage = () => {
  const { salas, reservas, cancelarReserva, limpiarTodasLasReservas, usuarioActual, iniciarSala, confirmarIngresoSala } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalRoomId, setModalRoomId] = useState(null);
  const [modalHour, setModalHour] = useState(null);
  const [selectedReserva, setSelectedReserva] = useState(null);
  const [fechaFiltro, setFechaFiltro] = useState(getLocalDateString());
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    mensaje: '',
    detalle: '',
    tipo: 'danger',
    textoConfirmar: 'Confirmar',
    textoCancelar: 'No, volver',
    onConfirm: null,
  });

  const hoyStr = getLocalDateString();
  const mananaStr = getTomorrowDateString();

  // Horario del campus universitario de 08:30 AM a 09:00 PM (bloques por hora)
  const hours = [
    '08:00',
    '09:00',
    '10:00',
    '11:00',
    '12:00',
    '13:00',
    '14:00',
    '15:00',
    '16:00',
    '17:00',
    '18:00',
    '19:00',
    '20:00',
    '21:00',
  ];

  // Reservas del día seleccionado (fecha local, exacta sin desfase UTC)
  const reservasDelDia = useMemo(() => {
    if (!Array.isArray(reservas)) return [];
    return reservas.filter((r) => {
      if (!r || !r.hora_inicio) return false;
      if (r.estado?.codigo === 'CANCELADA' || r.estado === 'CANCELADA') return false;
      const rFecha = r.fecha || getLocalDateString(r.hora_inicio);
      return rFecha === fechaFiltro;
    });
  }, [reservas, fechaFiltro]);

  // Reservas que existen para mañana (para alertar al usuario si está mirando hoy)
  const reservasManana = useMemo(() => {
    if (!Array.isArray(reservas)) return [];
    return reservas.filter((r) => {
      if (!r || !r.hora_inicio) return false;
      if (r.estado?.codigo === 'CANCELADA' || r.estado === 'CANCELADA') return false;
      const rFecha = r.fecha || getLocalDateString(r.hora_inicio);
      return rFecha === mananaStr;
    });
  }, [reservas, mananaStr]);

  // Fechas únicas que contienen reservas activas (para navegación rápida en un click)
  const fechasConReservas = useMemo(() => {
    const set = new Set();
    (reservas || []).forEach((r) => {
      if (r && r.hora_inicio && r.estado?.codigo !== 'CANCELADA' && r.estado !== 'CANCELADA') {
        set.add(r.fecha || getLocalDateString(r.hora_inicio));
      }
    });
    // Agregar fechas de salas con reserva_actual
    (salas || []).forEach((s) => {
      if (s.reserva_actual) {
        const f = s.reserva_actual.fecha || getLocalDateString(s.reserva_actual.hora_inicio || s.reserva_actual.hora_fin) || hoyStr;
        if (f) set.add(f);
      }
    });
    return Array.from(set).sort();
  }, [reservas, salas, hoyStr]);

  // Mapear cada sala con sus reservas reales de la BD para la fecha seleccionada
  const timelineData = useMemo(() => {
    return salas.map((s) => {
      const reservasDeSala = reservasDelDia.filter((r) => {
        const idSalaReserva = Number(r.sala_id ?? r.salaId ?? 0);
        return idSalaReserva === Number(s.id);
      });

      // Si la sala tiene reserva_actual y coincide con el día seleccionado, garantizar que figure en la grilla
      if (s.reserva_actual) {
        const rAct = s.reserva_actual;
        const resFecha = rAct.fecha || getLocalDateString(rAct.hora_inicio || rAct.hora_fin) || hoyStr;
        if (resFecha === fechaFiltro || (!rAct.fecha && fechaFiltro === hoyStr)) {
          const yaExiste = reservasDeSala.some((r) => {
            return (
              (rAct.reserva_db_id && r.id === rAct.reserva_db_id) ||
              (rAct.id && r.id === rAct.id) ||
              (r.titular_codigo === (rAct.codigo_alumno || rAct.codigo_estudiante) &&
                formatHHmm(r.hora_inicio) === formatHHmm(rAct.hora_inicio))
            );
          });

          if (!yaExiste) {
            const hIni = rAct.hora_inicio ? (rAct.hora_inicio.includes('T') ? rAct.hora_inicio : `${fechaFiltro}T${formatHHmm(rAct.hora_inicio)}:00`) : `${fechaFiltro}T21:00:00`;
            const hFin = rAct.hora_fin ? (rAct.hora_fin.includes('T') ? rAct.hora_fin : `${fechaFiltro}T${formatHHmm(rAct.hora_fin)}:00`) : `${fechaFiltro}T22:30:00`;

            reservasDeSala.push({
              id: rAct.reserva_db_id || rAct.id || `active-${s.id}`,
              sala_id: s.id,
              sala_nombre: s.nombre,
              sala_codigo: s.codigo,
              titular_codigo: rAct.codigo_alumno || rAct.codigo_estudiante || rAct.titular_codigo || 'U22233718',
              titular_nombre: rAct.estudiante || rAct.nombre_estudiante || `Alumno ${rAct.codigo_alumno || 'UTP'}`,
              cantidad_integrantes: rAct.integrantes || s.ocupantes_actuales || 1,
              hora_inicio: hIni,
              hora_fin: hFin,
              fecha: fechaFiltro,
              estado: {
                id: s.estado === 'OCUPADA' ? 2 : 1,
                codigo: s.estado === 'OCUPADA' ? 'EN_USO' : 'CONFIRMADA',
                nombre: s.estado === 'OCUPADA' ? 'En uso' : 'Confirmada',
              },
              notas: rAct.notas || 'Reserva sincronizada en tiempo real',
            });
          }
        }
      }

      return {
        salaId: s.id,
        salaNombre: s.nombre,
        salaCodigo: s.codigo,
        capacidad: s.capacidad,
        estado: s.estado,
        habilitada: s.habilitada !== false && s.estado !== 'DESHABILITADA' && s.estado !== 'MANTENIMIENTO',
        motivo_deshabilitada: s.motivo_deshabilitada || '',
        reservas: reservasDeSala,
      };
    });
  }, [salas, reservasDelDia, fechaFiltro, hoyStr]);

  // KPIs calculados con datos reales en tiempo real
  const stats = useMemo(() => {
    const totalEnFecha = timelineData.reduce((acc, row) => acc + (row.reservas?.length || 0), 0);
    const enCurso = salas.filter((s) => (s.estado === 'OCUPADA' || s.reserva_actual) && s.habilitada !== false).length;
    const libres = salas.filter((s) => s.estado === 'LIBRE' && !s.reserva_actual && s.habilitada !== false).length;

    return {
      totalHoy: reservas.filter((r) => getLocalDateString(r.hora_inicio) === hoyStr).length,
      totalEnFecha,
      enCurso,
      libres,
      totalSalas: salas.length,
    };
  }, [salas, reservas, timelineData, hoyStr]);

  const handleCancelarSeleccionada = () => {
    if (!selectedReserva) return;
    setConfirmModal({
      isOpen: true,
      title: 'Cancelar Reserva de Sala',
      mensaje: `¿Estás seguro de cancelar la reserva del alumno ${selectedReserva.codigo_alumno}?`,
      detalle: `📍 Espacio: ${selectedReserva.sala_nombre} • ⏰ Horario: ${selectedReserva.horario} • 📅 Fecha: ${selectedReserva.fecha}`,
      tipo: 'danger',
      textoConfirmar: 'Sí, Cancelar Reserva',
      textoCancelar: 'No, mantener reserva',
      onConfirm: async () => {
        await cancelarReserva(selectedReserva.id, 'Cancelación manual por operador');
        setSelectedReserva(null);
      },
    });
  };

  const handleAbrirModal = (salaId = null, hora = null) => {
    setModalRoomId(salaId);
    setModalHour(hora);
    setModalOpen(true);
  };

  const handlePrevDay = () => setFechaFiltro(addDaysToDate(fechaFiltro, -1));
  const handleNextDay = () => setFechaFiltro(addDaysToDate(fechaFiltro, 1));
  const handleSetToday = () => setFechaFiltro(hoyStr);
  const handleSetTomorrow = () => setFechaFiltro(mananaStr);

  const esHoy = fechaFiltro === hoyStr;
  const esManana = fechaFiltro === mananaStr;

  return (
    <div className="page-view">
      {/* Header */}
      <div className="view-header">
        <div className="view-title-wrap">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h1>Gestión de Reservas y Cronograma</h1>
            {esHoy && (
              <span style={{ fontSize: '11px', fontWeight: 800, backgroundColor: '#dcfce7', color: '#15803d', padding: '3px 8px', borderRadius: '12px' }}>
                HOY
              </span>
            )}
            {esManana && (
              <span style={{ fontSize: '11px', fontWeight: 800, backgroundColor: '#ede9fe', color: '#6d28d9', padding: '3px 8px', borderRadius: '12px' }}>
                MAÑANA
              </span>
            )}
          </div>
          <p style={{ fontSize: '14px', color: '#1e293b', fontWeight: 600, margin: 0 }}>
            Supervisión horaria, aforo y administración de espacios presenciales sincronizados con la Base de Datos
          </p>
        </div>

        {/* Barra de Navegación de Fechas */}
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

          {/* Selector nativo con icono */}
          <div className="date-pill" style={{ display: 'flex', alignItems: 'center', gap: '8px', border: '1.5px solid #94a3b8', backgroundColor: '#ffffff' }}>
            <CalendarIcon size={16} color="#0f172a" />
            <input
              type="date"
              value={fechaFiltro}
              onChange={(e) => setFechaFiltro(e.target.value)}
              title="Seleccionar fecha específica"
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

          {tienePermiso(usuarioActual?.rol, PERMISOS.CREAR_RESERVA) && (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button
                onClick={() => {
                  setConfirmModal({
                    isOpen: true,
                    title: 'Vaciar Todo el Cronograma',
                    mensaje: '¿Deseas vaciar todas las reservas registradas en el sistema para iniciar en blanco?',
                    detalle: 'Esta acción liberará de inmediato todas las salas y te permitirá crear reservas limpias desde cero.',
                    tipo: 'danger',
                    textoConfirmar: 'Sí, Vaciar Cronograma',
                    textoCancelar: 'No, conservar reservas',
                    onConfirm: async () => {
                      await limpiarTodasLasReservas();
                      setSelectedReserva(null);
                    },
                  });
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 14px',
                  backgroundColor: '#ffffff',
                  border: '1.5px solid #ef4444',
                  borderRadius: '8px',
                  color: '#c8102e',
                  fontSize: '12.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  boxShadow: '0 1px 3px rgba(239, 68, 68, 0.1)',
                }}
                title="Limpiar todas las reservas del sistema para iniciar en blanco"
              >
                <Trash2 size={15} color="#c8102e" />
                <span>Limpiar Registros</span>
              </button>

              <button className="btn-utp-primary" onClick={() => handleAbrirModal()}>
                <Plus size={16} />
                <span>+ Nueva Reserva</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Banner de Aviso de Reservas para Mañana si estamos viendo Hoy */}
      {esHoy && reservasManana.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            color: '#1e40af',
            padding: '10px 16px',
            borderRadius: '10px',
            marginBottom: '14px',
            fontSize: '13px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <CalendarIcon size={18} color="#2563eb" />
            <span>
              Tienes <strong>{reservasManana.length} reserva(s) programada(s) para Mañana ({mananaStr})</strong>: {reservasManana.map((r) => `${r.titular_codigo || r.codigo_estudiante} (${formatHHmm(r.hora_inicio)})`).join(', ')}.
            </span>
          </div>
          <button
            onClick={handleSetTomorrow}
            style={{
              backgroundColor: '#1d4ed8',
              color: '#ffffff',
              border: 'none',
              padding: '6px 14px',
              borderRadius: '6px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Ver Cronograma de Mañana ({mananaStr}) →
          </button>
        </div>
      )}

      {/* Banner Informativo si se está viendo Mañana */}
      {esManana && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#f5f3ff',
            border: '1px solid #ddd6fe',
            color: '#5b21b6',
            padding: '10px 16px',
            borderRadius: '10px',
            marginBottom: '14px',
            fontSize: '13px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <CalendarIcon size={18} color="#7c3aed" />
            <span>
              Visualizando Cronograma de <strong>MAÑANA ({mananaStr})</strong> — {reservasDelDia.length} reserva(s) agendada(s) para este día.
            </span>
          </div>
          <button
            onClick={handleSetToday}
            style={{
              backgroundColor: '#7c3aed',
              color: '#ffffff',
              border: 'none',
              padding: '6px 14px',
              borderRadius: '6px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            ← Volver al Cronograma de Hoy ({hoyStr})
          </button>
        </div>
      )}

      {/* KPI Cards de Reservas */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top-row">
            <span className="kpi-label">{esHoy ? 'RESERVAS HOY' : (esManana ? 'RESERVAS MAÑANA' : 'RESERVAS EN FECHA')}</span>
            <div className="kpi-icon-pill blue">
              <CalendarIcon size={18} />
            </div>
          </div>
          <div className="kpi-value">{stats.totalEnFecha < 10 ? `0${stats.totalEnFecha}` : stats.totalEnFecha}</div>
          <span className="kpi-subtext">Reservas en {fechaFiltro}</span>
        </div>

        <div className="kpi-card">
          <div className="kpi-top-row">
            <span className="kpi-label">EN CURSO</span>
            <div className="kpi-icon-pill green">
              <UserCheck size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: '#059669' }}>
            {stats.enCurso < 10 ? `0${stats.enCurso}` : stats.enCurso}
          </div>
          <span className="kpi-subtext">Salas ocupadas actualmente</span>
        </div>

        <div className="kpi-card">
          <div className="kpi-top-row">
            <span className="kpi-label">SALAS LIBRES</span>
            <div className="kpi-icon-pill purple">
              <DoorOpen size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: '#7c3aed' }}>
            {stats.libres < 10 ? `0${stats.libres}` : stats.libres}
          </div>
          <span className="kpi-subtext">Disponibles de inmediato</span>
        </div>

        <div className="kpi-card">
          <div className="kpi-top-row">
            <span className="kpi-label">TOTAL ESPACIOS</span>
            <div className="kpi-icon-pill orange">
              <Clock size={18} />
            </div>
          </div>
          <div className="kpi-value">{stats.totalSalas < 10 ? `0${stats.totalSalas}` : stats.totalSalas}</div>
          <span className="kpi-subtext">Salas registradas en campus</span>
        </div>
      </div>

      {/* Grid Principal: Cronograma Matriz + Panel de Detalle */}
      <div className="dashboard-layout" style={{ gridTemplateColumns: '1fr 340px' }}>
        {/* Matriz de Cronograma */}
        <div className="timeline-container" style={{ overflowX: 'auto' }}>
          <div
            className="timeline-header-hours"
            style={{
              gridTemplateColumns: `110px repeat(${hours.length}, minmax(126px, 1fr))`,
            }}
          >
            <div style={{ textAlign: 'left', color: '#0f172a', fontWeight: 700 }}>SALA</div>
            {hours.map((h) => (
              <div key={h}>{h}</div>
            ))}
          </div>

          {timelineData.map((row) => (
            <div
              key={row.salaId}
              className="timeline-row"
              style={{
                gridTemplateColumns: `110px repeat(${hours.length}, minmax(126px, 1fr))`,
              }}
            >
              <div className="timeline-room-label" style={{ backgroundColor: row.habilitada ? undefined : '#fef2f2' }}>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>{row.salaNombre}</span>
                <span style={{ fontSize: '10px', color: '#64748b', display: 'block' }}>Cap. {row.capacidad}p</span>
                {!row.habilitada && (
                  <span
                    style={{
                      fontSize: '9px',
                      fontWeight: 800,
                      color: '#991b1b',
                      backgroundColor: '#fee2e2',
                      border: '1px solid #fca5a5',
                      padding: '1px 5px',
                      borderRadius: '4px',
                      display: 'inline-block',
                      marginTop: '3px',
                    }}
                  >
                    DESHABILITADA
                  </span>
                )}
              </div>
              {hours.map((hour, hIdx) => {
                // Verificar si alguna reserva de esta sala ocupa este bloque horario
                const overlapInfo = row.reservas
                  .map((r) => ({ res: r, ...checkSlotOverlap(hour, r.hora_inicio, r.hora_fin) }))
                  .find((item) => item.occupies);

                const res = overlapInfo?.res;
                const isSelected = selectedReserva && res && selectedReserva.id === res.id;

                return (
                  <div
                    key={hIdx}
                    className="timeline-slot"
                    onClick={() => {
                      if (!res && row.habilitada && tienePermiso(usuarioActual?.rol, PERMISOS.CREAR_RESERVA)) {
                        handleAbrirModal(row.salaId, hour);
                      }
                    }}
                    style={{
                      cursor: res ? 'pointer' : row.habilitada ? 'cell' : 'not-allowed',
                      backgroundColor: !res && !row.habilitada ? '#fef2f2' : undefined,
                      position: 'relative',
                    }}
                    title={
                      !res
                        ? row.habilitada
                          ? `Click para reservar ${row.salaNombre} a las ${hour} en fecha ${fechaFiltro}`
                          : `Sala deshabilitada (${row.motivo_deshabilitada || 'Mantenimiento'})`
                        : ''
                    }
                  >
                    {res && (
                      <div
                        className="reservation-block active"
                        style={{
                          backgroundColor: isSelected ? '#c8102e' : (res.estado?.codigo === 'EN_USO' ? '#065f46' : '#091a36'),
                          border: isSelected ? '2px solid #ef4444' : 'none',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'center',
                          padding: '5px 8px',
                          borderRadius: '6px',
                          opacity: overlapInfo.isStart ? 1 : 0.92,
                          boxShadow: '0 2px 4px rgba(0,0,0,0.18)',
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedReserva({
                            id: res.id,
                            sala_id: row.salaId,
                            sala_nombre: row.salaNombre,
                            codigo_alumno: res.titular_codigo || res.codigo_estudiante || 'U22233718',
                            estudiante: res.titular_nombre || res.nombre_estudiante || res.titular_codigo || 'Alumno UTP',
                            horario: `${formatHHmm(res.hora_inicio)} - ${formatHHmm(res.hora_fin)}`,
                            fecha: getLocalDateString(res.hora_inicio),
                            integrantes: res.cantidad_integrantes || 1,
                            estado: res.estado?.nombre || res.estado?.codigo || 'CONFIRMADA',
                            estado_codigo: res.estado?.codigo || 'CONFIRMADA',
                            notas: res.notas,
                          });
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', marginBottom: '3px' }}>
                          <strong
                            style={{
                              fontSize: '11px',
                              fontWeight: 800,
                              whiteSpace: 'nowrap',
                              color: '#ffffff',
                            }}
                          >
                            {row.salaNombre || res.sala_nombre || `Sala ${row.salaId}`}
                          </strong>
                          <span style={{ fontSize: '9.5px', color: '#93c5fd', fontWeight: 700, whiteSpace: 'nowrap' }}>
                            {res.titular_codigo || res.codigo_estudiante || ''}
                          </span>
                        </div>
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            color: '#e2e8f0',
                            whiteSpace: 'nowrap',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          ⏰ {formatHHmm(res.hora_inicio)} - {formatHHmm(res.hora_fin)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Panel Lateral: Detalle de Reserva */}
        <div className="panel-card" style={{ height: 'fit-content' }}>
          <div className="panel-header">
            <h3>Detalle de Reserva Seleccionada</h3>
          </div>

          {selectedReserva ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '46px',
                    height: '46px',
                    borderRadius: '50%',
                    backgroundColor: '#091a36',
                    color: 'white',
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '15px',
                  }}
                >
                  {(selectedReserva.codigo_alumno ? selectedReserva.codigo_alumno.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2) : 'UT').toUpperCase()}
                </div>
                <div>
                  <strong style={{ fontSize: '15px', color: '#0f172a', fontWeight: 800, display: 'block' }}>
                    {selectedReserva.codigo_alumno}
                  </strong>
                  <span style={{ fontSize: '12.5px', color: '#1e293b', fontWeight: 700 }}>
                    {selectedReserva.estudiante}
                  </span>
                </div>
              </div>

              <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '12px', border: '1.5px solid #cbd5e1' }}>
                <div style={{ fontSize: '11.5px', color: '#0f172a', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>
                  Espacio Asignado:
                </div>
                <div style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
                  {selectedReserva.sala_nombre}
                </div>
                <div style={{ fontSize: '13.5px', color: '#0f172a', fontWeight: 700, marginTop: '6px' }}>
                  ⏰ Horario: {selectedReserva.horario}
                </div>
                <div style={{ fontSize: '13px', color: '#1e293b', fontWeight: 700, marginTop: '3px' }}>
                  📅 Fecha: {selectedReserva.fecha}
                </div>
                <div style={{ fontSize: '13px', color: '#1e293b', fontWeight: 700, marginTop: '4px' }}>
                  👥 Aforo Registrado: <strong style={{ color: '#0f172a' }}>{selectedReserva.integrantes} persona(s)</strong>
                </div>
                {selectedReserva.notas && (
                  <div style={{ fontSize: '12.5px', color: '#1e293b', fontWeight: 600, marginTop: '8px', padding: '6px 10px', backgroundColor: '#ffffff', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
                    📝 Notas: "{selectedReserva.notas}"
                  </div>
                )}
              </div>

              {/* Estado de la Reserva */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  backgroundColor: selectedReserva.estado_codigo === 'CANCELADA' ? '#fef2f2' : '#ecfdf5',
                  border: `1.5px solid ${selectedReserva.estado_codigo === 'CANCELADA' ? '#fecaca' : '#a7f3d0'}`,
                  color: selectedReserva.estado_codigo === 'CANCELADA' ? '#991b1b' : '#065f46',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  fontSize: '13px',
                  fontWeight: 800,
                }}
              >
                <CheckCircle2 size={16} />
                <span>Estado: {selectedReserva.estado}</span>
              </div>

              {/* Control de Inicio de Sala y Tolerancia de 10 min */}
              {(() => {
                const sObj = salas.find((s) => s.id === Number(selectedReserva.sala_id));
                const puedeIniciar =
                  tienePermiso(usuarioActual?.rol, PERMISOS.CONFIRMAR_INGRESO) &&
                  selectedReserva.estado_codigo !== 'CANCELADA' &&
                  selectedReserva.estado_codigo !== 'EN_USO' &&
                  !sObj?.iniciada;

                if (!puedeIniciar) return null;

                // Calcular con la hora actual de la PC
                const ahora = new Date();
                const ahoraMin = ahora.getHours() * 60 + ahora.getMinutes();
                const ahoraSeg = ahora.getSeconds();

                let inicioMin = null;
                let horaHabilitacion = '';
                if (selectedReserva.horario) {
                  const [hiStr] = selectedReserva.horario.split('-').map((s) => s.trim());
                  const [hH, hM] = hiStr.split(':').map(Number);
                  if (!isNaN(hH) && !isNaN(hM)) {
                    inicioMin = hH * 60 + hM;
                    const habMinTotal = (inicioMin - 5 + 1440) % 1440;
                    const habH = String(Math.floor(habMinTotal / 60)).padStart(2, '0');
                    const habM = String(habMinTotal % 60).padStart(2, '0');
                    horaHabilitacion = `${habH}:${habM}`;
                  }
                }

                const diffMin = inicioMin !== null ? inicioMin - ahoraMin : 0;
                const esConAnticipacion = diffMin > 5;
                const enTolerancia = diffMin <= 0 && diffMin >= -10;
                const segTolerancia = Math.max(0, 600 - (Math.abs(diffMin) * 60 + ahoraSeg));

                // 1. Si faltan más de 5 minutos: botón bloqueado (se habilita 5 min antes)
                if (esConAnticipacion) {
                  return (
                    <div style={{ marginTop: '4px' }}>
                      <button
                        className="btn-room-action"
                        disabled
                        style={{
                          width: '100%',
                          padding: '10px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                          fontWeight: 700,
                          fontSize: '12.5px',
                          backgroundColor: '#f1f5f9',
                          color: '#64748b',
                          border: '1.5px solid #cbd5e1',
                          borderRadius: '8px',
                          cursor: 'not-allowed',
                        }}
                      >
                        <Lock size={15} color="#94a3b8" />
                        <span>Iniciar Sala (Se habilita a las {horaHabilitacion})</span>
                      </button>
                      <span style={{ fontSize: '11px', color: '#64748b', textAlign: 'center', display: 'block', marginTop: '4px' }}>
                        🔒 Se habilitará automáticamente 5 minutos antes del inicio ({horaHabilitacion})
                      </span>
                    </div>
                  );
                }

                // 2. Si estamos en la tolerancia de 10 min tras la hora de inicio
                if (enTolerancia) {
                  const m = Math.floor(segTolerancia / 60);
                  const s = String(segTolerancia % 60).padStart(2, '0');

                  return (
                    <div
                      style={{
                        backgroundColor: '#fffbeb',
                        border: '1.5px solid #fcd34d',
                        borderRadius: '10px',
                        padding: '12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '12px', color: '#92400e', display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <Clock size={14} color="#b45309" /> TOLERANCIA DE INICIO (10 MIN):
                        </strong>
                        <span style={{ fontSize: '13.5px', color: '#b45309', fontWeight: 800, fontFamily: 'monospace' }}>
                          {m}:{s} min
                        </span>
                      </div>
                      <span style={{ fontSize: '11.5px', color: '#78350f', lineHeight: 1.35 }}>
                        Si la sala no se inicia en <strong>10 minutos</strong> desde la hora de la reserva, la sala se liberará automáticamente.
                      </span>

                      <button
                        className="btn-utp-primary"
                        style={{
                          padding: '10px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                          fontWeight: 800,
                          fontSize: '13px',
                          backgroundColor: '#059669',
                          marginTop: '4px',
                          boxShadow: '0 2px 8px rgba(5, 150, 105, 0.35)',
                        }}
                        onClick={() => (iniciarSala || confirmarIngresoSala)(sObj ? sObj.id : Number(selectedReserva.sala_id), selectedReserva.id)}
                      >
                        <Play size={16} fill="white" />
                        <span>Iniciar Sala</span>
                      </button>
                    </div>
                  );
                }

                // 3. Ventana de 5 minutos antes (llegada anticipada)
                return (
                  <div style={{ marginTop: '2px' }}>
                    <button
                      className="btn-utp-primary"
                      style={{
                        width: '100%',
                        padding: '10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        fontWeight: 800,
                        fontSize: '13px',
                        backgroundColor: '#059669',
                        boxShadow: '0 2px 8px rgba(5, 150, 105, 0.25)',
                      }}
                      onClick={() => (iniciarSala || confirmarIngresoSala)(sObj ? sObj.id : Number(selectedReserva.sala_id), selectedReserva.id)}
                    >
                      <Play size={16} fill="white" />
                      <span>Iniciar Sala (Llegada Anticipada)</span>
                    </button>
                    <span style={{ fontSize: '10.5px', color: '#047857', fontWeight: 600, textAlign: 'center', display: 'block', marginTop: '4px' }}>
                      ⚡ Habilitado 5 min antes para confirmar llegada de alumnos
                    </span>
                  </div>
                );
              })()}

              {tienePermiso(usuarioActual?.rol, PERMISOS.LIBERAR_SALA) && selectedReserva.estado_codigo !== 'CANCELADA' && (
                <button
                  className="btn-room-action btn-danger"
                  style={{ padding: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: 800, fontSize: '13px' }}
                  onClick={handleCancelarSeleccionada}
                >
                  <Trash2 size={15} />
                  <span>Cancelar / Liberar Reserva</span>
                </button>
              )}
            </div>
          ) : (
            <p style={{ fontSize: '13.5px', color: '#1e293b', fontWeight: 600, lineHeight: 1.5 }}>
              Selecciona cualquier bloque de reserva en la matriz del cronograma para ver sus detalles completos, o haz click en un bloque libre para agendar.
            </p>
          )}
        </div>
      </div>

      {/* Modal Nueva Reserva con callback de éxito que actualiza la fecha automáticamente */}
      <ModalNuevaReserva
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setModalRoomId(null);
          setModalHour(null);
        }}
        onSuccess={(fecha, nuevaReserva) => {
          if (fecha) {
            setFechaFiltro(fecha);
          }
          if (nuevaReserva) {
            setSelectedReserva({
              id: nuevaReserva.id,
              sala_id: nuevaReserva.sala_id,
              sala_nombre: nuevaReserva.sala_nombre || `Sala ${nuevaReserva.sala_id}`,
              codigo_alumno: nuevaReserva.titular_codigo || nuevaReserva.codigo_estudiante || 'U202110456',
              estudiante: nuevaReserva.titular_nombre || nuevaReserva.nombre_estudiante || nuevaReserva.titular_codigo || 'Alumno UTP',
              horario: `${formatHHmm(nuevaReserva.hora_inicio)} - ${formatHHmm(nuevaReserva.hora_fin)}`,
              fecha: getLocalDateString(nuevaReserva.hora_inicio),
              integrantes: nuevaReserva.cantidad_integrantes || 1,
              estado: nuevaReserva.estado?.nombre || nuevaReserva.estado?.codigo || 'CONFIRMADA',
              estado_codigo: nuevaReserva.estado?.codigo || 'CONFIRMADA',
              notas: nuevaReserva.notas,
            });
          }
        }}
        preselectedRoomId={modalRoomId}
        preselectedHour={modalHour}
        preselectedDate={fechaFiltro}
      />

      {/* Modal de Confirmación Estilizado para Cancelar o Vaciar */}
      <ModalConfirmacion
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        mensaje={confirmModal.mensaje}
        detalle={confirmModal.detalle}
        tipo={confirmModal.tipo}
        textoConfirmar={confirmModal.textoConfirmar}
        textoCancelar={confirmModal.textoCancelar}
      />

      {/* 4. Tabla / Listado Global de Todas las Reservas Registradas */}
      <div className="panel-card" style={{ marginTop: '24px' }}>
        <div className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h3>Listado Completo de Reservas Registradas ({reservas.length})</h3>
            <span style={{ fontSize: '12.5px', color: '#1e293b', fontWeight: 600 }}>
              Base de datos y estado en tiempo real. Haz click en "Ver en Cronograma" para ubicar cualquier reserva directamente.
            </span>
          </div>
          {fechasConReservas.length > 0 && (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {fechasConReservas.map((f) => {
                const count = (reservas || []).filter((r) => (r.fecha || getLocalDateString(r.hora_inicio)) === f && r.estado?.codigo !== 'CANCELADA').length;
                const isSelected = fechaFiltro === f;
                const label = f === hoyStr ? 'Hoy' : (f === mananaStr ? 'Mañana' : f);
                return (
                  <button
                    key={f}
                    onClick={() => setFechaFiltro(f)}
                    style={{
                      padding: '5px 12px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      borderRadius: '16px',
                      border: isSelected ? '1px solid #2563eb' : '1px solid #cbd5e1',
                      backgroundColor: isSelected ? '#1e3a8a' : '#f1f5f9',
                      color: isSelected ? '#ffffff' : '#334155',
                      cursor: 'pointer',
                    }}
                  >
                    📅 {label} ({count})
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div style={{ overflowX: 'auto', marginTop: '12px' }}>
          {reservas.length === 0 ? (
            <div style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>
              No hay reservas registradas en el sistema. Puedes crear una haciendo clic en "+ Nueva Reserva".
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e2e8f0', color: '#475569', fontSize: '12px' }}>
                  <th style={{ padding: '10px' }}>Código UTP</th>
                  <th style={{ padding: '10px' }}>Estudiante</th>
                  <th style={{ padding: '10px' }}>Sala</th>
                  <th style={{ padding: '10px' }}>Fecha</th>
                  <th style={{ padding: '10px' }}>Horario</th>
                  <th style={{ padding: '10px' }}>Aforo</th>
                  <th style={{ padding: '10px' }}>Estado</th>
                  <th style={{ padding: '10px', textAlign: 'right' }}>Acción</th>
                </tr>
              </thead>
              <tbody>
                {reservas.map((r) => {
                  const fechaR = r.fecha || getLocalDateString(r.hora_inicio);
                  const isCurrent = fechaR === fechaFiltro;
                  const codEstudiante = r.titular_codigo || r.codigo_estudiante || 'U202110456';
                  const nomEstudiante = r.titular_nombre || r.nombre_estudiante || codEstudiante;
                  const salaNom = r.sala_nombre || salas.find((s) => s.id === Number(r.sala_id ?? r.salaId))?.nombre || `Sala ${r.sala_id}`;
                  const estadoNombre = r.estado?.nombre || r.estado?.codigo || r.estado || 'CONFIRMADA';
                  const estadoCodigo = r.estado?.codigo || r.estado || 'CONFIRMADA';

                  return (
                    <tr
                      key={r.id}
                      style={{
                        borderBottom: '1px solid #f1f5f9',
                        backgroundColor: isCurrent ? '#f8fafc' : 'transparent',
                      }}
                    >
                      <td style={{ padding: '10px', fontWeight: 700, color: '#091a36' }}>{codEstudiante}</td>
                      <td style={{ padding: '10px', color: '#334155' }}>{nomEstudiante}</td>
                      <td style={{ padding: '10px', fontWeight: 600 }}>{salaNom}</td>
                      <td style={{ padding: '10px' }}>
                        <span style={{
                          padding: '3px 8px',
                          borderRadius: '10px',
                          fontSize: '11px',
                          fontWeight: 700,
                          backgroundColor: fechaR === hoyStr ? '#dcfce7' : (fechaR === mananaStr ? '#ede9fe' : '#f1f5f9'),
                          color: fechaR === hoyStr ? '#15803d' : (fechaR === mananaStr ? '#6d28d9' : '#475569')
                        }}>
                          {fechaR === hoyStr ? 'Hoy' : (fechaR === mananaStr ? 'Mañana' : fechaR)} ({fechaR})
                        </span>
                      </td>
                      <td style={{ padding: '10px', fontWeight: 600, color: '#0f172a' }}>
                        {formatHHmm(r.hora_inicio)} - {formatHHmm(r.hora_fin)}
                      </td>
                      <td style={{ padding: '10px' }}>{r.cantidad_integrantes || 1} pers.</td>
                      <td style={{ padding: '10px' }}>
                        <span style={{
                          padding: '3px 8px',
                          borderRadius: '12px',
                          fontSize: '11px',
                          fontWeight: 700,
                          backgroundColor: estadoCodigo === 'CANCELADA' ? '#fef2f2' : (estadoCodigo === 'EN_USO' ? '#ecfdf5' : '#eff6ff'),
                          color: estadoCodigo === 'CANCELADA' ? '#991b1b' : (estadoCodigo === 'EN_USO' ? '#047857' : '#1d4ed8')
                        }}>
                          {estadoNombre}
                        </span>
                      </td>
                      <td style={{ padding: '10px', textAlign: 'right' }}>
                        <button
                          onClick={() => {
                            setFechaFiltro(fechaR);
                            setSelectedReserva({
                              id: r.id,
                              sala_id: r.sala_id ?? r.salaId,
                              sala_nombre: salaNom,
                              codigo_alumno: codEstudiante,
                              estudiante: nomEstudiante,
                              horario: `${formatHHmm(r.hora_inicio)} - ${formatHHmm(r.hora_fin)}`,
                              fecha: fechaR,
                              integrantes: r.cantidad_integrantes || 1,
                              estado: estadoNombre,
                              estado_codigo: estadoCodigo,
                              notas: r.notas,
                            });
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          style={{
                            padding: '6px 14px',
                            backgroundColor: '#091a36',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          Ver en Cronograma →
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
