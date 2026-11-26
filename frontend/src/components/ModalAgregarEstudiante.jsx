import React, { useState } from 'react';
import { X, UserPlus, AlertCircle, Users, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { regexCodigoUTP } from '../schemas/reservaSchema';

export const ModalAgregarEstudiante = ({ isOpen, onClose, sala }) => {
  const { agregarEstudianteASala, addToast } = useApp();
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen || !sala) return null;

  const aforoActual = sala.reserva_actual?.integrantes || sala.ocupantes_actuales || 1;
  const capacidadMax = sala.capacidad || 6;
  const espaciosDisponibles = Math.max(0, capacidadMax - aforoActual);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const codClean = codigo.trim().toUpperCase();

    if (!codClean) {
      setError('Por favor, ingresa el código del estudiante');
      return;
    }

    if (!regexCodigoUTP.test(codClean)) {
      setError('Formato inválido. Debe comenzar con "U" seguido de 8 a 10 dígitos (ej: U202110456)');
      return;
    }

    // Verificar si ya está en la sala
    const titular = sala.reserva_actual?.codigo_alumno;
    const acompanantes = sala.reserva_actual?.acompanantes || [];
    if (titular === codClean || acompanantes.includes(codClean)) {
      setError('El estudiante ya se encuentra registrado en esta sala');
      return;
    }

    if (espaciosDisponibles <= 0) {
      setError(`La sala ya alcanzó su aforo máximo (${capacidadMax} personas)`);
      return;
    }

    try {
      setIsSubmitting(true);
      setError('');
      await agregarEstudianteASala(sala.id, codClean);
      setCodigo('');
      onClose();
    } catch (err) {
      setError(err.message || 'No se pudo registrar al estudiante en la sala');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <div>
            <h2>+ Añadir Estudiante a la Sala</h2>
            <span style={{ fontSize: '12px', color: '#64748b' }}>
              {sala.nombre} • {sala.codigo}
            </span>
          </div>
          <button className="btn-icon-action" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Resumen de Ocupación */}
            <div
              style={{
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '12px 14px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <span style={{ fontSize: '11.5px', color: '#64748b', display: 'block' }}>Aforo de la Sala:</span>
                <strong style={{ fontSize: '15px', color: '#0f172a' }}>
                  {aforoActual} / {capacidadMax} personas
                </strong>
              </div>
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  color: espaciosDisponibles > 0 ? '#059669' : '#dc2626',
                  backgroundColor: espaciosDisponibles > 0 ? '#ecfdf5' : '#fef2f2',
                  padding: '4px 10px',
                  borderRadius: '20px',
                  border: `1px solid ${espaciosDisponibles > 0 ? '#a7f3d0' : '#fecaca'}`,
                }}
              >
                {espaciosDisponibles > 0 ? `${espaciosDisponibles} espacio(s) libre(s)` : 'Aforo completo'}
              </span>
            </div>

            {/* Código del Estudiante */}
            <div className="form-group">
              <label className="form-label">
                Código Alumno UTP <span style={{ color: '#c8102e' }}>*</span>
              </label>
              <input
                type="text"
                className={`form-input ${error ? 'input-error' : ''}`}
                placeholder="Ej: U202110456"
                maxLength={12}
                value={codigo}
                onChange={(e) => {
                  setCodigo(e.target.value.toUpperCase());
                  if (error) setError('');
                }}
                autoFocus
              />
              {error ? (
                <span className="form-error-text">
                  <AlertCircle size={13} /> {error}
                </span>
              ) : (
                <span className="form-helper-text">
                  Ingresa el código UTP del compañero que se une al grupo de estudio.
                </span>
              )}
            </div>

            {/* Lista actual de compañeros en la sala */}
            {(sala.reserva_actual?.codigo_alumno || (sala.reserva_actual?.acompanantes && sala.reserva_actual.acompanantes.length > 0)) && (
              <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '10px' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', display: 'block', marginBottom: '6px' }}>
                  ESTUDIANTES EN ESTA SALA:
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {sala.reserva_actual.codigo_alumno && (
                    <span
                      style={{
                        backgroundColor: '#091a36',
                        color: 'white',
                        fontSize: '11px',
                        padding: '3px 8px',
                        borderRadius: '6px',
                        fontWeight: 600,
                      }}
                    >
                      {sala.reserva_actual.codigo_alumno} (Titular)
                    </span>
                  )}
                  {(sala.reserva_actual.acompanantes || []).map((acomp, idx) => (
                    <span
                      key={idx}
                      style={{
                        backgroundColor: '#f1f5f9',
                        color: '#334155',
                        fontSize: '11px',
                        padding: '3px 8px',
                        borderRadius: '6px',
                        fontWeight: 600,
                        border: '1px solid #cbd5e1',
                      }}
                    >
                      {acomp}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="modal-footer" style={{ marginTop: '16px' }}>
            <button type="button" className="btn-modal-cancel" onClick={onClose} disabled={isSubmitting}>
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-modal-confirm"
              disabled={isSubmitting || espaciosDisponibles <= 0}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <UserPlus size={15} />
              <span>{isSubmitting ? 'Registrando...' : 'Confirmar e Integrar Estudiante'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

