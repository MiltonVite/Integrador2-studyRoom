import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

export const ModalConfirmacion = ({
  isOpen,
  onClose,
  onConfirm,
  title = '¿Estás seguro?',
  mensaje,
  detalle,
  tipo = 'danger',
  textoConfirmar = 'Confirmar',
  textoCancelar = 'No, volver',
}) => {
  if (!isOpen) return null;

  const isDanger = tipo === 'danger';

  return (
    <div className="modal-backdrop" onClick={onClose} style={{ zIndex: 120 }}>
      <div
        className="modal-card"
        style={{
          maxWidth: '460px',
          borderRadius: '16px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
          border: '1.5px solid #cbd5e1',
          overflow: 'hidden',
          backgroundColor: '#ffffff',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header con icono y cierre */}
        <div
          style={{
            padding: '18px 24px',
            backgroundColor: isDanger ? '#fef2f2' : '#fffbeb',
            borderBottom: `2px solid ${isDanger ? '#fecaca' : '#fde68a'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '50%',
                backgroundColor: isDanger ? '#fee2e2' : '#fef3c7',
                color: isDanger ? '#c8102e' : '#b45309',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {isDanger ? <Trash2 size={22} /> : <AlertTriangle size={22} />}
            </div>
            <div>
              <h2
                style={{
                  fontSize: '18px',
                  fontWeight: 800,
                  color: isDanger ? '#991b1b' : '#92400e',
                  margin: 0,
                }}
              >
                {title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: '#334155',
              cursor: 'pointer',
              padding: '6px',
              display: 'flex',
              alignItems: 'center',
              borderRadius: '6px',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Cuerpo */}
        <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <p
            style={{
              fontSize: '15px',
              fontWeight: 700,
              color: '#0f172a',
              margin: 0,
              lineHeight: 1.45,
            }}
          >
            {mensaje}
          </p>

          {detalle && (
            <div
              style={{
                padding: '12px 16px',
                backgroundColor: '#f8fafc',
                border: '1.5px solid #cbd5e1',
                borderRadius: '10px',
                fontSize: '13px',
                color: '#1e293b',
                fontWeight: 600,
                lineHeight: 1.45,
              }}
            >
              {detalle}
            </div>
          )}
        </div>

        {/* Footer con botones estilizados */}
        <div
          style={{
            padding: '16px 24px',
            backgroundColor: '#f8fafc',
            borderTop: '1.5px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '12px',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '10px 18px',
              backgroundColor: '#ffffff',
              border: '1.5px solid #94a3b8',
              borderRadius: '8px',
              color: '#0f172a',
              fontSize: '13.5px',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            {textoCancelar}
          </button>

          <button
            type="button"
            onClick={async () => {
              if (onConfirm) await onConfirm();
              onClose();
            }}
            style={{
              padding: '10px 22px',
              backgroundColor: isDanger ? '#c8102e' : '#d97706',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              fontSize: '13.5px',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: isDanger ? '0 4px 12px rgba(200, 16, 46, 0.3)' : 'none',
              transition: 'all 0.15s ease',
            }}
          >
            {isDanger && <Trash2 size={16} />}
            <span>{textoConfirmar}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
