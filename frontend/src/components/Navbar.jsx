import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Bell,
  Video,
  Camera,
  Zap,
  AlertTriangle,
  CheckCheck,
  Trash2,
  BellOff,
  Calendar,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Navbar = ({ onNavigateToCamaras, onNavigateToTab }) => {
  const { notificaciones, marcarNotificacionLeida, marcarTodasLeidas, limpiarNotificaciones } = useApp();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  const noLeidasCount = (notificaciones || []).filter((n) => !n.leida).length;

  // Cerrar ventanita al hacer click fuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleNotificationClick = (notif) => {
    marcarNotificacionLeida(notif.id);
    if (notif.enlaceTab && onNavigateToTab) {
      onNavigateToTab(notif.enlaceTab);
      setIsOpen(false);
    }
  };

  return (
    <header className="top-header">
      <div className="header-left">
        <div className="search-box">
          <Search size={16} className="search-icon" />
          <input type="text" placeholder="Buscar sala por número o código..." />
        </div>
      </div>

      <div className="header-right">
        {/* Badge interactivo exclusivo para ir a Cámaras IA */}
        <button
          className="cam-badge-status"
          onClick={onNavigateToCamaras}
          style={{ cursor: 'pointer', border: '1px solid #a7f3d0' }}
          title="Ver transmisión de cámaras IA en vivo"
        >
          <span className="dot-pulse"></span>
          <Video size={14} />
          <span>Cámaras IA: 6/6 Online</span>
        </button>

        <div className="header-actions">
          <button className="btn-icon-action" onClick={onNavigateToCamaras} title="Acceso a Cámaras IA">
            <Camera size={17} />
          </button>

          {/* Ventanita de Notificaciones desplegable arriba a la derecha */}
          <div className="notifications-dropdown-container" ref={dropdownRef}>
            <button
              className={`btn-icon-action ${isOpen ? 'active' : ''}`}
              onClick={() => setIsOpen(!isOpen)}
              title="Centro de Notificaciones"
            >
              <Bell size={17} />
              {noLeidasCount > 0 && (
                <span className="badge-counter">{noLeidasCount > 9 ? '9+' : noLeidasCount}</span>
              )}
            </button>

            {isOpen && (
              <div className="notifications-popover">
                {/* Cabecera del Popover */}
                <div className="notifications-popover-header">
                  <div className="notifications-popover-title">
                    <Bell size={16} color="#c8102e" />
                    <span>Notificaciones</span>
                    {noLeidasCount > 0 && (
                      <span
                        className="role-badge-pill"
                        style={{
                          backgroundColor: '#fee2e2',
                          color: '#dc2626',
                          fontSize: '11px',
                          padding: '2px 8px',
                          fontWeight: 800,
                        }}
                      >
                        {noLeidasCount} nueva{noLeidasCount > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                  <div className="notifications-popover-actions">
                    {notificaciones && notificaciones.length > 0 && (
                      <>
                        <button
                          className="notifications-action-btn"
                          onClick={marcarTodasLeidas}
                          title="Marcar todas como leídas"
                        >
                          <CheckCheck size={14} />
                          <span>Leídas</span>
                        </button>
                        <button
                          className="notifications-action-btn"
                          onClick={limpiarNotificaciones}
                          title="Limpiar todas"
                          style={{ color: '#ef4444' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Lista de Notificaciones */}
                <div className="notifications-list">
                  {!notificaciones || notificaciones.length === 0 ? (
                    <div className="notification-empty">
                      <BellOff size={28} color="#94a3b8" />
                      <strong style={{ color: '#0f172a', fontSize: '13px' }}>Bandeja al día</strong>
                      <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                        No tienes notificaciones pendientes en este momento.
                      </span>
                    </div>
                  ) : (
                    notificaciones.map((n) => (
                      <div
                        key={n.id}
                        className={`notification-item ${!n.leida ? 'unread' : ''}`}
                        onClick={() => handleNotificationClick(n)}
                      >
                        <div
                          className="notification-icon-wrap"
                          style={{
                            backgroundColor:
                              n.tipo === 'ASIGNACION_ESPERA'
                                ? '#dcfce7'
                                : n.tipo === 'ALERTA'
                                ? '#fee2e2'
                                : n.tipo === 'RESERVA'
                                ? '#dbeafe'
                                : '#e0e7ff',
                            color:
                              n.tipo === 'ASIGNACION_ESPERA'
                                ? '#15803d'
                                : n.tipo === 'ALERTA'
                                ? '#dc2626'
                                : n.tipo === 'RESERVA'
                                ? '#1d4ed8'
                                : '#4338ca',
                          }}
                        >
                          {n.tipo === 'ASIGNACION_ESPERA' ? (
                            <Zap size={16} />
                          ) : n.tipo === 'ALERTA' ? (
                            <AlertTriangle size={16} />
                          ) : n.tipo === 'RESERVA' ? (
                            <Calendar size={16} />
                          ) : (
                            <Bell size={16} />
                          )}
                        </div>

                        <div className="notification-content">
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                            <span className="notification-title">{n.titulo}</span>
                            {!n.leida && (
                              <span
                                style={{
                                  width: '7px',
                                  height: '7px',
                                  borderRadius: '50%',
                                  backgroundColor: '#c8102e',
                                  flexShrink: 0,
                                }}
                                title="No leída"
                              />
                            )}
                          </div>
                          <p className="notification-desc">{n.descripcion}</p>
                          <div className="notification-footer">
                            <span>{n.hora}</span>
                            {n.enlaceTab && (
                              <span style={{ color: '#c8102e', fontWeight: 700, fontSize: '11px' }}>
                                Ir a {n.enlaceTab === 'reservas' ? 'Reservas' : n.enlaceTab} →
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
