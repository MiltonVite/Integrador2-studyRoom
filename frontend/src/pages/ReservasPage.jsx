import React, { useState, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  UserCheck,
  UserX,
  Plus,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertCircle,
  DoorOpen,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ModalNuevaReserva } from '../components/ModalNuevaReserva';
import { tienePermiso, PERMISOS } from '../utils/permisos';

export const ReservasPage = () => {
  const { salas, reservas, cancelarReserva, usuarioActual } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedReserva, setSelectedReserva] = useState(null);
  const [fechaFiltro, setFechaFiltro] = useState(new Date().toISOString().split('T')[0]);

  // Horario del campus universitario de 07:00 AM a 09:00 PM (bloques por hora)
  const hours = [
    '07:00',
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

  // Helper para formatear hora ISO a HH:mm
  const formatHHmm = (dateStr) => {
    if (!dateStr) return '--:--';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) {
      // Si ya viene en formato HH:mm o similar
      return dateStr.slice(0, 5);
    }
    const h = d.getHours().toString().padStart(2, '0');
    const m = d.getMinutes().toString().padStart(2, '0');
    return `${h}:${m}`;
  };

  // Filtrar reservas que corresponden a la fecha seleccionada
  const reservasDelDia = useMemo(() => {
    if (!Array.isArray(reservas)) return [];
    return reservas.filter((r) => {
      if (!r.hora_inicio) return false;
      // Excluir canceladas si se desea, o mantenerlas marcadas
      const d = new Date(r.hora_inicio);
      if (isNaN(d.getTime())) return false;
      const rFecha = d.toISOString().split('T')[0];
      return rFecha === fechaFiltro;
    });
  }, [reservas, fechaFiltro]);

  // Mapear cada sala con sus reservas reales de la BD
  const timelineData = useMemo(() => {
    return salas.map((s) => {
      // Buscar reservas de la base de datos para esta sala en la fecha seleccionada
      const reservasDeSala = reservasDelDia.filter((r) => Number(r.sala_id) === Number(s.id));
      return {
        salaId: s.id,
        salaNombre: s.nombre,
        reservas: reservasDeSala,
      };
    });
  }, [salas, reservasDelDia]);

  // KPIs calculados con datos reales de la BD
  const stats = useMemo(() => {
    const fechaHoy = new Date().toISOString().split('T')[0];
    const totalHoy = (reservas || []).filter((r) => {
      if (!r.hora_inicio) return false;
      const d = new Date(r.hora_inicio);
      return !isNaN(d.getTime()) && d.toISOString().split('T')[0] === fechaHoy && r.estado?.codigo !== 'CANCELADA';
    }).length;

    const enCurso = salas.filter((s) => s.estado === 'OCUPADA' || s.reserva_actual).length;
    const libres = salas.filter((s) => s.estado === 'LIBRE').length;

    return {
      totalHoy,
      enCurso,
      libres,
      totalSalas: salas.length,
    };
  }, [salas, reservas]);

  const handleCancelarSeleccionada = async () => {
    if (!selectedReserva) return;
    if (window.confirm(`¿Estás seguro de cancelar la reserva de ${selectedReserva.codigo_alumno} en ${selectedReserva.sala_nombre}?`)) {
      await cancelarReserva(selectedReserva.id, 'Cancelación manual por operador');
      setSelectedReserva(null);
    }
  };

  return (
    <div className="page-view">
      {/* Header */}
      <div className="view-header">
        <div className="view-title-wrap">
          <h1>Gestión de Reservas y Calendario</h1>
          <p>Supervisión horaria, aforo y administración de espacios presenciales desde la Base de Datos</p>
        </div>
        <div className="view-actions-row">
          <div className="date-pill" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CalendarIcon size={16} color="#64748b" />
            <input
              type="date"
              value={fechaFiltro}
              onChange={(e) => setFechaFiltro(e.target.value)}
              title="Filtrar fecha del calendario"
              style={{
                border: 'none',
                background: 'transparent',
                fontSize: '13px',
                fontWeight: 600,
                color: '#334155',
                cursor: 'pointer',
                outline: 'none',
              }}
            />
          </div>
          {tienePermiso(usuarioActual?.rol, PERMISOS.CREAR_RESERVA) && (
            <button className="btn-utp-primary" onClick={() => setModalOpen(true)}>
              <Plus size={16} />
              <span>Nueva Reserva</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards de Reservas */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top-row">
            <span className="kpi-label">RESERVAS HOY</span>
            <div className="kpi-icon-pill blue">
              <CalendarIcon size={18} />
            </div>
          </div>
          <div className="kpi-value">{stats.totalHoy < 10 ? `0${stats.totalHoy}` : stats.totalHoy}</div>
          <span className="kpi-subtext">Total de bloques programados hoy</span>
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

      {/* Grid Principal: Timeline + Detalle */}
      <div className="dashboard-layout" style={{ gridTemplateColumns: '1fr 340px' }}>
        {/* Matriz de Tiempo */}
        <div className="timeline-container" style={{ overflowX: 'auto' }}>
          <div
            className="timeline-header-hours"
            style={{
              gridTemplateColumns: `100px repeat(${hours.length}, minmax(75px, 1fr))`,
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
                gridTemplateColumns: `100px repeat(${hours.length}, minmax(75px, 1fr))`,
              }}
            >
              <div className="timeline-room-label">{row.salaNombre}</div>
              {hours.map((hour, hIdx) => {
                const hourNum = parseInt(hour.split(':')[0], 10);
                
                // Buscar si alguna reserva de esta sala comenzó en esta hora
                const res = row.reservas.find((r) => {
                  if (r.estado?.codigo === 'CANCELADA') return false;
                  const d = new Date(r.hora_inicio);
                  return d.getHours() === hourNum;
                });

                const isSelected = selectedReserva && res && selectedReserva.id === res.id;

                return (
                  <div key={hIdx} className="timeline-slot">
                    {res && (
                      <div
                        className={`reservation-block active`}
                        style={{
                          backgroundColor: isSelected ? '#c8102e' : '#091a36',
                          border: isSelected ? '2px solid #ef4444' : 'none',
                          cursor: 'pointer',
                        }}
                        onClick={() =>
                          setSelectedReserva({
                            id: res.id,
                            sala_id: row.salaId,
                            sala_nombre: row.salaNombre,
                            codigo_alumno: res.titular_codigo || 'U202110456',
                            estudiante: res.titular_nombre || res.titular_codigo || 'Alumno UTP',
                            horario: `${formatHHmm(res.hora_inicio)} - ${formatHHmm(res.hora_fin)}`,
                            integrantes: res.cantidad_integrantes || 1,
                            estado: res.estado?.nombre || res.estado?.codigo || 'CONFIRMADA',
                            estado_codigo: res.estado?.codigo || 'CONFIRMADA',
                            personas_detectadas: res.cantidad_integrantes || 1,
                            notas: res.notas,
                          })
                        }
                      >
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {res.titular_codigo || 'Alumno UTP'}
                        </span>
                        <span style={{ fontSize: '9px', opacity: 0.85, fontWeight: 500 }}>
                          {formatHHmm(res.hora_inicio)} - {formatHHmm(res.hora_fin)}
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
                  <strong style={{ fontSize: '15px', color: '#0f172a', display: 'block' }}>
                    {selectedReserva.codigo_alumno}
                  </strong>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    Código Institucional UTP
                  </span>
                </div>
              </div>

              <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Espacio Asignado:</div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                  {selectedReserva.sala_nombre}
                </div>
                <div style={{ fontSize: '13px', color: '#334155', fontWeight: 600, marginTop: '4px' }}>
                  Horario: {selectedReserva.horario}
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                  Aforo Registrado: <strong>{selectedReserva.integrantes} persona(s)</strong>
                </div>
                {selectedReserva.notas && (
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px', fontStyle: 'italic' }}>
                    Notas: "{selectedReserva.notas}"
                  </div>
                )}
              </div>

              {/* Estado de la Reserva */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  backgroundColor: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  color: '#065f46',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  fontSize: '12px',
                  fontWeight: 700,
                }}
              >
                <CheckCircle2 size={16} />
                <span>Estado: {selectedReserva.estado} (Registrado en BD)</span>
              </div>

              {tienePermiso(usuarioActual?.rol, PERMISOS.LIBERAR_SALA) && (
                <button
                  className="btn-room-action btn-danger"
                  style={{ padding: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                  onClick={handleCancelarSeleccionada}
                >
                  <Trash2 size={15} />
                  <span>Cancelar / Liberar Reserva</span>
                </button>
              )}
            </div>
          ) : (
            <p style={{ fontSize: '13px', color: '#64748b' }}>
              Selecciona cualquier bloque de reserva en la matriz del calendario para ver los detalles reales de la Base de Datos.
            </p>
          )}
        </div>
      </div>

      {/* Modal Nueva Reserva */}
      <ModalNuevaReserva isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
};
