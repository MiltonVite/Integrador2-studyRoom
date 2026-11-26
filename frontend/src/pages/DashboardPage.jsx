import React, { useState } from 'react';
import {
  Monitor,
  PenTool,
  Users,
  Plus,
  Clock,
  AlertTriangle,
  DoorOpen,
  UserCheck,
  TrendingUp,
  Camera,
  Calendar as CalendarIcon,
  CheckCircle2,
  Sparkles,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ModalNuevaReserva } from '../components/ModalNuevaReserva';
import { ModalConfirmarLiberacion } from '../components/ModalConfirmarLiberacion';
import { ModalAgregarEstudiante } from '../components/ModalAgregarEstudiante';

export const DashboardPage = ({ onNavigateToAlerts, onNavigateToEspera }) => {
  const { salas, alertas, listaEspera, usuarioActual } = useApp();
  const [modalReservaOpen, setModalReservaOpen] = useState(false);
  const [modalLiberarOpen, setModalLiberarOpen] = useState(false);
  const [modalAgregarEstudianteOpen, setModalAgregarEstudianteOpen] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState(null);
  const [salaParaLiberar, setSalaParaLiberar] = useState(null);
  const [salaParaAgregar, setSalaParaAgregar] = useState(null);

  // Cálculos en tiempo real
  const totalSalas = salas.length;
  const libres = salas.filter((s) => s.estado === 'LIBRE').length;
  const ocupadas = salas.filter((s) => s.estado === 'OCUPADA' || s.estado === 'PROTOCOLO_LIBERACION').length;
  const totalAlertas = alertas.filter((a) => a.estado === 'PENDIENTE').length;
  const tasaOcupacion = totalSalas > 0 ? Math.round((ocupadas / totalSalas) * 100) : 0;

  const handleOpenReserva = (roomId) => {
    setSelectedRoomId(roomId);
    setModalReservaOpen(true);
  };

  const handleSolicitarLiberacion = (sala) => {
    setSalaParaLiberar(sala);
    setModalLiberarOpen(true);
  };

  const formatTimer = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="page-view">
      {/* 1. Hero Welcome Card */}
      <div className="hero-welcome-card">
        <div className="hero-text-wrap">
          <div className="hero-title-row">
            <h1>¡Hola, {usuarioActual?.nombre_completo || 'Usuario'}!</h1>
            <span className="role-badge-pill">{usuarioActual?.rol || 'Administrador'}</span>
          </div>
          <p>Resumen general y métricas del sistema inteligente de salas de estudio con IA.</p>
        </div>

        <div className="hero-actions-row">
          <div className="date-pill">
            <CalendarIcon size={16} color="#64748b" />
            <span>{new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          </div>
          <button className="btn-utp-primary" onClick={() => handleOpenReserva(null)}>
            <Plus size={16} />
            <span>+ Reservar Nueva Sala</span>
          </button>
        </div>
      </div>

      {/* 2. KPI Cards (Estilo Limpio de la Imagen de Referencia) */}
      <div className="kpi-grid">
        {/* KPI 1: TOTAL SALAS */}
        <div className="kpi-card">
          <div className="kpi-top-row">
            <span className="kpi-label">TOTAL SALAS</span>
            <div className="kpi-icon-pill blue">
              <DoorOpen size={18} />
            </div>
          </div>
          <div className="kpi-value">{totalSalas < 10 ? `0${totalSalas}` : totalSalas}</div>
          <span className="kpi-subtext">Salas de estudio habilitadas</span>
        </div>

        {/* KPI 2: SALAS DISPONIBLES */}
        <div className="kpi-card">
          <div className="kpi-top-row">
            <span className="kpi-label">DISPONIBLES</span>
            <div className="kpi-icon-pill green">
              <UserCheck size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: '#059669' }}>
            {libres < 10 ? `0${libres}` : libres}
          </div>
          <span className="kpi-subtext">Espacios libres para reserva</span>
        </div>

        {/* KPI 3: TASA DE OCUPACIÓN */}
        <div className="kpi-card">
          <div className="kpi-top-row">
            <span className="kpi-label">% OCUPACIÓN</span>
            <div className="kpi-icon-pill purple">
              <TrendingUp size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: '#7c3aed' }}>
            {tasaOcupacion}%
          </div>
          <span className="kpi-subtext">{ocupadas} salas con estudiantes</span>
        </div>

        {/* KPI 4: INCIDENCIAS IA */}
        <div className="kpi-card">
          <div className="kpi-top-row">
            <span className="kpi-label">INCIDENCIAS IA</span>
            <div className="kpi-icon-pill red">
              <ShieldAlert size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: '#dc2626' }}>
            {totalAlertas < 10 ? `0${totalAlertas}` : totalAlertas}
          </div>
          <span className="kpi-subtext">Reportes de abandono o alimentos</span>
        </div>
      </div>

      {/* 3. Sección de Analítica y Estado de Salas */}
      <div className="section-divider-title">MONITOREO DE SALAS EN TIEMPO REAL</div>

      <div className="dashboard-layout">
        {/* Grilla de Salas Físicas */}
        <div className="rooms-grid">
          {salas.map((sala) => {
            const isLibre = sala.estado === 'LIBRE' && !sala.reserva_actual;
            const isProtocolo = sala.estado === 'PROTOCOLO_LIBERACION';
            const hasReserva = !!sala.reserva_actual || sala.estado === 'OCUPADA' || sala.estado === 'RESERVADA';
            const aforoActual = sala.reserva_actual?.integrantes || sala.ocupantes_actuales || (hasReserva ? 1 : 0);
            const aforoMax = sala.capacidad || 6;
            const espaciosLibres = Math.max(0, aforoMax - aforoActual);

            return (
              <div key={sala.id} className="room-card">
                <div className="room-card-header">
                  <span className="room-index-tag">SALA {sala.numero}</span>
                  {isLibre && <span className="status-pill free">• LIBRE</span>}
                  {hasReserva && !isProtocolo && (
                    <span className="status-pill occupied">
                      • {sala.estado === 'RESERVADA' ? 'RESERVADA' : 'OCUPADA'}
                    </span>
                  )}
                  {isProtocolo && <span className="status-pill protocol">• LIBERANDO IA</span>}
                </div>

                <div className="room-name">{sala.nombre}</div>

                {/* Equipamiento */}
                <div className="equipment-row">
                  <span className="equipment-badge">
                    <Monitor size={12} /> PC Completa
                  </span>
                  <span className="equipment-badge">
                    <PenTool size={12} /> Pizarra
                  </span>
                </div>

                <div className="capacity-info">
                  <Users size={14} />
                  <span>Capacidad máxima: {sala.capacidad} personas</span>
                </div>

                {/* Detalles de la Reserva y Estudiantes Ocupantes */}
                {hasReserva && (
                  <div className="occupancy-time-box" style={{ marginTop: '10px' }}>
                    {/* Titular */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>Titular:</span>
                      <strong style={{ fontSize: '12px', color: '#091a36' }}>
                        {sala.reserva_actual?.codigo_alumno || 'U22233718'}
                      </strong>
                    </div>

                    {/* Horario */}
                    {sala.reserva_actual?.hora_inicio && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <span style={{ fontSize: '11px', color: '#64748b' }}>Horario:</span>
                        <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#334155' }}>
                          {sala.reserva_actual.hora_inicio} - {sala.reserva_actual.hora_fin}
                        </span>
                      </div>
                    )}

                    {/* Tiempo restante */}
                    {sala.tiempo_restante_min > 0 && (
                      <div className="time-row" style={{ marginBottom: '4px' }}>
                        <span style={{ color: '#64748b', fontSize: '11px' }}>Tiempo restante:</span>
                        <strong style={{ color: '#0f172a', fontSize: '11px' }}>{sala.tiempo_restante_min} min</strong>
                      </div>
                    )}

                    {/* Aforo / Ocupación Visual */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '4px' }}>
                      <span style={{ color: '#64748b' }}>Aforo reservado:</span>
                      <strong style={{ color: aforoActual >= aforoMax ? '#c8102e' : '#059669' }}>
                        {aforoActual} / {aforoMax} personas
                      </strong>
                    </div>
                    <div className="progress-bar-bg" style={{ height: '6px', marginBottom: '8px' }}>
                      <div
                        className="progress-bar-fill"
                        style={{
                          width: `${Math.min(100, (aforoActual / aforoMax) * 100)}%`,
                          backgroundColor: aforoActual >= aforoMax ? '#c8102e' : '#059669',
                        }}
                      ></div>
                    </div>

                    {/* Lista de Códigos de Estudiantes en la Sala */}
                    <div>
                      <div style={{ fontSize: '10px', color: '#64748b', fontWeight: 700, marginBottom: '4px' }}>
                        ALUMNOS EN LA SALA ({aforoActual}):
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {sala.reserva_actual?.codigo_alumno && (
                          <span
                            style={{
                              backgroundColor: '#091a36',
                              color: 'white',
                              fontSize: '10px',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontWeight: 700,
                            }}
                          >
                            {sala.reserva_actual.codigo_alumno} (Titular)
                          </span>
                        )}
                        {(sala.reserva_actual?.acompanantes || []).map((acomp, idx) => (
                          <span
                            key={idx}
                            style={{
                              backgroundColor: '#f1f5f9',
                              color: '#1e293b',
                              fontSize: '10px',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontWeight: 600,
                              border: '1px solid #cbd5e1',
                            }}
                          >
                            {acomp}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Protocolo Sala Libre Activado */}
                {isProtocolo && (
                  <div className="protocol-banner">
                    <div className="protocol-header">
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Camera size={13} /> Protocolo Sala Libre:
                      </span>
                      <span className="protocol-timer">{formatTimer(sala.protocolo_segundos)}</span>
                    </div>
                    <p className="protocol-text">
                      Alumnos salieron antes. Liberando automáticamente en {formatTimer(sala.protocolo_segundos)} min.
                    </p>
                  </div>
                )}

                {/* Botones de Acción */}
                {hasReserva ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '10px' }}>
                    {espaciosLibres > 0 && (
                      <button
                        className="btn-utp-secondary"
                        style={{
                          padding: '7px 10px',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          border: '1px dashed #c8102e',
                          color: '#c8102e',
                          backgroundColor: '#fff5f5',
                          borderRadius: '8px',
                          cursor: 'pointer',
                        }}
                        onClick={() => {
                          setSalaParaAgregar(sala);
                          setModalAgregarEstudianteOpen(true);
                        }}
                      >
                        <UserPlus size={14} />
                        <span>+ Añadir Estudiante ({espaciosLibres} libre{espaciosLibres > 1 ? 's' : ''})</span>
                      </button>
                    )}
                    <button className="btn-room-action btn-danger" onClick={() => handleSolicitarLiberacion(sala)}>
                      <span>Liberar Sala Inmediatamente</span>
                    </button>
                  </div>
                ) : (
                  <button className="btn-room-action" onClick={() => handleOpenReserva(sala.id)}>
                    <span className="utp-tag">UTP</span>
                    <span>Reservar ahora (1h - 2h)</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Panel Lateral Derecho: Incidencias + Lista de Espera */}
        <div className="right-sidebar-panel">
          {/* Panel Alertas IA */}
          <div className="panel-card">
            <div className="panel-header">
              <h3>
                <AlertTriangle size={16} color="#c8102e" /> Incidencias IA
              </h3>
              <span className="panel-link" onClick={onNavigateToAlerts}>
                Ver todas →
              </span>
            </div>

            <div className="alerts-list">
              {alertas.slice(0, 3).map((alerta) => (
                <div
                  key={alerta.id}
                  className={`alert-item-card ${
                    alerta.severidad === 'CRITICA'
                      ? 'critica'
                      : alerta.severidad === 'IMPORTANTE'
                      ? 'advertencia'
                      : 'informativa'
                  }`}
                  onClick={onNavigateToAlerts}
                >
                  <div className="alert-item-title">
                    <span>{alerta.titulo}</span>
                    <span style={{ fontSize: '10.5px', color: '#94a3b8' }}>{alerta.hora}</span>
                  </div>
                  <p className="alert-item-desc">{alerta.descripcion}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Panel Lista de Espera */}
          <div className="panel-card">
            <div className="panel-header">
              <h3>
                <Users size={16} color="#2563eb" /> Lista de Espera
              </h3>
              <span className="panel-link" onClick={onNavigateToEspera}>
                Gestionar →
              </span>
            </div>

            <div className="waitlist-items">
              {listaEspera.map((item) => (
                <div key={item.id} className="waitlist-row">
                  <div className="waitlist-user">
                    <div className="waitlist-avatar">#{item.prioridad}</div>
                    <div className="waitlist-meta">
                      <strong>{item.nombre}</strong>
                      <span>{item.codigo} • {item.integrantes} prs.</span>
                    </div>
                  </div>
                  <span className="waitlist-room-pill">{item.sala_deseada}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Modal Nueva Reserva */}
      <ModalNuevaReserva
        isOpen={modalReservaOpen}
        onClose={() => setModalReservaOpen(false)}
        preselectedRoomId={selectedRoomId}
      />

      {/* Modal de Confirmación de Liberación de Sala */}
      <ModalConfirmarLiberacion
        isOpen={modalLiberarOpen}
        onClose={() => setModalLiberarOpen(false)}
        sala={salaParaLiberar}
      />

      {/* Modal para Añadir Estudiante Adicional a la Sala */}
      <ModalAgregarEstudiante
        isOpen={modalAgregarEstudianteOpen}
        onClose={() => {
          setModalAgregarEstudianteOpen(false);
          setSalaParaAgregar(null);
        }}
        sala={salaParaAgregar}
      />
    </div>
  );
};
