import React, { useState } from 'react';
import {
  DoorOpen,
  CheckCircle2,
  Ban,
  Wrench,
  ShieldCheck,
  Video,
  Save,
  AlertTriangle,
  Monitor,
  PenTool,
  Users,
  Sparkles,
  RefreshCw,
  Info,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { tienePermiso, PERMISOS } from '../utils/permisos';

export const ConfiguracionPage = () => {
  const { salas, toggleHabilitacionSala, actualizarEquipamientoSala, addToast, usuarioActual } = useApp();
  const puedeEditar = tienePermiso(usuarioActual?.rol, PERMISOS.EDITAR_CONFIGURACION);

  // Estado local para motivos de deshabilitación por sala
  const [motivos, setMotivos] = useState(() => {
    const map = {};
    (salas || []).forEach((s) => {
      map[s.id] = s.motivo_deshabilitada || 'Mantenimiento Técnico';
    });
    return map;
  });

  const totalSalas = salas.length;
  const habilitadas = salas.filter((s) => s.habilitada !== false && s.estado !== 'DESHABILITADA').length;
  const deshabilitadas = totalSalas - habilitadas;

  const handleToggle = (salaId, nuevaHabilitada) => {
    if (!puedeEditar) {
      addToast('No tienes permisos de Administrador para modificar la disponibilidad de salas.', 'error');
      return;
    }
    const mot = motivos[salaId] || 'Mantenimiento Técnico';
    toggleHabilitacionSala(salaId, nuevaHabilitada, mot);
  };

  const handleMotivoChange = (salaId, nuevoMotivo) => {
    setMotivos((prev) => ({ ...prev, [salaId]: nuevoMotivo }));
    const sala = salas.find((s) => s.id === salaId);
    if (sala && sala.habilitada === false) {
      toggleHabilitacionSala(salaId, false, nuevoMotivo);
    }
  };

  const handleEquipamientoToggle = (salaId, campo, valor) => {
    if (!puedeEditar) {
      addToast('No tienes permisos para modificar el equipamiento de salas.', 'error');
      return;
    }
    actualizarEquipamientoSala(salaId, { [campo]: valor });
  };

  const handleGuardarTodo = () => {
    addToast('¡Configuración de disponibilidad y equipamiento de salas guardada correctamente!', 'success');
  };

  return (
    <div className="page-view">
      {/* 1. Hero Header */}
      <div className="hero-welcome-card" style={{ marginBottom: '16px' }}>
        <div className="hero-text-wrap">
          <div className="hero-title-row">
            <h1>Gestión y Disponibilidad de Salas de Estudio</h1>
            <span
              className="role-badge-pill"
              style={{ backgroundColor: '#091a36', color: '#ffffff', fontWeight: 800 }}
            >
              Control Operacional
            </span>
          </div>
          <p style={{ color: '#1e293b', fontWeight: 600 }}>
            Administra la disponibilidad de cada espacio: habilita o bloquea salas para impedir o autorizar nuevas reservas, supervisa equipamiento físico y monitorea cámaras RTSP.
          </p>
        </div>

        <div className="hero-actions-row">
          {puedeEditar && (
            <button className="btn-utp-primary" onClick={handleGuardarTodo}>
              <Save size={16} />
              <span>Guardar Configuración</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Tarjetas KPI de Resumen Operativo */}
      <div className="kpi-grid" style={{ marginBottom: '20px' }}>
        {/* KPI 1: Total Salas */}
        <div className="kpi-card">
          <div className="kpi-top-row">
            <span className="kpi-label" style={{ color: '#0f172a', fontWeight: 800 }}>TOTAL SALAS</span>
            <div className="kpi-icon-pill blue">
              <DoorOpen size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: '#091a36' }}>0{totalSalas}</div>
          <span className="kpi-subtext" style={{ color: '#334155', fontWeight: 700 }}>
            Espacios registrados en Pabellón A
          </span>
        </div>

        {/* KPI 2: Habilitadas para Reserva */}
        <div className="kpi-card" style={{ borderLeft: '4px solid #059669' }}>
          <div className="kpi-top-row">
            <span className="kpi-label" style={{ color: '#065f46', fontWeight: 800 }}>HABILITADAS PARA RESERVA</span>
            <div className="kpi-icon-pill green">
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: '#059669' }}>0{habilitadas}</div>
          <span className="kpi-subtext" style={{ color: '#065f46', fontWeight: 700 }}>
            Disponibles para alumnos y lista de espera
          </span>
        </div>

        {/* KPI 3: Deshabilitadas / Mantenimiento */}
        <div className="kpi-card" style={{ borderLeft: deshabilitadas > 0 ? '4px solid #dc2626' : '1px solid #e2e8f0' }}>
          <div className="kpi-top-row">
            <span className="kpi-label" style={{ color: '#991b1b', fontWeight: 800 }}>DESHABILITADAS / BLOQUEADAS</span>
            <div className="kpi-icon-pill red">
              <Ban size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: deshabilitadas > 0 ? '#dc2626' : '#64748b' }}>
            0{deshabilitadas}
          </div>
          <span className="kpi-subtext" style={{ color: '#334155', fontWeight: 700 }}>
            {deshabilitadas === 0 ? 'Ninguna sala bloqueada actualmente' : 'Salas fuera de servicio / mantenimiento'}
          </span>
        </div>

        {/* KPI 4: Cámaras RTSP Link */}
        <div className="kpi-card">
          <div className="kpi-top-row">
            <span className="kpi-label" style={{ color: '#0f172a', fontWeight: 800 }}>CÁMARAS RTSP IA</span>
            <div className="kpi-icon-pill green">
              <Video size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: '#059669' }}>6/6</div>
          <span className="kpi-subtext" style={{ color: '#065f46', fontWeight: 700 }}>
            Transmisión en vivo operativa
          </span>
        </div>
      </div>

      {/* 3. Panel Principal: Tabla de Gestión de las 6 Salas */}
      <div className="panel-card">
        <div className="panel-header" style={{ alignItems: 'flex-start' }}>
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
              Control de Disponibilidad y Equipamiento de Salas
            </h3>
            <span style={{ fontSize: '12.5px', color: '#1e293b', fontWeight: 600, display: 'block', marginTop: '3px' }}>
              Las salas <strong>deshabilitadas</strong> no podrán ser reservadas por estudiantes ni serán asignadas automáticamente desde la lista de espera.
            </span>
          </div>
          <span
            style={{
              fontSize: '11.5px',
              fontWeight: 700,
              color: '#065f46',
              backgroundColor: '#ecfdf5',
              padding: '6px 12px',
              borderRadius: '20px',
              border: '1px solid #a7f3d0',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <ShieldCheck size={14} color="#059669" />
            Control de Acceso Administrador UTP
          </span>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="audit-table" style={{ width: '100%', minWidth: '850px' }}>
            <thead>
              <tr>
                <th style={{ width: '22%' }}>SALA / ESPACIO</th>
                <th style={{ width: '20%', textAlign: 'center' }}>ESTADO PARA RESERVAS</th>
                <th style={{ width: '20%' }}>CONDICIÓN / MOTIVO</th>
                <th style={{ width: '22%', textAlign: 'center' }}>EQUIPAMIENTO FÍSICO</th>
                <th style={{ width: '16%', textAlign: 'center' }}>ACCIÓN RÁPIDA</th>
              </tr>
            </thead>
            <tbody>
              {salas.map((sala) => {
                const isHabilitada = sala.habilitada !== false && sala.estado !== 'DESHABILITADA';
                const motivoActual = motivos[sala.id] || sala.motivo_deshabilitada || 'Mantenimiento Técnico';
                const eq = sala.equipamiento || { pc: true, pizarra: true, sillas: 6 };

                return (
                  <tr
                    key={sala.id}
                    style={{
                      backgroundColor: isHabilitada ? '#ffffff' : '#fef2f2',
                      borderLeft: isHabilitada ? '4px solid #059669' : '4px solid #dc2626',
                    }}
                  >
                    {/* Columna 1: Datos de la Sala */}
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div
                          style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '8px',
                            backgroundColor: isHabilitada ? '#ecfdf5' : '#fee2e2',
                            color: isHabilitada ? '#059669' : '#dc2626',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 800,
                            fontSize: '13px',
                          }}
                        >
                          {sala.numero || sala.id}
                        </div>
                        <div>
                          <strong style={{ fontSize: '13.5px', color: '#0f172a', display: 'block' }}>
                            {sala.nombre}
                          </strong>
                          <span style={{ fontSize: '11px', color: '#334155', fontWeight: 700 }}>
                            {sala.codigo} • Aforo: {sala.capacidad || 6} pers.
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Columna 2: Estado de Habilitación para Reservas */}
                    <td style={{ textAlign: 'center' }}>
                      {isHabilitada ? (
                        <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              backgroundColor: '#ecfdf5',
                              color: '#065f46',
                              border: '1.5px solid #059669',
                              padding: '5px 12px',
                              borderRadius: '20px',
                              fontSize: '12px',
                              fontWeight: 800,
                            }}
                          >
                            <CheckCircle2 size={14} color="#059669" />
                            HABILITADA
                          </span>
                          <span style={{ fontSize: '10.5px', color: '#047857', fontWeight: 700 }}>
                            Permite reservas presenciales
                          </span>
                        </div>
                      ) : (
                        <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              backgroundColor: '#fef2f2',
                              color: '#991b1b',
                              border: '1.5px solid #dc2626',
                              padding: '5px 12px',
                              borderRadius: '20px',
                              fontSize: '12px',
                              fontWeight: 800,
                            }}
                          >
                            <Ban size={14} color="#dc2626" />
                            DESHABILITADA
                          </span>
                          <span style={{ fontSize: '10.5px', color: '#b91c1c', fontWeight: 700 }}>
                            Bloqueada para reservas
                          </span>
                        </div>
                      )}
                    </td>

                    {/* Columna 3: Condición / Motivo */}
                    <td>
                      {isHabilitada ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              fontSize: '12px',
                              color: '#065f46',
                              fontWeight: 700,
                            }}
                          >
                            <span className="dot-pulse" style={{ backgroundColor: '#059669' }}></span>
                            Operativa (Lista para su uso)
                          </span>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <select
                            className="form-select"
                            style={{
                              fontSize: '11.5px',
                              padding: '5px 8px',
                              height: '32px',
                              fontWeight: 700,
                              borderColor: '#fca5a5',
                              backgroundColor: '#ffffff',
                              color: '#991b1b',
                            }}
                            value={motivoActual}
                            onChange={(e) => handleMotivoChange(sala.id, e.target.value)}
                            disabled={!puedeEditar}
                          >
                            <option value="Mantenimiento Técnico">Mantenimiento Técnico</option>
                            <option value="Limpieza y Desinfección">Limpieza y Desinfección</option>
                            <option value="Reparación de PC / Red">Reparación de PC / Red</option>
                            <option value="Falla de Climatización">Falla de Climatización</option>
                            <option value="Evento Institucional">Evento Institucional</option>
                            <option value="Fuera de Servicio Temporal">Fuera de Servicio Temporal</option>
                          </select>
                          <span style={{ fontSize: '10.5px', color: '#991b1b', fontWeight: 600 }}>
                            Motivo visible en el sistema de reservas
                          </span>
                        </div>
                      )}
                    </td>

                    {/* Columna 4: Equipamiento Físico */}
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'center', gap: '14px' }}>
                        {/* PC */}
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            color: '#0f172a',
                            cursor: 'pointer',
                          }}
                          title="Computadora con monitor, teclado y mouse"
                        >
                          <input
                            type="checkbox"
                            checked={eq.pc !== false}
                            onChange={(e) => handleEquipamientoToggle(sala.id, 'pc', e.target.checked)}
                            disabled={!puedeEditar}
                            style={{ accentColor: '#c8102e', width: '15px', height: '15px', cursor: 'pointer' }}
                          />
                          <Monitor size={13} color="#091a36" />
                          <span>PC</span>
                        </label>

                        {/* Pizarra */}
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            color: '#0f172a',
                            cursor: 'pointer',
                          }}
                          title="Pizarra acrílica y plumones"
                        >
                          <input
                            type="checkbox"
                            checked={eq.pizarra !== false}
                            onChange={(e) => handleEquipamientoToggle(sala.id, 'pizarra', e.target.checked)}
                            disabled={!puedeEditar}
                            style={{ accentColor: '#c8102e', width: '15px', height: '15px', cursor: 'pointer' }}
                          />
                          <PenTool size={13} color="#091a36" />
                          <span>Pizarra</span>
                        </label>

                        {/* Sillas */}
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            color: '#0f172a',
                            cursor: 'pointer',
                          }}
                          title="6 sillas ergonómicas disponibles"
                        >
                          <input
                            type="checkbox"
                            checked={eq.sillas === 6 || eq.sillas === true || !eq.sillas}
                            onChange={(e) => handleEquipamientoToggle(sala.id, 'sillas', e.target.checked ? 6 : 0)}
                            disabled={!puedeEditar}
                            style={{ accentColor: '#c8102e', width: '15px', height: '15px', cursor: 'pointer' }}
                          />
                          <Users size={13} color="#091a36" />
                          <span>Sillas (x6)</span>
                        </label>
                      </div>
                    </td>

                    {/* Columna 5: Acción Rápida (Habilitar / Deshabilitar) */}
                    <td style={{ textAlign: 'center' }}>
                      {puedeEditar ? (
                        isHabilitada ? (
                          <button
                            type="button"
                            onClick={() => handleToggle(sala.id, false)}
                            style={{
                              padding: '6px 14px',
                              borderRadius: '8px',
                              fontSize: '11.5px',
                              fontWeight: 800,
                              cursor: 'pointer',
                              backgroundColor: '#ffffff',
                              color: '#dc2626',
                              border: '1.5px solid #dc2626',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              transition: 'all 0.15s ease',
                            }}
                            title="Deshabilitar para impedir nuevas reservas en esta sala"
                          >
                            <Ban size={13} />
                            <span>Deshabilitar</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggle(sala.id, true)}
                            style={{
                              padding: '6px 14px',
                              borderRadius: '8px',
                              fontSize: '11.5px',
                              fontWeight: 800,
                              cursor: 'pointer',
                              backgroundColor: '#059669',
                              color: '#ffffff',
                              border: '1.5px solid #059669',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              boxShadow: '0 2px 6px rgba(5, 150, 105, 0.3)',
                              transition: 'all 0.15s ease',
                            }}
                            title="Habilitar sala para permitir que los estudiantes la reserven"
                          >
                            <CheckCircle2 size={13} />
                            <span>Habilitar Sala</span>
                          </button>
                        )
                      ) : (
                        <span style={{ fontSize: '11px', color: '#64748b' }}>Solo Administrador</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer Informativo */}
        <div
          style={{
            marginTop: '16px',
            padding: '12px 16px',
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Info size={16} color="#0284c7" />
            <span style={{ fontSize: '12px', color: '#334155', fontWeight: 600 }}>
              Cámaras RTSP asociadas: <strong>CAM-A101 a CAM-A106</strong> operativas en streaming continuo con detección de aforo por Inteligencia Artificial.
            </span>
          </div>

          {puedeEditar && (
            <button className="btn-utp-primary" onClick={handleGuardarTodo} style={{ padding: '8px 16px', fontSize: '12.5px' }}>
              <Save size={14} />
              <span>Guardar Cambios</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
