import React, { useState, useEffect } from 'react';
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
  Play,
  Lock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatHHmm } from '../utils/dateUtils';
import { ModalNuevaReserva } from '../components/ModalNuevaReserva';
import { ModalConfirmarLiberacion } from '../components/ModalConfirmarLiberacion';
import { ModalAgregarEstudiante } from '../components/ModalAgregarEstudiante';
import { tienePermiso, PERMISOS } from '../utils/permisos';

export const DashboardPage = ({ onNavigateToAlerts, onNavigateToEspera }) => {
  const {
    salas,
    reservas,
    alertas,
    listaEspera,
    usuarioActual,
    iniciarSala,
    confirmarIngresoSala,
    cancelarReserva,
    liberarSala,
  } = useApp();
  const [modalReservaOpen, setModalReservaOpen] = useState(false);
  const [modalLiberarOpen, setModalLiberarOpen] = useState(false);
  const [modalAgregarEstudianteOpen, setModalAgregarEstudianteOpen] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState(null);
  const [salaParaLiberar, setSalaParaLiberar] = useState(null);
  const [salaParaAgregar, setSalaParaAgregar] = useState(null);

  // Sincronizador de reloj de la PC cada 1 segundo para reactividad en tiempo real
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  // Cálculos en tiempo real
  const totalSalas = salas.length;
  const libres = salas.filter((s) => s.estado === 'LIBRE' && s.habilitada !== false).length;
  const deshabilitadas = salas.filter((s) => s.habilitada === false || s.estado === 'DESHABILITADA' || s.estado === 'MANTENIMIENTO').length;
  const ocupadas = salas.filter((s) => (s.estado === 'OCUPADA' || s.estado === 'PROTOCOLO_LIBERACION') && s.habilitada !== false).length;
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
            // 1. Obtener la hora actual exacta de la PC
            const ahora = new Date();
            const ahoraMin = ahora.getHours() * 60 + ahora.getMinutes();
            const ahoraSeg = ahora.getSeconds();

            // 2. Obtener reserva asociada a la sala (desde reserva_actual o desde la lista de reservas)
            const salaReserva =
              sala.reserva_actual ||
              (reservas || []).find((r) => {
                const rSalaId = Number(r.sala_id ?? r.salaId ?? 0);
                if (rSalaId !== Number(sala.id)) return false;
                const codEstado = (r.estado?.codigo || r.estado_codigo || r.estado || '').toUpperCase();
                if (codEstado === 'CANCELADA' || codEstado === 'LIBERADA_AUTOMATICA' || codEstado === 'LIBERADA_MANUAL') return false;
                return true;
              });

            // 3. Determinar si la sala ya fue formalmente iniciada por el operador/bibliotecario
            const estaIniciada = Boolean(
              sala.iniciada ||
              salaReserva?.iniciada ||
              salaReserva?.estado?.codigo === 'EN_USO' ||
              salaReserva?.estado_codigo === 'EN_USO'
            );

            const isDeshabilitada = sala.habilitada === false || sala.estado === 'DESHABILITADA' || sala.estado === 'MANTENIMIENTO';
            // Solo tiene reserva si la sala tiene reserva_actual no nula o si salaReserva existe Y sala.estado no es LIBRE
            const hasReserva = (!isDeshabilitada) && (
              (Boolean(sala.reserva_actual) && sala.estado !== 'LIBRE') ||
              (Boolean(salaReserva) && sala.estado !== 'LIBRE') ||
              sala.estado === 'RESERVADA' ||
              (sala.estado === 'OCUPADA' && estaIniciada)
            );
            const isLibre = !isDeshabilitada && !hasReserva && sala.estado === 'LIBRE';
            const isProtocolo = !isDeshabilitada && sala.estado === 'PROTOCOLO_LIBERACION';

            // 4. Cálculos de horarios con la hora de la PC
            let inicioMin = null;
            let finMin = null;
            let horaInicioStr = '';
            let horaFinStr = '';
            let horaHabilitacionStr = '';

            if (salaReserva?.hora_inicio) {
              horaInicioStr = formatHHmm(salaReserva.hora_inicio);
              const [hH, hM] = horaInicioStr.split(':').map(Number);
              if (!isNaN(hH) && !isNaN(hM)) {
                inicioMin = hH * 60 + hM;
                // El botón se habilita exactamente 5 minutos antes
                const habMinTotal = (inicioMin - 5 + 1440) % 1440;
                const habH = String(Math.floor(habMinTotal / 60)).padStart(2, '0');
                const habM = String(habMinTotal % 60).padStart(2, '0');
                horaHabilitacionStr = `${habH}:${habM}`;
              }
            }
            if (salaReserva?.hora_fin) {
              horaFinStr = formatHHmm(salaReserva.hora_fin);
              const [hfH, hfM] = horaFinStr.split(':').map(Number);
              if (!isNaN(hfH) && !isNaN(hfM)) {
                finMin = hfH * 60 + hfM;
              }
            }

            // Diferencia en segundos entre hora de inicio y hora actual de la PC:
            // Usamos segundos exactos para evitar redondeos o desfaces
            const ahoraTotalSeg = ahoraMin * 60 + ahoraSeg;
            const iniTotalSeg = inicioMin !== null ? inicioMin * 60 : null;
            let diffSeg = iniTotalSeg !== null ? iniTotalSeg - ahoraTotalSeg : 0;
            if (diffSeg < -43200) diffSeg += 86400;
            else if (diffSeg > 43200) diffSeg -= 86400;

            const diffMin = Math.floor(diffSeg / 60);

            // diffSeg > 300: Faltan más de 5 minutos (botón bloqueado, se habilita 5 min antes)
            // 0 < diffSeg <= 300: Faltan 5 min o menos (botón habilitado para llegada anticipada)
            // -600 <= diffSeg <= 0: Entre hora_inicio y 10 min después (tolerancia de 10 min, botón habilitado)
            // diffSeg < -600: Han pasado más de 10 min sin iniciar (sala vencida)
            const esConAnticipacion = diffSeg > 300;
            const esLlegadaAnticipada = diffSeg > 0 && diffSeg <= 300;
            const enToleranciaDiezMin = diffSeg <= 0 && diffSeg >= -600;

            // Segundos de tolerancia restantes en la ventana de 10 minutos
            const segundosToleranciaRestantes = Math.max(0, 600 - Math.abs(diffSeg));

            // Tiempo restante de uso real (SOLO se calcula y muestra si la sala YA FUE INICIADA)
            const tiempoUsoRestante = estaIniciada && finMin !== null
              ? Math.max(0, finMin - ahoraMin)
              : 0;

            const titularCodigo =
              salaReserva?.codigo_alumno ||
              salaReserva?.codigo_estudiante ||
              salaReserva?.titular_codigo ||
              (hasReserva ? 'Alumno UTP' : '');

            const aforoActual =
              salaReserva?.cantidad_integrantes ||
              salaReserva?.integrantes ||
              sala.ocupantes_actuales ||
              (hasReserva ? 1 : 0);

            const aforoMax = sala.capacidad || 6;
            const espaciosLibres = Math.max(0, aforoMax - aforoActual);

            const horarioStr = horaInicioStr && horaFinStr
              ? `${horaInicioStr} - ${horaFinStr}`
              : (salaReserva?.hora_inicio || '');

            return (
              <div key={sala.id} className="room-card" style={{ opacity: isDeshabilitada ? 0.88 : 1, borderColor: isDeshabilitada ? '#fca5a5' : undefined }}>
                <div className="room-card-header">
                  <span className="room-index-tag">SALA {sala.numero}</span>
                  {isDeshabilitada && (
                    <span className="status-pill disabled" style={{ backgroundColor: '#fee2e2', color: '#991b1b', border: '1.5px solid #dc2626', fontWeight: 800 }}>
                      • DESHABILITADA
                    </span>
                  )}
                  {isLibre && <span className="status-pill free">• LIBRE</span>}
                  {hasReserva && !isProtocolo && (
                    <span
                      className="status-pill"
                      style={{
                        backgroundColor: estaIniciada ? '#fee2e2' : '#eff6ff',
                        color: estaIniciada ? '#991b1b' : '#1e40af',
                        border: `1.5px solid ${estaIniciada ? '#ef4444' : '#93c5fd'}`,
                        fontWeight: 800,
                      }}
                    >
                      • {estaIniciada ? 'OCUPADA' : (enToleranciaDiezMin ? 'TOLERANCIA INICIO' : 'RESERVADA')}
                    </span>
                  )}
                  {isProtocolo && <span className="status-pill protocol">• LIBERANDO IA</span>}
                </div>

                <div className="room-name">{sala.nombre}</div>

                {isDeshabilitada && (
                  <div
                    style={{
                      backgroundColor: '#fef2f2',
                      border: '1px solid #fecaca',
                      borderRadius: '8px',
                      padding: '7px 10px',
                      marginBottom: '8px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <AlertTriangle size={13} color="#dc2626" />
                    <span style={{ fontSize: '11px', color: '#991b1b', fontWeight: 700 }}>
                      Bloqueada: {sala.motivo_deshabilitada || 'Mantenimiento / Fuera de servicio'}
                    </span>
                  </div>
                )}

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
                        {titularCodigo}
                      </strong>
                    </div>

                    {/* Horario */}
                    {horarioStr && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <span style={{ fontSize: '11px', color: '#64748b' }}>Horario Reserva:</span>
                        <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>
                          {horarioStr}
                        </span>
                      </div>
                    )}

                    {/* Tiempo de uso: SOLO si la sala YA FUE INICIADA por el bibliotecario */}
                    {estaIniciada ? (
                      <div className="time-row" style={{ marginBottom: '4px' }}>
                        <span style={{ color: '#64748b', fontSize: '11px' }}>Tiempo de uso restante:</span>
                        <strong style={{ color: '#0f172a', fontSize: '12px' }}>{tiempoUsoRestante} min</strong>
                      </div>
                    ) : (
                      <div className="time-row" style={{ marginBottom: '4px' }}>
                        <span style={{ color: '#64748b', fontSize: '11px' }}>Estado de inicio:</span>
                        <strong style={{ color: '#b45309', fontSize: '11px' }}>
                          {esConAnticipacion
                            ? `Programada (inicia en ${diffMin} min)`
                            : (esLlegadaAnticipada ? 'Habilitada para iniciar' : 'Esperando confirmación')}
                        </strong>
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
                        {titularCodigo && (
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
                            {titularCodigo} (Titular)
                          </span>
                        )}
                        {(salaReserva?.acompanantes || []).map((acomp, idx) => (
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

                {/* ZONA DE CONTROL DE INICIO DE SALA SEGÚN LA HORA DE LA PC */}
                {hasReserva && !estaIniciada && (
                  <>
                    {/* Caso 1: Faltan más de 5 minutos -> El botón está deshabilitado */}
                    {esConAnticipacion && (
                      <div style={{ marginTop: '10px' }}>
                        <button
                          className="btn-room-action"
                          disabled
                          style={{
                            width: '100%',
                            padding: '10px 12px',
                            fontSize: '12px',
                            fontWeight: 700,
                            backgroundColor: '#f1f5f9',
                            color: '#64748b',
                            border: '1.5px solid #cbd5e1',
                            borderRadius: '8px',
                            cursor: 'not-allowed',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                          }}
                          title={`Se habilitará automáticamente 5 minutos antes (${horaHabilitacionStr})`}
                        >
                          <Lock size={14} color="#94a3b8" />
                          <span>Iniciar Sala (Se habilita a las {horaHabilitacionStr})</span>
                        </button>
                        <span style={{ fontSize: '10.5px', color: '#64748b', textAlign: 'center', display: 'block', marginTop: '4px' }}>
                          🔒 Se habilita 5 min antes de la reserva ({horaHabilitacionStr})
                        </span>
                      </div>
                    )}

                    {/* Caso 2: Llegada anticipada (5 minutos antes del inicio) -> Botón habilitado */}
                    {esLlegadaAnticipada && (
                      <div style={{ marginTop: '10px' }}>
                        <button
                          className="btn-utp-primary"
                          style={{
                            width: '100%',
                            justifyContent: 'center',
                            padding: '10px 14px',
                            fontSize: '13px',
                            fontWeight: 800,
                            backgroundColor: '#059669',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            boxShadow: '0 2px 8px rgba(5, 150, 105, 0.3)',
                          }}
                          onClick={() => (iniciarSala || confirmarIngresoSala)(sala.id, salaReserva?.reserva_db_id || salaReserva?.id)}
                        >
                          <Play size={16} fill="white" />
                          <span>Iniciar Sala (Llegada Anticipada)</span>
                        </button>
                        <span style={{ fontSize: '10.5px', color: '#047857', fontWeight: 600, textAlign: 'center', display: 'block', marginTop: '4px' }}>
                          ⚡ Habilitado 5 min antes para confirmar llegada de alumnos
                        </span>
                      </div>
                    )}

                    {/* Caso 3: Tolerancia de 10 minutos (desde la hora de reserva hasta 10 min después) */}
                    {enToleranciaDiezMin && (
                      <div
                        style={{
                          backgroundColor: '#fffbeb',
                          border: '1.5px solid #fcd34d',
                          borderRadius: '10px',
                          padding: '11px 13px',
                          marginTop: '10px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '5px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '11px', fontWeight: 800, color: '#92400e', display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <Clock size={13} color="#b45309" /> TOLERANCIA DE INICIO (10 MIN):
                          </span>
                          <strong style={{ fontSize: '14px', color: '#b45309', fontFamily: 'monospace', fontWeight: 800 }}>
                            {Math.floor(segundosToleranciaRestantes / 60)}:
                            {String(segundosToleranciaRestantes % 60).padStart(2, '0')} min
                          </strong>
                        </div>
                        <p style={{ fontSize: '11px', color: '#78350f', margin: 0, lineHeight: 1.35 }}>
                          Si la sala no se inicia en <strong>10 minutos</strong> desde la hora de reserva ({horaInicioStr}), la sala se liberará automáticamente.
                        </p>
                        <button
                          className="btn-utp-primary"
                          style={{
                            marginTop: '6px',
                            width: '100%',
                            justifyContent: 'center',
                            padding: '10px 14px',
                            fontSize: '13px',
                            fontWeight: 800,
                            backgroundColor: '#059669',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            boxShadow: '0 2px 8px rgba(5, 150, 105, 0.35)',
                          }}
                          onClick={() => (iniciarSala || confirmarIngresoSala)(sala.id, salaReserva?.reserva_db_id || salaReserva?.id)}
                        >
                          <Play size={16} fill="white" />
                          <span>Iniciar Sala</span>
                        </button>
                      </div>
                    )}
                  </>
                )}

                {/* Botones de Acción: Cuando la sala está iniciada o libre */}
                {hasReserva ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '10px' }}>
                    {estaIniciada && espaciosLibres > 0 && (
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
                    <button
                      className="btn-room-action btn-danger"
                      onClick={() => {
                        if (!estaIniciada) {
                          const targetId = salaReserva?.id || sala.reserva_actual?.id || sala.reserva_actual?.reserva_db_id;
                          if (targetId) {
                            cancelarReserva(targetId, 'No llegaron a la reserva en la hora indicada');
                          } else {
                            liberarSala(sala.id, 'No llegaron a la reserva en la hora indicada');
                          }
                        } else {
                          handleSolicitarLiberacion(sala);
                        }
                      }}
                    >
                      <span>{estaIniciada ? 'Liberar Sala Inmediatamente' : 'Cancelar Reserva'}</span>
                    </button>
                  </div>
                ) : isDeshabilitada ? (
                  <button
                    className="btn-room-action"
                    disabled
                    style={{
                      opacity: 0.65,
                      cursor: 'not-allowed',
                      backgroundColor: '#e2e8f0',
                      color: '#475569',
                      fontWeight: 700,
                      border: '1px solid #cbd5e1',
                    }}
                    title="Esta sala se encuentra deshabilitada para reservas"
                  >
                    <span>No disponible para reserva</span>
                  </button>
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
                  className={`alert-item-card ${alerta.severidad === 'CRITICA'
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
